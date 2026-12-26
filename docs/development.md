# 本地开发

游戏和展示页分别在 `src/game/` 和 `src/viewer/` 中维护。各自的 index.html 保留结构和占位符，style.css 管理样式。修改后运行对应的构建命令并刷新浏览器。

游戏的七个 JS 文件共享作用域。执行顺序见 scripts/build_game.py 的 SCRIPTS。engine 负责 WASM 接口，resources 加载资源，renderer 渲染场景，audio 管理声音，map 和 ui 绘制地图与界面，main 启动主循环。

展示页来自压缩后的脚本。vendor.js 与 main.js 共享同一个闭包，构建时按顺序拼接。两段不能作为独立模块加载。原工程的变量名和模块边界无法完整恢复。

安装 Node.js 后运行 `python3 scripts/verify.py`，构建两个页面，检查内联脚本语法、模型文件头、压缩数据和 WASM。推送 dev-lintao 和创建 PR 时也会执行这些检查。修改交互后还应在支持 WebGL 2 的浏览器中测试。
