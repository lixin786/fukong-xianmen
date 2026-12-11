#!/bin/bash
# 导出 + release 签名 + 核对（签名信息只从 fukong-app/signing 读，不进本仓库）
cd "$(dirname "$0")/.."; source ~/.bashrc
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
# 签名目录 = $A/signing（不进仓库）；可用环境变量 FUKONG_APP_DIR 覆盖 $A
A="${FUKONG_APP_DIR:-$HOME/handoff-v6.9.6/浮空仙门-v6.9.6-开发交接包/03-源码/fukong-app}"; BT=$ANDROID_HOME/build-tools/35.0.0
mkdir -p build; rm -f build/fukong-godot-proto*.apk
timeout ${EXPORT_TIMEOUT:-1500} ~/godot/godot --headless --path . --export-release "Android" build/fukong-godot-proto.apk > build/export.log 2>&1; echo "export=$?"
$BT/zipalign -c -P 16 4 build/fukong-godot-proto.apk >/dev/null || { $BT/zipalign -f -P 16 4 build/fukong-godot-proto.apk build/t.apk && mv build/t.apk build/fukong-godot-proto.apk; }
( set -a; . $A/signing/keystore.properties; set +a; "$BT/apksigner" sign --ks "$A/signing/$storeFile" --ks-key-alias "$keyAlias" --ks-pass env:storePassword --key-pass env:keyPassword --out build/fukong-godot-proto-signed.apk build/fukong-godot-proto.apk ) >/dev/null 2>&1; echo "sign=$?"
$BT/apksigner verify --print-certs -v build/fukong-godot-proto-signed.apk 2>/dev/null | grep -E "v2 scheme|v3 scheme \(|certificate SHA-256"
$BT/aapt2 dump badging build/fukong-godot-proto-signed.apk 2>/dev/null | grep -E "^package|SdkVersion|uses-permission|native-code"
ls -l build/fukong-godot-proto-signed.apk | awk "{print \"size=\" \$5}"; sha256sum build/fukong-godot-proto-signed.apk
timeout 200 ~/godot/godot --headless --path . --export-pack "Android" build/proto.pck > build/pck.log 2>&1; echo "pck=$?"
timeout 200 ~/godot/godot --headless --main-pack build/proto.pck --quit-after 200 -- --stats > build/pckrun.log 2>&1; echo "pckrun=$?"; grep -cE "SCRIPT ERROR|^ERROR" build/pckrun.log; grep -E "SCENE|STATS_DONE" build/pckrun.log
# ---- 阶段4 断言：包名/versionCode>=21/证书/权限/体积，不一致直接失败 ----
BAD=$($BT/aapt2 dump badging build/fukong-godot-proto-signed.apk)
echo "$BAD" | grep -q "name='com.fukong.xianmen'" || { echo PACKAGE_ASSERT_FAIL; exit 1; }
echo "$BAD" | grep -qE "versionCode='(2[1-9]|[3-9][0-9]+)'" || { echo VERSIONCODE_ASSERT_FAIL; exit 1; }
echo "$BAD" | grep -q "targetSdkVersion:'35'" || { echo TARGETSDK_ASSERT_FAIL; exit 1; }
PERM_N=$(echo "$BAD" | grep -c "^uses-permission:")
[ "$PERM_N" = "2" ] || { echo PERMISSION_COUNT_ASSERT_FAIL n=$PERM_N; exit 1; }
echo "$BAD" | grep -q "android.permission.INTERNET" && echo "$BAD" | grep -q "android.permission.VIBRATE" || { echo PERMISSION_ASSERT_FAIL; exit 1; }
$BT/apksigner verify --print-certs build/fukong-godot-proto-signed.apk 2>/dev/null | grep -q "2a32a3e3a5ab41828734fc05a9c786792b37cf1106b296a14304ea7e80138909" || { echo CERT_ASSERT_FAIL; exit 1; }
SZ=$(stat -c %s build/fukong-godot-proto-signed.apk)
[ "$SZ" -le 31457280 ] || { echo SIZE_ASSERT_FAIL $SZ; exit 1; }
echo "ASSERTS_OK size=$SZ"
echo EXPORT_DONE
