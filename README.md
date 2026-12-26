# 漫游贵阳一中

[在线游玩](https://gyyz-3d.github.io/game/) · [版本下载](https://github.com/gyyz-3d/game/releases) · [4.2.8 更新记录](CHANGELOG.md)

在三维校园中步行、骑车、驾车或飞行，探索贵阳一中和观山湖。也可以使用独立的模型展示页浏览校园。

## 离线使用

在 GitHub Releases 的附件中选择游戏版（`gyyz-game-v4.2.8.html`）或模型展示版（`gyyz-viewer-v4.2.8.html`）。下载后用支持 WebGL 2 的浏览器打开即可，无需解压或启动服务器。

## 本地构建

在仓库根目录使用 Python 3.9 或更高版本构建，无需安装第三方 Python 包。

| 页面 | 构建命令 | 输出文件 |
| --- | --- | --- |
| 漫游贵阳一中 | `python3 scripts/build_game.py` | `dist/index.html` |
| 三维校园展示 | `python3 scripts/build_viewer.py` | `dist/model/index.html` |

请直接编辑 `src/` 下的文件。重新构建会覆盖对应的输出文件。

[开发指南](docs/development.md) · [资源与模型](docs/assets.md) · [发布流程](docs/release.md)
