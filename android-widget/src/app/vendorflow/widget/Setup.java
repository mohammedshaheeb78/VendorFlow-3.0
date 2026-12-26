package app.vendorflow.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.TextView;

public final class Setup extends Activity {
    private EditText email, password;
    private TextView feedback, help;
    private boolean busy;
    private AppWidgetManager manager;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        setContentView(R.layout.setup);
        findViewById(R.id.screen).setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        manager = AppWidgetManager.getInstance(this);
        email = findViewById(R.id.email);
        password = findViewById(R.id.password);
        feedback = findViewById(R.id.feedback);
        help = findViewById(R.id.help);
        findViewById(R.id.login).setOnClickListener(v -> login());
        password.setOnEditorActionListener((v, action, event) -> {
            if (action != EditorInfo.IME_ACTION_DONE) return false;
            login();
            return true;
        });
        findViewById(R.id.pin).setOnClickListener(v -> {
            if (!manager.requestPinAppWidget(new ComponentName(this, Widget.class), null, null))
                feedback.setText("Long-press a blank home screen area, choose Widgets, then VendorFlow Main.");
        });
        findViewById(R.id.sync).setOnClickListener(v -> run(null, null, false));
        findViewById(R.id.disconnect).setOnClickListener(v -> run(null, null, true));
    }

    private void login() {
        if (busy) return;
        String user = email.getText().toString().trim();
        String pass = password.getText().toString();
        if (user.isEmpty() || pass.isEmpty()) {
            feedback.setText("Enter your Main email and password.");
            return;
        }
        password.setText("");
        run(user, pass, false);
    }

    @Override protected void onResume() {
        super.onResume();
        showState();
    }

    private void showState() {
        boolean linked = Vault.connected(this);
        boolean canPin = manager.isRequestPinAppWidgetSupported();
        findViewById(R.id.form).setVisibility(linked ? View.GONE : View.VISIBLE);
        findViewById(R.id.controls).setVisibility(linked ? View.VISIBLE : View.GONE);
        findViewById(R.id.pin).setVisibility(canPin ? View.VISIBLE : View.GONE);
        if (!linked) help.setText("Sign in with your Main email and password to see total outstanding and unpaid invoices older than 35 days.");
        else if (Widget.ids(this).length > 0)
            help.setText("Your widget is connected. Invoices over 35 days old appear oldest first. Tap the refresh icon for the latest figures.");
        else help.setText(canPin ? "Tap below and confirm placement on your home screen."
            : "Long-press a blank area on your home screen, choose Widgets, then drag VendorFlow Main into place.");
    }

    private void run(String user, String pass, boolean logout) {
        if (busy) return;
        busy = true;
        setEnabled(false);
        feedback.setText(logout ? "Signing out…" : user != null ? "Signing in…" : "Refreshing…");
        Context c = getApplicationContext();
        SyncJob.worker.execute(() -> {
            final String message;
            if (logout) {
                SyncJob.cancel(c);
                new Server(c).disconnect();
                message = "Widget signed out and cleared.";
            } else message = SyncJob.refresh(c, user, pass);
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                busy = false;
                setEnabled(true);
                showState();
                feedback.setText(message);
            });
        });
    }

    private void setEnabled(boolean enabled) {
        for (int id : new int[]{R.id.email, R.id.password, R.id.login, R.id.sync, R.id.pin, R.id.disconnect})
            findViewById(id).setEnabled(enabled);
    }
}
