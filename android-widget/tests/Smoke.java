package app.vendorflow.widget;

import android.app.Activity;
import android.app.Instrumentation;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.TextView;
import java.time.LocalDate;
import org.json.JSONObject;
import org.json.JSONArray;

/** Run only on a fresh disposable emulator. No real accounts or network calls. */
public final class Smoke extends Instrumentation {
    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }

    @Override public void onCreate(Bundle args) { super.onCreate(args); start(); }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            Context c = getTargetContext();
            ComponentName provider = new ComponentName(c, Widget.class);
            AppWidgetProviderInfo found = null;
            for (AppWidgetProviderInfo info : AppWidgetManager.getInstance(c).getInstalledProviders())
                if (info.provider.equals(provider)) found = info;
            check(found != null, "Widget registration");
            check(!Vault.connected(c), "Expected a clean emulator");
            Activity setup = startActivitySync(new Intent(c, Setup.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            waitForIdleSync();
            check(setup.findViewById(R.id.login).isShown(), "Sign-in form");
            runOnMainSync(() -> setup.findViewById(R.id.login).performClick());
            check(((TextView) setup.findViewById(R.id.feedback)).getText().length() > 0, "Empty credentials");
            LocalDate today = LocalDate.now();
            JSONObject item = new JSONObject().put("vendor", "Sample vendor").put("number", "VF-42")
                .put("amount", "₹-1,200.00").put("date", today.minusDays(42).toString());
            JSONObject sample = new JSONObject().put("total", "₹1,23,456.90")
                .put("rows", new JSONArray().put(item)).put("day", today.toString())
                .put("timestamp", System.currentTimeMillis());
            Vault.put(c, "session", new JSONObject().put("test",true));
            Vault.put(c, "summary", sample);
            check(Widget.snapshot(c) == null, "Old cache must be hidden");
            Vault.put(c, "summary", sample.put("ageLimit", 35));
            check(!Vault.prefs(c).getString("summary", "").contains("Sample vendor"), "Stored summary");
            JSONObject restored = Widget.snapshot(c);
            check(restored != null && restored.getString("total").equals("₹1,23,456.90"), "Keystore round trip");
            AppWidgetProviderInfo info = found;
            Throwable[] problem = new Throwable[1];
            runOnMainSync(() -> {
                try {
                    AppWidgetHostView host = new AppWidgetHostView(setup);
                    host.setAppWidget(42, info);
                    View view = Widget.views(c, 42, restored).apply(setup, host);
                    int density = Math.round(setup.getResources().getDisplayMetrics().density);
                    view.measure(View.MeasureSpec.makeMeasureSpec(300*density, View.MeasureSpec.EXACTLY),
                        View.MeasureSpec.makeMeasureSpec(205*density, View.MeasureSpec.EXACTLY));
                    view.layout(0,0,view.getMeasuredWidth(),view.getMeasuredHeight());
                    check(text(view,R.id.total).equals("₹1,23,456.90"), "Balance display");
                    check(text(view,R.id.sectionTitle).equals("Invoices over 35 days"), "Age heading");
                    check(text(view,R.id.count).equals("1"), "Count display");
                    check(view.findViewById(R.id.rows).getMeasuredHeight() >= 54*density, "Invoice space");
                    View row = InvoiceService.row(c.getPackageName(), item, today).apply(setup,host);
                    check(text(row,R.id.date).startsWith("42 days old · "), "Age label");
                    check(text(row,R.id.number).equals("VF-42"), "Invoice number");
                    JSONObject none = new JSONObject(restored.toString()).put("rows", new JSONArray());
                    View empty = Widget.views(c, 42, none).apply(setup,host);
                    check(text(empty,R.id.count).equals("0"), "Empty count");
                    check(text(empty,R.id.empty).equals("No unpaid invoices over 35 days old"), "Empty message");
                    check(text(row,R.id.amount).equals("₹-1,200.00"), "Signed invoice");
                    check(text(row,R.id.vendor).equals("Sample vendor"), "Vendor");
                } catch (Throwable t) { problem[0] = t; }
            });
            if (problem[0] != null) throw problem[0];
            Vault.put(c, "summary", sample.put("day", today.minusDays(1).toString()));
            check(Widget.snapshot(c) == null, "Yesterday's cache must be hidden");
            new Server(c).disconnect();
            check(!Vault.connected(c) && Widget.snapshot(c) == null, "Clear on sign-out");
            runOnMainSync(setup::finish);
            result.putString("status", "VF_WIDGET_PASSED");
            finish(Activity.RESULT_OK, result);
        } catch (Throwable t) {
            result.putString("failure", android.util.Log.getStackTraceString(t));
            finish(Activity.RESULT_CANCELED, result);
        }
    }

    private static String text(View v, int id) {
        return ((TextView)v.findViewById(id)).getText().toString();
    }
}
