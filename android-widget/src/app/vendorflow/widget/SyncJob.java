package app.vendorflow.widget;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Serialize auth rotation, manual sync and scheduled refresh, including multiple widgets. */
public final class SyncJob extends JobService {
    static final ExecutorService worker = Executors.newSingleThreadExecutor();
    static final ExecutorService render = Executors.newSingleThreadExecutor();
    private static final int PERIODIC = 301, NOW = 302;

    static void schedule(Context c) {
        if (!Vault.connected(c) || Widget.ids(c).length == 0) return;
        JobScheduler scheduler = c.getSystemService(JobScheduler.class);
        if (scheduler.getPendingJob(PERIODIC) == null)
            scheduler.schedule(new JobInfo.Builder(PERIODIC, new ComponentName(c, SyncJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(30 * 60 * 1000L)
                .setPersisted(true).build());
    }

    static void request(Context c) {
        if (!Vault.connected(c) || Widget.ids(c).length == 0) return;
        JobScheduler scheduler = c.getSystemService(JobScheduler.class);
        if (scheduler.getPendingJob(NOW) == null)
            scheduler.schedule(new JobInfo.Builder(NOW, new ComponentName(c, SyncJob.class))
                .setOverrideDeadline(0).build());
    }

    static void cancel(Context c) {
        JobScheduler scheduler = c.getSystemService(JobScheduler.class);
        scheduler.cancel(PERIODIC);
        scheduler.cancel(NOW);
    }

    @Override public boolean onStartJob(JobParameters params) {
        worker.execute(() -> {
            try {
                if (Vault.connected(this) && Widget.ids(this).length > 0)
                    refresh(this, null, null);
            } finally { jobFinished(params, false); }
        });
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) { return false; }

    static String refresh(Context c, String email, String password) {
        Server server = new Server(c);
        try {
            if (email != null) server.signIn(email, password);
            else server.resume();
            schedule(c);
            Vault.put(c, "summary", server.summary());
            Vault.prefs(c).edit().remove("failed").apply();
            return "Updated. Your widget is ready.";
        } catch (Server.Denied denied) {
            Vault.clear(c);
            cancel(c);
            return denied.getMessage();
        } catch (Exception unavailable) {
            Vault.prefs(c).edit().putBoolean("failed", true).apply();
            return Vault.connected(c) ? "Could not update. Check your connection and tap Refresh."
                : "Could not connect to Main. Check your network and try again.";
        } finally { Widget.display(c); }
    }
}
