package app.vendorflow.widget;

import android.app.Application;
import android.content.Context;
import android.content.res.Configuration;

/** Let the launcher resolve night resources, and repaint active widgets from cache on a switch. */
public final class WidgetApp extends Application {
    private boolean night;

    static boolean dark(Context c) {
        return (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override public void onCreate() {
        super.onCreate();
        night = dark(this);
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        boolean next = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (night != next) {
            night = next;
            SyncJob.render.execute(() -> Widget.display(this));
        }
    }
}
