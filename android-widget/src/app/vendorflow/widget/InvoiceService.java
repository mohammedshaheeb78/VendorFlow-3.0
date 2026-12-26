package app.vendorflow.widget;

import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONObject;

public final class InvoiceService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new RemoteViewsFactory() {
            private JSONArray rows = new JSONArray();
            @Override public void onCreate() { onDataSetChanged(); }
            @Override public void onDataSetChanged() {
                JSONObject data = Widget.snapshot(InvoiceService.this);
                rows = data == null ? new JSONArray() : data.optJSONArray("rows");
            }
            @Override public void onDestroy() { rows = new JSONArray(); }
            @Override public int getCount() { return rows.length(); }
            @Override public RemoteViews getViewAt(int i) {
                JSONObject item = rows.optJSONObject(i);
                if (item == null || !Vault.connected(InvoiceService.this)) return null;
                return row(getPackageName(), item, LocalDate.now());
            }
            @Override public RemoteViews getLoadingView() { return null; }
            @Override public int getViewTypeCount() { return 1; }
            @Override public long getItemId(int i) { return i; }
            @Override public boolean hasStableIds() { return false; }
        };
    }

    static RemoteViews row(String pkg, JSONObject item, LocalDate today) {
        RemoteViews view = new RemoteViews(pkg, R.layout.aged_invoice);
        LocalDate date = LocalDate.parse(item.optString("date"));
        view.setTextViewText(R.id.date, Ledger.ageLabel(date, today));
        view.setTextViewText(R.id.vendor, item.optString("vendor"));
        view.setTextViewText(R.id.number, item.optString("number"));
        view.setTextViewText(R.id.amount, item.optString("amount"));
        return view;
    }
}
