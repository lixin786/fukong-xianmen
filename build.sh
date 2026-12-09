#!/usr/bin/env bash
# 浮空仙门 APK 构建（不依赖 Gradle）：aapt2 → javac → d8 → zipalign → apksigner
# 用法：SDK=/path/to/android-sdk JAVA_HOME=/path/to/jdk17 ./build.sh [out.apk]
# 需要：platforms;android-35、build-tools;35.0.0、JDK 17。签名信息读 signing/keystore.properties。
set -euo pipefail
cd "$(dirname "$0")"
SDK=${SDK:-/tmp/sdk/android}
JAVA_HOME=${JAVA_HOME:-/tmp/sdk/jdk}
export PATH="$JAVA_HOME/bin:$PATH"
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-35/android.jar
VCODE=${VCODE:-10}
VNAME=${VNAME:-6.5.0}
OUT=${1:-build/fukong-xianmen-v$VNAME.apk}
B=build/tmp
rm -rf "$B" && mkdir -p "$B/res" "$B/gen" "$B/classes" "$B/dex" "$B/assets"

# 1. 资源（web/ → assets/）
cp -r web/index.html web/legacy.html web/css web/js web/tex web/glb "$B/assets/"
sed -i "s/window.__APP_VER||'6.5.0'/window.__APP_VER||'$VNAME'/" "$B/assets/js/game.js"

# 2. Android 资源编译与链接
"$BT/aapt2" compile --dir android/res -o "$B/res/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A "$B/assets" \
  --min-sdk-version 24 --target-sdk-version 35 --version-code "$VCODE" --version-name "$VNAME" \
  --java "$B/gen" -o "$B/base.apk" "$B/res/res.zip"

# 3. Java → dex
find android/src "$B/gen" -name '*.java' > "$B/sources.txt"
javac -encoding UTF-8 --release 8 -classpath "$JAR" -nowarn -d "$B/classes" @"$B/sources.txt"
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$B/dex" $(find "$B/classes" -name '*.class')
python3 -c "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'a',zipfile.ZIP_DEFLATED);z.write(sys.argv[2],'classes.dex');z.close()" "$B/base.apk" "$B/dex/classes.dex"

# 4. 对齐与签名（v2 + v3；minSdk 24 不需要 v1）
"$BT/zipalign" -f -p 4 "$B/base.apk" "$B/aligned.apk"
set -a; . signing/keystore.properties; set +a
mkdir -p "$(dirname "$OUT")"
"$BT/apksigner" sign --ks "signing/$storeFile" --ks-key-alias "$keyAlias" --ks-pass "pass:$storePassword" --key-pass "pass:$keyPassword" \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --out "$OUT" "$B/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT" | head -6
ls -l "$OUT"
