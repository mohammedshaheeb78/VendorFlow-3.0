package app.vendorflow.widget;

import android.content.Context;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Only the same public configuration and user permissions as VendorFlow Main. */
final class Server {
    static final class Denied extends Exception {
        Denied(String message) { super(message); }
    }
    private final Context context;
    private String token;
    Server(Context context) { this.context = context; }

    private static final class Response {
        String body;
        int total = -1;
    }

    private Response call(String path, JSONObject post) throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(Config.URL + path).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(18000);
            connection.setRequestProperty("apikey", Config.KEY);
            if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
            if (path.startsWith("/rest/")) connection.setRequestProperty("Prefer", "count=exact");
            if (post != null) {
                connection.setRequestMethod("POST");
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setDoOutput(true);
                try (OutputStream out = connection.getOutputStream()) {
                    out.write(post.toString().getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = connection.getResponseCode();
            if (code == 400 && path.endsWith("=password"))
                throw new Denied("Check your Main email and password.");
            if (code == 401 || code == 403 || (code == 400 && path.endsWith("=refresh_token")))
                throw new Denied("Main access expired or denied. Sign in with your Main account.");
            if (code < 200 || code >= 300) throw new IOException("HTTP " + code);
            Response result = new Response();
            String range = connection.getHeaderField("Content-Range");
            if (range != null && range.contains("/") && !range.endsWith("/*"))
                result.total = Integer.parseInt(range.substring(range.indexOf('/') + 1));
            StringBuilder json = new StringBuilder();
            try (BufferedReader in = new BufferedReader(new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = in.readLine()) != null) json.append(line);
            }
            result.body = json.toString();
            return result;
        } finally {
            connection.disconnect();
        }
    }

    private JSONObject authenticate(String grant, JSONObject input) throws Exception {
        token = null;
        JSONObject response = new JSONObject(call("/auth/v1/token?grant_type=" + grant, input).body);
        token = response.getString("access_token");
        long expires = System.currentTimeMillis() + response.getLong("expires_in") * 1000L;
        return new JSONObject().put("access", token).put("refresh", response.getString("refresh_token"))
            .put("expires", expires);
    }

    private JSONObject renew(JSONObject session) throws Exception {
        return authenticate("refresh_token", new JSONObject().put("refresh_token", session.getString("refresh")));
    }
    private void checkMain() throws Exception {
        JSONObject user = new JSONObject(call("/auth/v1/user", null).body);
        JSONObject metadata = user.optJSONObject("app_metadata");
        if (metadata == null || !"true".equals(metadata.optString("vendorflow_access")))
            throw new Denied("This account does not have VendorFlow Main access.");
    }

    void signIn(String email, String password) throws Exception {
        JSONObject session = authenticate("password", new JSONObject().put("email", email).put("password", password));
        // Use the deployed Main sign-in gate, then obtain a JWT with the updated metadata.
        if (!new JSONObject(call("/functions/v1/unlock", new JSONObject()).body).optBoolean("ok"))
            throw new Denied("VendorFlow Main access was denied.");
        session = renew(session);
        checkMain();
        Vault.put(context, "session", session);
    }

    void resume() throws Exception {
        JSONObject session;
        try {
            session = Vault.get(context, "session");
        } catch (Exception badKey) {
            throw new Denied("Sign in again to reconnect this phone.");
        }
        if (session == null) throw new Denied("Sign in to VendorFlow Main.");
        if (session.getLong("expires") < System.currentTimeMillis() + 120000L) {
            session = renew(session);
            Vault.put(context, "session", session);
        }
        token = session.getString("access");
        checkMain();
    }

    void disconnect() {
        try {
            JSONObject session = Vault.get(context, "session");
            if (session != null) token = session.getString("access");
        } catch (Exception ignored) { }
        Vault.clear(context);
        Widget.display(context);
        // Never sign out the web app or another phone.
        if (token != null) {
            try { call("/auth/v1/logout?scope=local", new JSONObject()); }
            catch (Exception offline) { /* The phone's encrypted session is already gone. */ }
        }
    }

    private interface Record { void accept(JSONObject row) throws Exception; }

    private void read(String table, String columns, Record consumer) throws Exception {
        int offset = 0, expected = -1;
        do {
            Response page = call("/rest/v1/" + table + "?select=" + columns
                + "&order=created_at.asc,id.asc&limit=500&offset=" + offset, null);
            if (page.total < 0 || (expected != -1 && expected != page.total))
                throw new IOException("Incomplete or changed result");
            expected = page.total;
            JSONArray rows = new JSONArray(page.body);
            if (offset + rows.length() > expected || (rows.length() == 0 && offset < expected))
                throw new IOException("Incomplete page");
            for (int i = 0; i < rows.length(); i++) consumer.accept(rows.getJSONObject(i));
            offset += rows.length();
        } while (offset < expected);
    }

    JSONObject summary() throws Exception {
        Ledger ledger = new Ledger();
        read("vendors", "id,name,opening_balance", row ->
            ledger.vendor(row.getString("id"), row.getString("name"), row.getString("opening_balance")));
        read("invoices", "vendor_id,invoice_no,amount,is_paid,invoice_date", row ->
            ledger.invoice(row.getString("vendor_id"), row.isNull("invoice_no") ? "" : row.getString("invoice_no"),
                row.getString("amount"), row.getBoolean("is_paid"), row.isNull("invoice_date") ? "" : row.getString("invoice_date")));
        read("payments", "vendor_id,amount", row ->
            ledger.payment(row.getString("vendor_id"), row.getString("amount")));
        LocalDate today = LocalDate.now();
        JSONArray invoices = new JSONArray();
        for (Ledger.Invoice item : ledger.agedInvoices(today)) {
            invoices.put(new JSONObject().put("vendor", item.vendor).put("number", item.number)
                .put("amount", item.amount).put("date", item.issued.toString()));
        }
        return new JSONObject().put("ageLimit", Ledger.AGE_LIMIT)
            .put("total", ledger.total()).put("rows", invoices)
            .put("day", today.toString()).put("timestamp", System.currentTimeMillis());
    }
}
