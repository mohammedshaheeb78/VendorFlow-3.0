#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
TOOLS="$SDK/build-tools/35.0.0"
ANDROID="$SDK/platforms/android-35/android.jar"
test -x "$TOOLS/aapt2" && test -f "$ANDROID" || { echo "Install Android platform 35 and build tools 35.0.0"; exit 1; }
rm -rf build
mkdir -p build/{classes,dex,gen,tests}
javac --release 8 -encoding UTF-8 -d build/tests src/app/vendorflow/widget/Ledger.java tests/LedgerTest.java
java -cp build/tests app.vendorflow.widget.LedgerTest

# Include only the project's HTTPS URL and public publishable key. Never include account credentials.
python3 - <<'PY'
from pathlib import Path
import re
config = Path('../config.js').read_text()
url = re.search(r'''supabaseUrl\s*:\s*["'](https://[a-z0-9]+\.supabase\.co)["']''', config)[1]
key = re.search(r'''supabaseKey\s*:\s*["'](sb_publishable_[A-Za-z0-9_-]+)["']''', config)[1]
Path('build/gen/Config.java').write_text(f'''package app.vendorflow.widget;
final class Config {{
    static final String URL = "{url}";
    static final String KEY = "{key}";
}}
''')
PY

"$TOOLS/aapt2" compile --dir res -o build/res.zip
"$TOOLS/aapt2" link -o build/base.apk --manifest AndroidManifest.xml \
  -I "$ANDROID" --java build/gen build/res.zip
javac -encoding UTF-8 --release 8 -classpath "$ANDROID" -d build/classes \
  $(find src build/gen -name '*.java')
jar cf build/code.jar -C build/classes .
"$TOOLS/d8" --release --min-api 26 --lib "$ANDROID" --output build/dex build/code.jar
(cd build/dex && zip -q -0 ../base.apk classes*.dex)
"$TOOLS/zipalign" -f 4 build/base.apk build/aligned.apk
# CI creates a fresh installation certificate. For upgradable builds supply a private keystore.
if [[ -z "${VF_KEYSTORE:-}" ]]; then
  VF_KEYSTORE=build/install.jks
  export VF_STORE_PASS="$(openssl rand -hex 24)"
  keytool -genkeypair -noprompt -alias widget -keyalg RSA -keysize 3072 -validity 9000 \
    -dname 'CN=VendorFlow Widget' -keystore "$VF_KEYSTORE" -storepass:env VF_STORE_PASS
fi
OUT=build/VendorFlow-Widget.apk
"$TOOLS/apksigner" sign --ks "$VF_KEYSTORE" --ks-key-alias widget --ks-pass env:VF_STORE_PASS \
  --out "$OUT" build/aligned.apk
"$TOOLS/apksigner" verify --verbose "$OUT"
"$TOOLS/aapt2" dump badging "$OUT" | sed -n "1,20p"
sha256sum "$OUT"

# Separate instrumentation APK. Never package test code or sample data in the widget.
if [[ "${RUN_EMULATOR:-}" == 1 ]]; then
  mkdir -p build/smoke/{classes,dex}
  "$TOOLS/aapt2" link -o build/smoke/base.apk --manifest tests/AndroidManifest.xml -I "$ANDROID"
  javac -encoding UTF-8 --release 8 -cp "$ANDROID:build/classes" -d build/smoke/classes tests/Smoke.java
  jar cf build/smoke/tests.jar -C build/smoke/classes .
  "$TOOLS/d8" --release --min-api 26 --lib "$ANDROID" --classpath build/code.jar \
      --output build/smoke/dex build/smoke/tests.jar
  (cd build/smoke/dex && zip -q -0 ../base.apk classes*.dex)
  "$TOOLS/zipalign" -f 4 build/smoke/base.apk build/smoke/aligned.apk
  "$TOOLS/apksigner" sign --ks "$VF_KEYSTORE" --ks-key-alias widget --ks-pass env:VF_STORE_PASS \
    --out build/smoke/test.apk build/smoke/aligned.apk
fi
