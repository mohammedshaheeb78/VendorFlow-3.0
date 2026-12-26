package app.vendorflow.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.Toast;
import java.text.DateFormat;
import java.util.Date;
import java.time.LocalDate;
import org.json.JSONObject;

public final class Widget extends AppWidgetProvider {
    private static final String REFRESH = "app.vendorflow.widget.REFRESH";

    static int[] ids(Context c) {
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, Widget.class));
    }

    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        update(c);
    }
    @Override public void onDisabled(Context c) {
        SyncJob.cancel(c);
    }
    @Override public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        if (REFRESH.equals(action)) {
            Toast.makeText(c, "Refreshing VendorFlow…", Toast.LENGTH_SHORT).show();
            SyncJob.request(c);
        } else if (Intent.ACTION_DATE_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            update(c);
        } else {
            super.onReceive(c, intent);
        }
    }
    private void update(Context c) {
        Context app = c.getApplicationContext();
        PendingResult pending = goAsync();
        SyncJob.render.execute(() -> {
            try {
                display(app);
                SyncJob.schedule(app);
                SyncJob.request(app);
            } finally { pending.finish(); }
        });
    }

    static JSONObject snapshot(Context c) {
        try {
            if (!Vault.connected(c)) return null;
            JSONObject data = Vault.get(c, "summary");
            if (data == null || data.optInt("ageLimit") != Ledger.AGE_LIMIT || !LocalDate.now().toString().equals(data.getString("day"))) return null;
            return data;
        } catch (Exception unavailable) { return null; }
    }

    static synchronized void display(Context c) {
        int[] instances = ids(c);
        if (instances.length == 0) return;
        JSONObject data = snapshot(c);
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        for (int id : instances) manager.updateAppWidget(id, views(c, id, data));
        manager.notifyAppWidgetViewDataChanged(instances, R.id.rows);
    }

    static RemoteViews views(Context c, int id, JSONObject data) {
        boolean connected = Vault.connected(c);
        boolean failed = connected && Vault.prefs(c).getBoolean("failed", false);
        String state = connected ? (failed ? "Sync failed · Tap to retry" : "Waiting for refresh…") : "Tap to sign in";
        String empty = connected ? "Refresh to load invoices" : "Sign in to VendorFlow Main";
        if (data != null) {
            String time = DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date(data.optLong("timestamp")));
            state = (failed ? "Sync failed · Last update " : "Updated ") + time;
            empty = "No unpaid invoices over 35 days old";
        }
        boolean night = WidgetApp.dark(c);
        RemoteViews views = new RemoteViews(c.getPackageName(), night ? R.layout.widget_night : R.layout.widget);
        views.setTextViewText(R.id.total, data == null ? "₹ —" : data.optString("total"));
        views.setTextViewText(R.id.status, state);
        views.setTextViewText(R.id.warning, state);
        views.setViewVisibility(R.id.status, failed ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.warning, failed ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.empty, empty);
        views.setTextViewText(R.id.count, data == null ? "—" : String.valueOf(data.optJSONArray("rows").length()));
        PendingIntent setup = PendingIntent.getActivity(c, 0, new Intent(c, Setup.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent refresh = PendingIntent.getBroadcast(c, 1, new Intent(c, Widget.class).setAction(REFRESH),
            PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.setup, connected && data == null && failed ? refresh : setup);
        views.setOnClickPendingIntent(R.id.refresh, connected ? refresh : setup);
        views.setOnClickPendingIntent(R.id.empty, connected ? refresh : setup);
        Intent adapter = new Intent(c, InvoiceService.class)
            .setData(Uri.parse("vendorflow-widget://aged-invoices/" + id + (night ? "/night" : "/day")));
        views.setRemoteAdapter(R.id.rows, adapter);
        views.setEmptyView(R.id.rows, R.id.empty);
        boolean showRows = data != null && data.optJSONArray("rows").length() > 0;
        views.setViewVisibility(R.id.rows, showRows ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.empty, showRows ? View.GONE : View.VISIBLE);
        return views;
    }
}
