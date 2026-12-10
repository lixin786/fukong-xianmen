#!/bin/bash
# 导出 + release 签名 + 核对（签名信息只从 fukong-app/signing 读，不进本仓库）
cd "$(dirname "$0")/.."; source ~/.bashrc
A=~/handoff-v6.9.6/浮空仙门-v6.9.6-开发交接包/03-源码/fukong-app; BT=$ANDROID_HOME/build-tools/35.0.0
mkdir -p build; rm -f build/fukong-godot-proto*.apk
timeout 400 ~/godot/godot --headless --path . --export-release "Android" build/fukong-godot-proto.apk > build/export.log 2>&1; echo "export=$?"
$BT/zipalign -c -P 16 4 build/fukong-godot-proto.apk >/dev/null || { $BT/zipalign -f -P 16 4 build/fukong-godot-proto.apk build/t.apk && mv build/t.apk build/fukong-godot-proto.apk; }
( set -a; . $A/signing/keystore.properties; set +a; "$BT/apksigner" sign --ks "$A/signing/$storeFile" --ks-key-alias "$keyAlias" --ks-pass env:storePassword --key-pass env:keyPassword --out build/fukong-godot-proto-signed.apk build/fukong-godot-proto.apk ) >/dev/null 2>&1; echo "sign=$?"
$BT/apksigner verify --print-certs -v build/fukong-godot-proto-signed.apk 2>/dev/null | grep -E "v2 scheme|v3 scheme \(|certificate SHA-256"
$BT/aapt2 dump badging build/fukong-godot-proto-signed.apk 2>/dev/null | grep -E "^package|SdkVersion|uses-permission|native-code"
ls -l build/fukong-godot-proto-signed.apk | awk "{print \"size=\" \$5}"; sha256sum build/fukong-godot-proto-signed.apk
timeout 200 ~/godot/godot --headless --path . --export-pack "Android" build/proto.pck > build/pck.log 2>&1; echo "pck=$?"
timeout 200 ~/godot/godot --headless --main-pack build/proto.pck --quit-after 200 -- --stats > build/pckrun.log 2>&1; echo "pckrun=$?"; grep -cE "SCRIPT ERROR|^ERROR" build/pckrun.log; grep -E "SCENE|STATS_DONE" build/pckrun.log
echo EXPORT_DONE
