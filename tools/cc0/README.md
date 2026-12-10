# CC0 人物模型转换

- 来源：Quaternius「RPG Character Pack」Wizard（CC0 1.0，https://quaternius.com/packs/rpgcharacters.html），GLB 取自 Hugging Face 数据集 codepawl/quaternius-glb（engine 档，cc0-1.0）。
- `python3 tools/cc0/export.py`（需 numpy）→ 生成 `web/js/cc0-char.js`：量化顶点、骨骼、Idle / Spell1 两段动作、按骨骼分区的顶点色区域，以及烘焙好的施法姿势（大地图首领用）。
- 运行时（rt.js 拼在数据后）：`CC0.skinned(kind,col)` 骨骼动画人物；`CC0.baked(kind,col,{noBeard})` 静态几何，可并入合并网格。
