# VendorFlow Main for the Android home screen

Install the signed APK on Android 8 or newer. Open **VendorFlow Widget**, enter the email and password you use for Main and tap **Add to home screen**. On launchers without the Add button, long-press an empty space on the home screen, open **Widgets** and drag **VendorFlow Main** into place.

- The widget and setup screen follow the system light or dark appearance. The top panel shows the sum of all opening balances plus invoices minus payments, including credits. Tap the amount for setup and sign-out.
- Scroll through unpaid invoices older than 35 calendar days, oldest first. An invoice appears on day 36, based on its invoice date and the phone’s local date. The badge shows the age in days. Each row also shows the vendor, amount, invoice date and invoice number when present. Only vendors with a positive balance qualify. Paid or undated invoices are omitted from the list. The age filter and paid flag never change the total.
- Tap the circular arrow to refresh. Android schedules background sync approximately every 30 minutes while the widget is installed. Battery or network restrictions may delay it. On a failed sync the widget keeps only the last successful summary from the same day and labels it with its update time.

## Access and privacy

The widget has its own Main session, separate from your browser. Email/password sign-in goes directly to the Supabase project in the repository's config.js. It follows Main's deployed unlock function and checks the vendorflow_access metadata before fetching data. It requires the same deployed email login as Main. No Viewer or passkey login is included. It never writes to ledger tables. No changes to the database, website or deployed functions are needed.

The widget stores tokens and the latest summary encrypted with an Android Keystore key. No password, full ledger or staff data is saved. The home screen and launcher can see displayed financial information. Use **Sign out of widget** to remove local data, including when you remove the widget. A browser sign-out does not automatically disconnect this independent session.

## Build and test

Use JDK 17, Android SDK platform 35 and build tools 35.0.0, Python 3, zip and OpenSSL. Set ANDROID_HOME and run `bash android-widget/build.sh` from the repository root. This tests the balance and date rules, builds the application, signs it, and verifies the APK. No third-party runtime dependencies are required.

The output is `android-widget/build/VendorFlow-Widget.apk`. A fresh installation key is created per CI build. Updating to another independently signed build requires uninstalling the previous widget app, then signing in and pinning it again. For ongoing releases provide a persistent, securely stored keystore outside the build folder through VF_KEYSTORE and VF_STORE_PASS, with alias widget and a matching key password. Keep private keys out of Git.

The branch workflow builds a separate test APK with RUN_EMULATOR=1 and exercises the production APK on a fresh Android 15 emulator. The tests use synthetic data and never require credentials. The tests run with system night mode off and on, and render a light and dark comparison using the real layouts. The workflow uploads the production APK and the sample preview.
