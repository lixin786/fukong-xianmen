# 素材与许可记录（v6.9.0）

| 路径 | 来源 | 许可 | 状态 |
|---|---|---|---|
| `web/js/three.min.js` | three.js r160，https://github.com/mrdoob/three.js | MIT | 可商用，保留版权声明 |
| `web/tex/*.webp`（20 张） | 由 `tools/prepare_assets.py` 从 6.2.1 版 APK 内嵌 base64 贴图拆出并重新编码 | **交接包未记录原始来源** | ⚠ 上架前必须补齐来源 URL 与许可；无法确认的请替换为 CC0 贴图（如 Poly Haven）或程序化贴图 |
| `web/glb/rocks.glb` `fern.glb` `lantern.glb` `stump.glb` | 同上，自 6.2.1 版 APK 拆出 | **交接包未记录原始来源** | ⚠ 同上；国风模式下 `lantern.glb` 本就不加载 |
| 宗门建筑、弟子、九州地图、地标、行军、分舵、天象与后期 | 代码程序化生成（`game.js` / `world-map.js` / `world-ext.js`） | 项目自有 | — |
| 音效与背景音 | Web Audio 实时合成（`game.js` XF 模块），无音频文件 | 项目自有 | — |
| 界面图标 | 系统 emoji 字体 | 随系统 | — |

v6.9 没有新增任何二进制素材，APK 体积增量全部来自脚本。若以后引入外部素材，请在本表追加一行：路径、来源 URL、作者、许可、是否需要署名（需要署名的同时写进游戏内「设置 → 隐私政策与用户协议」下方的关于信息）。

## v6.9.4 新增
| 素材 | 作者 | 许可 | 用途 | 文件 |
|---|---|---|---|---|
| RPG Character Pack · Wizard（含 Idle / Spell1 动作） | Quaternius | CC0 1.0 | 宗门长老（骨骼动画）、大地图八方首领（烘焙姿势） | web/js/cc0-char.js（由 tools/cc0/Wizard.glb 转换） |
