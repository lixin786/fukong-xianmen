# 发布检查清单（v6.9.0）

本清单只列准备工作，**不代表已经提交任何商店**。

## 构建
- [ ] `VCODE=14 VNAME=6.9.0 ./build.sh output/fukong-xianmen-v6.9.0.apk`（aapt2 → javac → d8 → zipalign → apksigner v2+v3）
- [ ] 可选 Google Play：`BUNDLETOOL=… ./build-aab.sh output/fukong-xianmen-v6.9.0.aab`，`bundletool validate` 通过
- [ ] 证书 SHA-256 = `2a32a3e3a5ab41828734fc05a9c786792b37cf1106b296a14304ea7e80138909`（与 v6.5.0 相同，才能覆盖安装、保留存档）
- [ ] 包名 `com.fukong.xianmen`、versionCode 14 > 已发布的 10/11、targetSdk 35、minSdk 24
- [ ] 权限只有 `INTERNET`、`VIBRATE`；`aapt2 dump badging` 核对
- [ ] APK ≤ 15 MB；包内不含 `signing/`、`tools/`、`docs/`、mock 服务器、测试存档
- [ ] `signing/` 只在构建机上，不进 Git、不进交接包以外的任何地方

## 测试（全部串行，SwiftShader 无头浏览器 + JVM）
- [ ] `func_test.py` 21/21、`world_test.py` 22/22、`ai_test.py` 47/47
- [ ] `release_test.py`（九州霸业、秘境、大比、剧本、存档位、设置、服务商适配、注入防护、大地图、面板）
- [ ] `onboarding_test.py`（前 30 分钟）、`perf_test.py`（渲染预算）、`balance_sim.py`（200 日 × 3 流派 × 2 种子，不变量）
- [ ] `AiHttpTest.java`（原生 HTTP 通道，需 `mock_llm.py`）、`KeyPolicyTest.java`（Key 域名绑定）
- [ ] 真机：Android 7（API 24）与 Android 14/15 各一台；覆盖安装 v6.5.0 后存档完整；返回键、前后台切换、横竖屏

## 合规
- [ ] 应用内：设置 → 隐私政策与用户协议（离线、无收集、AI 数据流向、Key 存储、适龄 12+）
- [ ] 商店后台隐私政策链接：把 `docs/privacy-policy.md` 发布到可公开访问的网址，并补上开发者名称与联系邮箱
- [ ] 国内商店：软件著作权或电子版权证明、ICP 备案（如商店要求）、适龄提示 12+、隐私政策首次启动可见（已附在首个弹窗）
- [ ] Google Play：Data safety 填「不收集数据」；AI 功能为用户自带 Key 的第三方服务，需在说明中披露；内容分级问卷
- [ ] `docs/assets-license.md` 中两项 ⚠（贴图与 GLB 来源未记录）必须在上架前补齐或替换

## 网络安全
- 页面只从 `https://appassets.androidplatform.net` 载入，`file://` 关闭
- 出站请求只有玩家配置的大模型接口：原生 `AiHttp.urlCheck` 要求公网 HTTPS，HTTP 仅限本机与局域网；不跟随重定向
- `network_security_config.xml` 只信任系统 CA；因 NSC 无法按 IP 段放行，基础配置保留明文以支持局域网自建模型（说明见该文件注释）
