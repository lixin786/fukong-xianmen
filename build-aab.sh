#!/usr/bin/env bash
# 可选：生成 Google Play 用的 AAB。APK 仍由 build.sh 生成，两条路径互不影响、资源与代码完全相同。
# 用法：SDK=... JAVA_HOME=... BUNDLETOOL=/path/bundletool-all.jar ./build-aab.sh [out.aab]
# 需要：与 build.sh 相同的 SDK / JDK，外加 bundletool（https://github.com/google/bundletool/releases）。
# 签名：jarsigner 使用 signing/keystore.properties 中的同一把正式密钥（上传 Play 时作为 upload key）。
set -euo pipefail
cd "$(dirname "$0")"
SDK=${SDK:-/tmp/sdk/android}
JAVA_HOME=${JAVA_HOME:-/tmp/sdk/jdk}
export PATH="$JAVA_HOME/bin:$PATH"
BT=$SDK/build-tools/35.0.0
JAR=$SDK/platforms/android-35/android.jar
BUNDLETOOL=${BUNDLETOOL:?请设置 BUNDLETOOL=bundletool-all.jar 的路径}
VCODE=${VCODE:-14}
VNAME=${VNAME:-6.9.0}
OUT=${1:-build/fukong-xianmen-v$VNAME.aab}
B=build/aab
rm -rf "$B" && mkdir -p "$B/res" "$B/gen" "$B/classes" "$B/dex" "$B/assets" "$B/module"

cp -r web/index.html web/legacy.html web/css web/js web/tex web/glb "$B/assets/"
python3 tools/set_version.py "$B/assets/js/game.js" "$VNAME"

"$BT/aapt2" compile --dir android/res -o "$B/res/res.zip"
"$BT/aapt2" link --proto-format -I "$JAR" --manifest android/AndroidManifest.xml -A "$B/assets" \
  --min-sdk-version 24 --target-sdk-version 35 --version-code "$VCODE" --version-name "$VNAME" \
  --java "$B/gen" -o "$B/proto.apk" "$B/res/res.zip"
find android/src "$B/gen" -name '*.java' > "$B/sources.txt"
javac -encoding UTF-8 --release 8 -classpath "$JAR" -nowarn -d "$B/classes" @"$B/sources.txt"
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$B/dex" $(find "$B/classes" -name '*.class')

# bundletool 模块布局：manifest/AndroidManifest.xml、dex/、res/、assets/、resources.pb
( cd "$B/module" && python3 -c "import zipfile,sys;zipfile.ZipFile(sys.argv[1]).extractall('.')" ../proto.apk \
  && mkdir -p manifest dex && mv AndroidManifest.xml manifest/ && cp ../dex/classes.dex dex/ \
  && python3 -c "
import os,zipfile
z=zipfile.ZipFile('../base.zip','w',zipfile.ZIP_DEFLATED)
for r,_,fs in os.walk('.'):
    for f in fs:
        p=os.path.join(r,f)[2:];z.write(p,p)
z.close()" )
mkdir -p "$(dirname "$OUT")"; rm -f "$OUT"
java -jar "$BUNDLETOOL" build-bundle --modules="$B/base.zip" --output="$OUT"
set -a; . signing/keystore.properties; set +a
export FK_SP="$storePassword" FK_KP="$keyPassword"
jarsigner -keystore "signing/$storeFile" -storepass:env FK_SP -keypass:env FK_KP "$OUT" "$keyAlias" > /dev/null
jarsigner -verify "$OUT" | tail -1
java -jar "$BUNDLETOOL" validate --bundle="$OUT" > /dev/null && echo "bundletool validate: OK"
ls -l "$OUT"
