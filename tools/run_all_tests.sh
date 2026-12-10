#!/usr/bin/env bash
# v6.9 全部测试，严格串行（软件渲染下并行会抢 CPU 导致超时误报）。
# 用法：PY=/path/to/python-with-playwright tools/run_all_tests.sh [OUTDIR]
# 需要：Playwright + Chromium、node（语法检查）、JDK（Java 单测）。端口 8765（游戏）、8766（mock_llm）。
P="$(cd "$(dirname "$0")/.." && pwd)"
O=${1:-$P/build/test-out}; mkdir -p "$O"; PY=${PY:-python3}
cd "$P/web" && python3 -m http.server 8765 --bind 127.0.0.1 >"$O/http.log" 2>&1 & HS=$!
cd "$P/tools" && python3 mock_llm.py 8766 >"$O/mock.log" 2>&1 & MS=$!
trap 'kill $HS $MS 2>/dev/null' EXIT
sleep 2; cd "$P/tools"; U=http://127.0.0.1:8765/index.html; : > "$O/progress"
run(){ n=$1; shift; mkdir -p "$O/$n"; date -u +"%T $n start" >>"$O/progress"; "$@" >"$O/$n.log" 2>&1; echo "$n exit $?" >>"$O/progress"; }
for f in ../web/js/*.js; do node --check "$f" || echo "SYNTAX $f"; done >"$O/syntax.log" 2>&1; echo "syntax errors $(grep -c SYNTAX "$O/syntax.log")" >>"$O/progress"
run func $PY func_test.py "$U" "$O/func" fixtures/v1save.json
run world $PY world_test.py "$U" "$O/world" fixtures/v2save.json
run ai $PY ai_test.py "$U" "$O/ai" http://127.0.0.1:8766/v1 fixtures/v3save.json
run ai2 $PY ai2_test.py "$U" "$O/ai2" http://127.0.0.1:8766/v1
run release $PY release_test.py "$U" "$O/release" fixtures/v1save.json
run onboarding $PY onboarding_test.py "$U" "$O/onboarding"
run perf $PY perf_test.py "$U" "$O/perf"
run lod $PY lod_test.py "$U" "$O/lod"
run art $PY art_test.py "$U" "$O/art"
J=$(mktemp -d)
run keypolicy bash -c "javac -d $J ../android/src/com/fukong/xianmen/KeyPolicy.java KeyPolicyTest.java && java -cp $J com.fukong.xianmen.KeyPolicyTest"
run aihttp bash -c "javac -d $J ../android/src/com/fukong/xianmen/AiHttp.java AiHttpTest.java && java -cp $J AiHttpTest http://127.0.0.1:8766"
run balance $PY balance_sim.py "$U" "$O/balance" 200 1 2
date -u +"%T ALL DONE" >>"$O/progress"; cat "$O/progress"
