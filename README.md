# 浮空仙门 (Fukong Xianmen)

3D 修仙宗门经营 + 大世界 + AI 天道的安卓手游。极简原生 Android 外壳（Java，不用 Gradle）+ WebView 加载纯前端游戏（three.js r160）。

## 仓库结构

```
.
├── android/        # 原生外壳：MainActivity / AiHttp / KeyVault 等
├── web/            # 游戏本体（纯前端）：js/ 逻辑、tex/ 贴图、glb/ 模型
├── tools/          # 构建辅助、Playwright 测试（func/world/ai 三套）
├── build.sh        # APK 构建脚本（aapt2→javac→d8→zipalign→apksigner）
├── build-aab.sh    # AAB 构建脚本
├── handoff/        # ★ 交接开发提示词与任务交付书（接手先读这里）
└── releases/       # 历史安装包（APK/AAB），供参考与回归对比
```

## 接手开发（给新 Agent）

**第一步**：读 `handoff/浮空仙门-交接开发提示词.md`（通用上下文 + 硬性约束），再看 `handoff/浮空仙门-v6.9.6-后续任务交付书.md`（当前任务）。

完整交接规则、技术架构、测试方法都在 `handoff/` 里，照它做。

## 构建

依赖：JDK 17 + Android SDK（`platforms;android-35`、`build-tools;35.0.0`）。

```bash
SDK=/path/to/android-sdk JAVA_HOME=/path/to/jdk17 ./build.sh [out.apk]
# 或 AAB：
SDK=/path/to/android-sdk JAVA_HOME=/path/to/jdk17 ./build-aab.sh
```

## ⚠️ 签名说明

- 正式包必须用项目所有者提供的**同一个 keystore**（v2+v3 签名），否则玩家无法覆盖安装、会丢存档。
- 该 keystore 与密码属于**机密**，**不在此公开仓库中**（`signing/` 已被 `.gitignore` 排除）。
- 需要签名时，请向项目所有者索取 `signing/` 目录（私发，切勿提交或公开）。
- 本地自测可先用自建 debug keystore 临时签名，但**交付/发版必须换回原 keystore**。