package app.vendorflow.widget;

import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONObject;

public final class ReminderService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new RemoteViewsFactory() {
            private JSONArray rows = new JSONArray();
            @Override public void onCreate() { onDataSetChanged(); }
            @Override public void onDataSetChanged() {
                JSONObject data = Widget.snapshot(ReminderService.this);
                rows = data == null ? new JSONArray() : data.optJSONArray("rows");
            }
            @Override public void onDestroy() { rows = new JSONArray(); }
            @Override public int getCount() { return rows.length(); }
            @Override public RemoteViews getViewAt(int i) {
                JSONObject item = rows.optJSONObject(i);
                if (item == null || !Vault.connected(ReminderService.this)) return null;
                return row(getPackageName(), item, LocalDate.now());
            }
            @Override public RemoteViews getLoadingView() { return null; }
            @Override public int getViewTypeCount() { return 1; }
            @Override public long getItemId(int i) { return i; }
            @Override public boolean hasStableIds() { return false; }
        };
    }

    static RemoteViews row(String pkg, JSONObject item, LocalDate today) {
        RemoteViews view = new RemoteViews(pkg, R.layout.reminder);
        LocalDate date = LocalDate.parse(item.optString("date"));
        view.setTextViewText(R.id.date, Ledger.dueLabel(date, today));
        view.setTextColor(R.id.date, date.isBefore(today) ? 0xFFAE253B :
            date.equals(today) ? 0xFF935000 : 0xFF006A60);
        view.setTextViewText(R.id.vendor, item.optString("vendor"));
        view.setTextViewText(R.id.number, item.optString("number"));
        view.setTextViewText(R.id.amount, item.optString("amount"));
        return view;
    }
}
