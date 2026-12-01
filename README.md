# Metro Start

一个受 Windows 8 开始屏幕启发、面向 FNOS Docker 服务的浏览器导航主页。项目从 [olton/metroui](https://github.com/olton/metroui) 中提取图标字体作为视觉素材，但不依赖 Metro UI 的完整 CSS/JS 运行时。

## 源码分析

Metro UI 的仓库结构、磁贴规范、图标素材与取舍说明见 [SOURCE-ANALYSIS.md](SOURCE-ANALYSIS.md)。

## 运行

### Docker（推荐）

```bash
cd /home/MrQiang/metroui/metro-start
cp .env.example .env          # 按需修改，默认 SQLite
docker compose up -d --build
```

然后访问 <http://<主机>:4173/>。数据保存在 Docker 具名卷 `metro-start-data`（容器内 `/app/data`）中，`docker compose down` 不会删除；只有 `docker compose down -v` 才会清空。

构建时如果 Docker Hub 或 PyPI 不可达，可覆盖镜像源：

```bash
docker build \
  --build-arg PYTHON_IMAGE=docker.m.daocloud.io/library/python:3.11-slim \
  --build-arg PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple \
  -t metro-start:latest .
```

### Python 直接运行

```bash
cd /home/MrQiang/metroui/metro-start
python3 serve.py              # 默认 SQLite，数据写入 data/metro-start.db
```

`serve.py` 同时提供静态文件和 `/api/state` 接口，不再支持用 `python3 -m http.server` 运行——那样页面仍能打开，但所有修改只会留在浏览器里。

## 数据库配置

默认使用 **SQLite**，零配置、零外部依赖。后端通过环境变量或 `config.json` 选择，优先级为：环境变量 > `config.json` > 内置默认。完整键名见 [`.env.example`](.env.example) 和 [`config.example.json`](config.example.json)。

### 使用 MySQL

在 `.env` 中设置：

```bash
METRO_START_BACKEND=mysql
METRO_START_MYSQL_HOST=mysql-server      # 容器内用服务名；宿主机测试用 127.0.0.1
METRO_START_MYSQL_PORT=3306
METRO_START_MYSQL_USER=root
METRO_START_MYSQL_PASSWORD=<密码>
METRO_START_MYSQL_DATABASE=metro_start
```

- 账号需要有 `CREATE DATABASE` 权限，库和表会在首次连接时自动创建（`utf8mb4`）。
- 若 MySQL 运行在另一个 Compose 项目里，`docker-compose.yml` 已把本服务接入 `mysql-server_default` 外部网络，容器内可直接用 `mysql-server` 或 `mysql` 作为主机名。改用其他 MySQL 时修改该文件底部的网络名，或直接填宿主 IP。
- PyMySQL 是纯 Python 驱动，`requirements.txt` 里已包含；它不启动额外的 MySQL 服务。

### 数据迁移

- 首次打开时若数据库为空、而浏览器里已有旧的 `metro-start:v2` 数据，会自动上传为初始数据。
- 手动备份 SQLite：复制 `data/metro-start.db`（连同 `-wal`、`-shm`）。MySQL：`mysqldump metro_start`。
- 页面设置抽屉里的"数据存储"分区会显示当前后端、revision 与同步状态，并提供"立即同步"和"从服务器重新加载"。

### 安全说明

写入接口**没有鉴权**，局域网内任何能访问主页的人都可以修改磁贴和设置。请只在可信网络内使用，不要直接暴露到公网；如需公网访问，请在前面加一层带认证的反向代理。

直接双击 `index.html` 也能打开，但建议通过 HTTP 服务打开，以确保字体与浏览器存储行为一致。

## 功能

- 实时时钟和中文时段问候，时间固定使用 24 小时制
- 默认收录当前 FNOS 主机上由 Docker 暴露的 Web 控制台
- 磁贴地址自动使用当前主页的主机名，适配局域网 IP 变化
- Bing、Google、百度、DuckDuckGo 搜索引擎下拉切换
- 输入网址直接打开，输入普通文字调用搜索
- 小、中、宽、大四种磁贴尺寸
- 添加、编辑、右键编辑、双重确认删除
- 拖动磁贴排序（鼠标/笔），或聚焦磁贴后用 `Alt + 方向键` 调整顺序
- 新增磁贴后自动切换到它所在的页，避免长列表里“保存后看不见”
- 所有磁贴统一使用 Metro 蓝 `#0078d7`，Metro UI 图标可自定义，并自动选择对比度更高的文字颜色
- 图标居中、标签使用底部品牌栏；可在磁贴右上或右下设置最多 12 个字符的角标
- 右上角标会避让编辑按钮；小磁贴空间不足时显示省略号，不会越界
- 编辑按钮仅在悬停或键盘聚焦按钮自身时出现，不会因扫过磁贴任意区域而弹出；触控设备保持常显
- 深色/浅色背景、显示/隐藏磁贴图标
- 所有快捷方式和偏好保存在服务器数据库（默认 SQLite，可切 MySQL），浏览器 `localStorage` 的 `metro-start:v2` 键作为缓存与离线降级
- 设置使用右侧抽屉：遮罩、关闭按钮或 `Esc` 均可关闭，关闭后焦点返回“设置”按钮
- 磁贴使用纯色背景，无渐变和高光叠层，贴近原版 Win8 开始屏幕
- 悬浮/按下不放大、不位移，保持 Win8 磁贴的固定几何尺寸；悬停仅使用克制的亮度与外阴影变化
- 点击磁贴时按点击方位做整块 3D 翻转，背面显示主机端口，翻完再进入目标服务；悬停不会翻转
- 小磁贴标签在桌面和手机端均保持 10px，触控编辑按钮在不放大图标的前提下扩大命中区
- 支持桌面、平板和手机布局：桌面大磁贴约 314px、手机大磁贴约 273px，并包含键盘焦点与减少动画适配
- 按可用网格自动分页：桌面 4 行一页，手机一页最多容纳两个宽磁贴或四个小磁贴
- 整页横向翻页动画：按钮、菱形页码、`Home` / `End`、左右方向键、横向滚轮或触控横滑都可切换页面
- 磁贴自身翻转与整页翻页互不混淆；按 Enter 打开磁贴时同样会先翻转
- 磁贴入场动画仅在首次加载和新增时播放；编辑、删除、拖动排序和窗口缩放不会让全部磁贴重播
- 触控横滑不会触发拖动排序；排序只发生在当前可见页内
- 跨页拖动排序会写入当前分组的持久化顺序，刷新后保持，且不会影响其他分组
- 编辑按钮、拖动排序和带 `Ctrl` / `Cmd` / `Shift` / `Alt` 的点击不会误触翻转

搜索框快捷键：`/` 或 `Ctrl/Cmd + K`。翻页快捷键在输入框、下拉框和编辑弹窗打开时自动停用，避免干扰光标移动。

## 与参考工程的差异

已从 Metro UI 磁贴组件移植：

- 居中图标与尺寸层级
- 底部 `.branding-bar` 品牌栏
- `.badge-top` / `.badge-bottom` 对应能力的导航页角标
- 磁贴文字禁止拖选
- 纯色背景和固定几何尺寸

以下能力**有意不移植**：

- 图片轮播、`image-set`、hover slide/zoom、cover 背景图
- 44×44 的 `.tile-app`
- 显式 12 列/行定位和复杂响应式定位类
- `.tiles-group` 分组标题

当前页面是静态 Docker 导航主页，重点是磁贴本身的可读性、分页和编辑，不需要把完整 Metro UI 内容组件搬进来。双面翻转也是本项目的刻意扩展，不是参考工程原有行为。

## Docker 服务入口

默认磁贴使用当前访问主页的主机名加各容器映射端口。例如从 `http://192.168.8.114:4173/` 打开时，Jellyfin 磁贴指向 `http://192.168.8.114:8096/`。

| 服务 | 地址 |
| --- | --- |
| Sun-Panel | `http://<主机>:3003/` |
| Jellyfin | `http://<主机>:8096/` |
| Emby | `http://<主机>:8098/` |
| Portainer | `http://<主机>:9000/` |
| Home Assistant | `http://<主机>:8123/` |
| SmartStrm | `http://<主机>:8024/` |
| AutoSymlink | `http://<主机>:8095/` |
| MDC-NG | `http://<主机>:9208/` |
| Ecomp | `http://<主机>:5000/` |
| WorkBuddy | `http://<主机>:8788/` |
| QuantumArk | `http://<主机>:8790/` |
| 未雨 MCP | `http://<主机>:8787/` |
| MeatShell | `http://<主机>:8765/` |
| 弹幕 API | `http://<主机>:9321/` |
| 定时任务 | `http://<主机>:3012/` |
| OPHANIM | `http://<主机>:18789/` |

主页本身运行在 `4173` 端口，这些容器使用 Docker 单独映射到 FNOS 主机的端口。容器 IP 不直接暴露给浏览器，所以磁贴使用“主机局域网 IP + 映射端口”。

## 验证记录

- `node --check app.js`
- Chromium 无头浏览器实测：1920px 至 320px 共 13 个视口无横向溢出，12/8/5 列响应式布局与大磁贴宽度正确
- 1440px 为 2 页，375px 压缩后为 7 页；320px 下分页控制条完整落在视口内
- 翻页过程中捕获到连续中间帧，轨道确实执行 400ms 横向过渡，而非瞬间跳转
- 磁贴点击过程中捕获到连续 `rotateY` / `rotateX` 中间帧，动画结束后才导航；悬停时 transform 为 `none`
- 图标在四种磁贴尺寸中均位于正面中心；标签使用底部品牌栏；角标可添加、编辑、删除并在刷新后保留
- 添加大磁贴后会直接切到其所在页；桌面端和 375px 手机端的新增磁贴均落在视口内
- 在 1440、1160、1159、900、768、761、760、600、430、375、320px 共 11 个断点检查角标：无越界、无横向溢出、不遮挡编辑按钮或品牌栏
- 12 字符长角标在小磁贴中按空间省略；角标位置字段缺失时回退为右上，仍会避让编辑按钮
- 顶部/底部边缘触发 `rotateX`，左右边缘触发 `rotateY`；Enter 可翻转打开，编辑按钮、拖拽和修饰键点击不翻转
- 背面在无障碍树中隐藏，避免重复朗读；减少动态效果模式直接打开目标地址
- 方向键在搜索框、编辑表单内不会翻页；`Home` / `End` 在页面空白区域可回到首页/末页
- 触控横滑会翻页且不会启动拖动排序；鼠标拖动排序后会重新分页并恢复焦点
- 每一页使用独立的 `.tile-page` 网格；隐藏页的磁贴从 Tab 顺序中移除
- 新增、编辑、删除、拖动排序、主题/图标开关及刷新持久化均已通过
- 非法网址协议会被拦截，网址直达与搜索引擎切换已验证
- 16 个默认磁贴的文字对比度均达到 WCAG AA（最低 4.63:1）
- 1440px 与 375px 下可见页磁贴无重叠或越界
- 浏览器控制台与页面运行时错误均为 0
- 24 小时制边界（午夜、中午）统一显示为 `00:xx` / `12:xx`，不出现 `24:xx`

## 素材来源与许可

本项目复用了 Metro UI 5.1.21（提交 `d7524f4ee`）的 `metro-ui-core` 图标字体及图标映射：

- 素材源码：<https://github.com/olton/metroui>
- 本地字体：`assets/fonts/metro-ui-core.woff`
- 图标映射：`assets/metro-ui-icons.css`
- 许可证：MIT，版权归 Serhii Pimenov 所有

完整许可文本见 `assets/fonts/METROUI-LICENSE.txt`。Metro UI 原项目中部分 `CREDITS.md` 文案使用了 “All Rights Reserved”，但其仓库根目录与包声明均为 MIT；本项目按字体目录随附的 MIT 文本保留署名与许可。Windows 与 Microsoft 是 Microsoft Corporation 的商标，本项目仅作设计风格致敬，与 Microsoft 无关联。
