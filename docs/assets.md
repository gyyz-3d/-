# 资源与模型

游戏资源清单 src/game/assets.txt 中的路径相对于 src/game/assets。文件名去掉扩展名后作为唯一 ID，通过 bytes(id) 读取。背景图 hills.webp 由样式单独引用。替换资源时保持格式、尺寸与数据布局。引擎是已编译的 WASM，场景和导航使用 zlib 压缩。

展示页使用 src/viewer/assets/campus.glb.gz。先导出 GLB 到一个尚不存在的文件，用 Blender 编辑并导出为 edited.glb，再导入。导入会覆盖压缩模型并重建展示页。

```sh
python3 scripts/build_viewer.py --export-glb campus.glb
python3 scripts/build_viewer.py --import-glb edited.glb
```

GLB 应内嵌纹理并保留展示页依赖的对象名。models/贵阳一中.blend 由 Git LFS 管理，使用 git lfs pull 获取。尚未确认该工程与展示页 GLB 的版本对应关系，构建不会自动转换它。
