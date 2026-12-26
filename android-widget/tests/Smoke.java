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
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.ListView;
import java.io.File;
import java.io.FileOutputStream;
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

    private boolean night;
    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        night = "yes".equals(args.getString("night"));
        start();
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            Context c = getTargetContext();
            check(WidgetApp.dark(c) == night, "System night mode");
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
                    check(((TextView)view.findViewById(R.id.total)).getCurrentTextColor()
                        == (night ? 0xFFF4F8FF : 0xFF102453), "Balance theme");
                    check(((TextView)setup.findViewById(R.id.email)).getCurrentTextColor()
                        == (night ? 0xFFF0F4FF : 0xFF142345), "Form theme");
                    check(text(view,R.id.total).equals("₹1,23,456.90"), "Balance display");
                    check(text(view,R.id.sectionTitle).equals("Invoices over 35 days"), "Age heading");
                    check(text(view,R.id.count).equals("1"), "Count display");
                    check(view.findViewById(R.id.rows).getMeasuredHeight() >= 54*density, "Invoice space");
                    View row = InvoiceService.row(c, item, today).apply(setup,host);
                    check(text(row,R.id.age).equals("42"), "Age badge");
                    check(text(row,R.id.date).equals(Ledger.issueDate(today.minusDays(42))), "Issue date");
                    check(((TextView)row.findViewById(R.id.age)).getCurrentTextColor()
                        == (night ? 0xFFFFC389 : 0xFF984608), "Age theme");
                    check(((TextView)row.findViewById(R.id.vendor)).getCurrentTextColor()
                        == (night ? 0xFFF0F4FF : 0xFF142345), "Row theme");
                    check(text(row,R.id.number).equals("VF-42"), "Invoice number");
                    JSONObject none = new JSONObject(restored.toString()).put("rows", new JSONArray());
                    View empty = Widget.views(c, 42, none).apply(setup,host);
                    check(text(empty,R.id.count).equals("0"), "Empty count");
                    check(text(empty,R.id.empty).equals("No unpaid invoices over 35 days old"), "Empty message");
                    check(text(row,R.id.amount).equals("₹-1,200.00"), "Signed invoice");
                    check(text(row,R.id.vendor).equals("Sample vendor"), "Vendor");
                    Vault.prefs(c).edit().putBoolean("failed", true).apply();
                    View failure = Widget.views(c, 42, restored).apply(setup, host);
                    check(failure.findViewById(R.id.warning).getVisibility() == View.VISIBLE, "Sync error");
                    check(((TextView)failure.findViewById(R.id.warning)).getCurrentTextColor()
                        == (night ? 0xFFFFBD92 : 0xFF962F1A), "Error theme");
                    Vault.prefs(c).edit().remove("failed").apply();
                    preview(setup, host, night);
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

    // Draw the actual RemoteViews with synthetic records. Supply a local adapter in the
    // unattached test host, which cannot bind a launcher's remote adapter.
    private static void preview(Activity a, AppWidgetHostView host, boolean dark) throws Exception {
        final LocalDate today = LocalDate.of(2026, 12, 26);
        final JSONObject[] records = {
            record("Meridian Textiles", "INV-2048", "₹46,800.00", today.minusDays(62)),
            record("Coastal Paper", "INV-2162", "₹28,400.00", today.minusDays(49)),
            record("Indigo Traders", "INV-2187", "₹17,650.00", today.minusDays(38))
        };
        JSONObject demo = new JSONObject().put("total","₹1,84,250.00").put("timestamp",System.currentTimeMillis())
            .put("rows",new JSONArray().put(records[0]).put(records[1]).put(records[2]));
        View widget = Widget.views(a,42,demo).apply(a,host);
        ((TextView)widget.findViewById(R.id.status)).setText("Updated 10:24 AM");
        ListView list = widget.findViewById(R.id.rows);
        list.setVerticalScrollBarEnabled(false);
        list.setAdapter(new BaseAdapter() {
            public int getCount() { return records.length; }
            public Object getItem(int i) { return records[i]; }
            public long getItemId(int i) { return i; }
            public View getView(int i, View recycled, ViewGroup parent) {
                return InvoiceService.row(a,records[i],today).apply(a,parent);
            }
        });
        float dp = a.getResources().getDisplayMetrics().density;
        int w = Math.round(340 * dp), h = Math.round(296 * dp);
        widget.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        widget.layout(0,0,w,h);
        check(list.getChildCount() == 3, "Three preview rows");
        check(list.getChildAt(2).getBottom() <= list.getHeight(), "List clipping");
        check(((TextView)widget.findViewById(R.id.total)).getLayout().getEllipsisCount(0)==0, "Amount clipping");
        Bitmap image = Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
        widget.draw(new Canvas(image));
        File folder = a.getExternalFilesDir(null);
        File day = new File(folder,"light.png");
        if (!dark) { save(image,day); return; }
        Bitmap light = BitmapFactory.decodeFile(day.getAbsolutePath());
        check(light != null,"Light preview");
        int pad = Math.round(18 * dp), half = w + 2*pad;
        Bitmap pair = Bitmap.createBitmap(2*half,h+2*pad,Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(pair);
        canvas.drawColor(0xFFDCE4F2);
        Paint paint = new Paint();
        paint.setColor(0xFF080F1C);
        canvas.drawRect(half,0,2*half,pair.getHeight(),paint);
        canvas.drawBitmap(light,pad,pad,null);
        canvas.drawBitmap(image,half+pad,pad,null);
        save(pair,new File(folder,"VendorFlow-Themes.png"));
    }

    private static JSONObject record(String name, String no, String amount, LocalDate date) throws Exception {
        return new JSONObject().put("vendor",name).put("number",no).put("amount",amount).put("date",date.toString());
    }
    private static void save(Bitmap bitmap, File target) throws Exception {
        try (FileOutputStream stream = new FileOutputStream(target)) {
            check(bitmap.compress(Bitmap.CompressFormat.PNG,100,stream),"Write render");
        }
    }

    private static String text(View v, int id) {
        return ((TextView)v.findViewById(id)).getText().toString();
    }
}
