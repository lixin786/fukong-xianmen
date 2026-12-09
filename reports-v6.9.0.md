# v6.9.0 交付报告

变更明细见 `docs/CHANGELOG-v6.9.md`。

## 产物
| 文件 | 大小 | SHA-256 |
|---|---|---|
| `output/fukong-xianmen-v6.9.0.apk` | 2,080,130 B | `1f5c947c7645cc542f43f6634235217ed1079c6d7c0f4fc8ecbb2ece309d4593` |
| `output/fukong-xianmen-v6.9.0.aab`（可选，bundletool validate 通过） | 2,066,308 B | `f52708d0eeb2788aa0f26b8e5530bcc71a34d238cabbbb5ec147b7d253a4d523` |

包名 `com.fukong.xianmen`，versionCode 14，versionName 6.9.0，targetSdk 35，权限 VIBRATE + INTERNET，APK v2/v3 签名，证书 SHA-256 `2a32a3e3…80138909`（与 v6.5.0 相同）。包内无签名文件、测试工具、文档或 mock。

## 最终测试（实现全部完成后串行运行，`/home/daytona/test-v690-final`）
| 套件 | 结果 |
|---|---|
| func_test | 21/21 |
| world_test | 22/22 |
| ai_test | 47/47 |
| release_test（新） | 33/33 |
| onboarding_test（新，前 30 分钟） | 13/13 |
| perf_test（新，渲染预算） | OK |
| KeyPolicyTest（新，JVM） | 9/9 |
| AiHttpTest（JVM + mock） | 7/7 |
| balance_sim（新，200 日 × 3 流派 × 2 种子） | 不变量全部满足，无页面错误 |
| JS 语法检查 | 全部通过 |

测试代码调整：三个「更新说明」断言原来写死 `6.5`，改为读取当前版本号；world_test 第 4 步在 v6.5.0 原版上同样会被恰好开场的拍卖会弹窗挡住（已在 v6.5 源码复现），测试里先收起拍卖；world_test 推迟 v6.9 的定期事件，与原有「推迟叙事者」做法一致。

## 性能（SwiftShader，同一场景 v6.5.0 → v6.9.0）
| 场景 | 绘制调用 | 三角形 |
|---|---|---|
| 竖屏宗门·新局 | 86 → 85 | 16.3 万 → 16.4 万 |
| 竖屏宗门·发达 | 121 → 121 | 20.1 万 → 20.9 万 |
| 横屏宗门·发达 | 219 → 237 | 30.8 万 → 31.5 万 |
| 竖屏大地图·新局 | 35 → 38 | 0.62 万 → 0.76 万 |
| 大地图·发达（两场战争、分舵、附庸） | 38 → 61 | 0.62 万 → 0.96 万 |
帧时间在 SwiftShader 下只有相对意义，未在真机测量。

## 200 日模拟（第 200 天）
种田流 2 级（不建矿，灵石被坊市耗尽，属玩家选择）；经商流 4 级；武力流 5 级、占领 2 块领地。修复前三种流派全部卡在 1–2 级，灵石最高 10.5 万、灵丹 5.5 万。

## 未完成 / 未验证
- 流式输出未实现（原生通道为一次性回调）。
- 未在真机或 Android 模拟器上运行；真实服务商（Anthropic、Gemini 等）只验证了请求体与解析，未用真实 Key 联调。
- `web/tex`、`web/glb` 的原始来源在交接包中没有记录，上架前需补齐或替换。
- 局域网明文：Network Security Config 无法按网段放行，基础配置保留明文，公网 HTTP 由 `AiHttp.urlCheck` 拦截。
- 截图已生成在测试目录，但未做人工目检。
