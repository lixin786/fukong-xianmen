# 任务 0 / v6.6.0 交付报告

## 改动

- 修复 Android AI Key 的 host 绑定漏洞。页面可以切换 Base URL，但已有 Key 不再被 `keyBind()` 静默改绑到新域名；必须重新通过 `keySet()` 保存 Key 才能建立新绑定。
- 空 host 不再写入绑定状态。
- `keyBind()` 返回成功/失败布尔值，保持旧页面调用兼容。
- 未改存档格式、游戏规则、AI 白名单或权限。

## 任务 0 自查

基线报告：`/home/daytona/task0/reports/task0-baseline.md`

- 宗门场景：82 draw calls、162,952 triangles、66 geometries、24 textures。
- 大世界：35 draw calls、6,200 triangles、80 geometries、34 textures。
- 测试环境为 Chromium + SwiftShader，不代表 Android 真机帧率。根据现有数据没有盲目改模型或 LOD。
- 200 日新存档策略模拟已完成。种田流暴露灵药无消耗导致库存线性膨胀，经商流和武力流在免费测试布置下资源增长较快。由于该轮免费布置不等于真实玩家流程，没有直接修改价格，避免误调。
- 首次启动、新手指引、首屏建筑卡和世界/AI 入口已检查，没有发现阻塞性问题。

## 构建与测试

- APK：`output/fukong-xianmen-v6.6.0.apk`
- versionCode：11
- versionName：6.6.0
- 包名：`com.fukong.xianmen`
- 权限：VIBRATE、INTERNET
- 证书 SHA-256：`2a32a3e3a5ab41828734fc05a9c786792b37cf1106b296a14304ea7e80138909`
- APK SHA-256：`ee025c59d199e6a61caab4c87756307740c27c6c36fcbec7d7f746bcd8eab1a6`
- APK 大小：2,043,042 bytes
- apksigner：v2、v3 通过
- func_test：21/21
- world_test：22/22
- ai_test：首次运行 46/47，单独重跑后 47/47；失败项是一次性 `tiandao_llm_applied` 时序波动，重跑通过。
- 控制台错误：无

## 未验证项

- 尚未在真机或 Android 模拟器运行，无法报告真实 45 FPS。
- AI 真实服务商连接未测试，只通过本地 mock 服务测试。
- 真实成本、升级、解锁顺序的 200 日模拟器仍需独立实现；本轮报告中的策略模拟使用了免费放置建筑，结果只用于发现增长方向。
