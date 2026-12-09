# 浮空仙门 v6.9.1 交付报告（2026-12-10）

## 范围
按交付书「先修三、已知问题，再做四」：本版只处理三-1、三-4、三-5 中可由开发侧完成的条目。三-2（明文方案）、三-3（素材来源）需要所有者决定，未改动。

## 改动清单
1. **三-1 大地图 draw call**（`web/js/world-ext.js`）
   - 所有军队与附庸旗共用 3 个 `InstancedMesh`（士兵、旗杆、旗面，实例颜色取势力色），上限 24 支。
   - 围城环共用 1 个 `InstancedMesh`；全部分舵合并为 1 个顶点色网格，等级或数量变化时重建。
   - `MAP.armies / flags / branch` 键名保持不变，`release_test: map_visuals` 照常通过。
   - 大地图·发达：61 → 46 次（v6.5 基线 38，+21%，红线 49）。
2. **perf_test 按基线逐场景判定**（`tools/perf_test.py`、新增 `tools/perf-v650-baseline.json`）：每场景 draw call ≤ v6.5.0 同场景 × 1.3，超过即失败；三角形只设宽松上限。
3. **三-4 截图人工检查后修复**
   - 黑色六边形（func/p4_after_move）：岛上石子、花的 `InstancedMesh` 预分配槽位用不完，未写入槽位是单位矩阵，在岛心画出半径 1 的六棱球，大殿搬走后露出。改为把未用槽位缩放为 0（`game.js` 建岛处）。注意：曾尝试直接改 `count`，会导致岛面大片发暗，已放弃。新增断言 `release_test: no_identity_instances`。
   - 提示条（toast）被折成两行（「藏经阁 升至 5 / 级」）：`left:50%` 使可用宽度只剩半屏，改 `width:max-content`。
   - 提示条盖住面板：横屏时建筑面板在右侧，提示改放左半边；下方空间不够时改放到顶栏 / 指引框下方；提示显示期间每 300ms 重新定位（抽屉在提示之后打开也能避开）。
   - 竖屏大地图左右两列州被裁：`fitDist` 原来上限 420，现按宽、高两个方向分别求距离取大者（上限 520，缩放上限 540），雾随距离后移。
   - 飘字（Lv 提升等）层级从 9 降到 4，不再盖在按钮和面板上。
4. **三-5**
   - 秘境：选中「秘境」建筑时先弹出二选一（云游探索 60 秒 / 秘境远征五层），并写明区别；建筑说明同步改写。探索进行中按钮仍可点（可进远征）。
   - AI 预设模型名按 2026-12 官方文档更新：Anthropic `claude-sonnet-4-5` → `claude-sonnet-5-5`；Gemini `gemini-2.5-flash`（已弃用，自动转到 3.5 Flash-Lite）→ `gemini-4-hydrogen`。仍未用真实 Key 调用过。
5. 版本 6.9.1 / versionCode 15，更新说明加入 v6.9.1 条目。

## 测试（`tools/run_all_tests.sh`，串行，SwiftShader）
| 套件 | 结果 |
|---|---|
| 语法检查 | 0 错误 |
| func_test | 21/21 |
| world_test | 22/22 |
| ai_test | 47/47 |
| release_test | 34/34（新增 no_identity_instances） |
| onboarding_test | 13/13 |
| perf_test | 按基线全部通过 |
| KeyPolicyTest | 9/9 |
| AiHttpTest | 7/7 |
| balance_sim | 不变量通过，pageerror 0 |

### draw call 对比（v6.5.0 / v6.9.0 / v6.9.1）
| 场景 | v6.5.0 | v6.9.0 | v6.9.1 | 相对 v6.5 |
|---|---|---|---|---|
| 竖屏宗门·新局 | 86 | 85 | 90 | +5% |
| 竖屏宗门·发达 | 121 | 121 | 121 | 0% |
| 横屏宗门·新局 | 134 | — | 133 | -1% |
| 横屏宗门·发达 | 219 | 237 | 240 | +10% |
| 竖屏大地图·新局 | 35 | 38 | 38 | +9% |
| 大地图·发达 | 38 | 61 | 46 | +21% |

## 产物
- `output/fukong-xianmen-v6.9.1.apk`，2,080,130 B，SHA-256 `84aede2406b95d4aa9a05aaa55a224fe8177d9d36b08e15fe618c100cd181671`
- 证书 SHA-256 `2a32a3e3a5ab41828734fc05a9c786792b37cf1106b296a14304ea7e80138909`（与 v6.5.0 / v6.9.0 相同）
- 包名 com.fukong.xianmen，versionCode 15，versionName 6.9.1，权限 VIBRATE、INTERNET
- 未构建 AAB。
- Git：分支 `v6.9.x`，`882a2e1` v6.9.0 基线、`53affd5` / `9e13f82` v6.9.1。

## 构建环境说明
构建机是 aarch64：build-tools 35.0.0 的 aapt2、zipalign 是 x86-64 二进制，用 qemu-user 运行（Debian 自带的 aapt2 2.19 读不了 android-35 的资源表）。d8、apksigner 为 Java，可直接运行。JDK 21。

## 未验证项与已知限制
- **没有在真机或模拟器上运行过**；帧率仍只有 SwiftShader 相对数据。
- 三-2 明文方案待所有者在 A / B / C 中选择，当前维持 A（现状）。
- 三-3 素材来源仍不明，上架前必须处理。
- 首次进入时隐私提示条会压在大地图抽屉底部按钮上（w5_diplomacy 截图）；横屏下建筑面板仍占右半屏，横屏 HUD 整体紧凑化未做。
- 种田流 200 天仍停在 2 级（属任务 0-3，未动）。
- 其他 AI 预设（DeepSeek、通义、Kimi、GLM、硅基流动）模型名未重新核对。
