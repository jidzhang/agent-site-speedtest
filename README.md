# AI 智能体测速站(纯静态)

访问者在**自己的浏览器**里实测 OpenCode / CommandCode / OpenDesign / OpenKodo / ClinePass 的连接速度,决定买哪一家。
所有请求由浏览器直发目标站,没有后端,不收集、不上传任何数据。本 README 是给站主看的运维文档。

## 功能

- **手机适配**:820px 以下每家服务一张卡片,指标带标签;更宽的屏幕显示为一张表。
- **五语切换**:英 / 法 / 德 / 中 / 日,默认跟随浏览器语言,右上角可手动切换。界面文案在 `assets/i18n.js`。
- **明暗主题**:默认跟随系统,右上角三档可选(跟随系统 / 浅色 / 深色)。
- **120 秒冷却**:测速进行中按钮禁用;测完后 120 秒内不能再测,避免对目标站频繁请求。改 `assets/app.js` 里的 `COOLDOWN_MS`。
- **10 美元档套餐对比**:页面最下方,五种语言的数据都在 `assets/plans.js`,改价格和额度只动这个文件。

## 目录

```
index.html            页面结构(内置英文文案)
config.js             目标站配置
assets/i18n.js        五语文案
assets/plans.js       10 美元档套餐对比(五语数据)
assets/app.js         测速、渲染、语言、主题
assets/style.css      样式与配色(颜色都在顶部的 :root 变量里)
deploy/caddy-site-block.conf  线上 Caddy 站点块的参考(现网已配好,脚本不会动 Caddy)
deploy/deploy.sh      服务器部署脚本(Ubuntu / Debian + Caddy)
tools/verify.mjs      无头浏览器自检脚本(不需要部署)
tools/deploy-sim.sh   部署脚本的本机沙箱试跑:改 deploy/deploy.sh 后先跑它
tools/ 下的其余文件   开发时用过的截图、对齐、迁移脚本,留档用
```

## 本地预览与自检

```
python -m http.server 8787
node tools/verify.mjs            # 完整一轮,含等待冷却结束,约 6 到 10 分钟
FAST=1 node tools/verify.mjs     # 跳过冷却等待,约 4 到 7 分钟(线路差时更久)
bash tools/deploy-sim.sh         # 在本机沙箱里试跑部署脚本,不需要服务器,十几秒
```

自检脚本会访问真实的五家服务,并在同一标签页里测两次;精确的分数和各种异常状态用注入的假网络、
假配置来验证,那部分结果不随线路变化。截图在 `.verify/shots/`。

## 部署（文件同步）

Caddy 已经配置好，脚本只负责把页面代码同步到网站目录。在服务器上的项目目录里执行：

    sudo bash deploy/deploy.sh                       # -> /opt/www/html/speed
    sudo bash deploy/deploy.sh /其他/网站目录         # 目录不同时用这个

脚本把 `index.html`、`config.js` 和整个 `assets/` 复制过去并覆盖旧文件，目录不存在会自动创建。
`assets/` 里新增文件会直接跟着发出去，不用改脚本。日常发布流程：服务器上 `git pull`，再跑一遍脚本。

## 换域名 / 加站点

换探测地址只改 `config.js`。加一家新服务时,除了 `config.js`,页头标题、简介和套餐对比里的服务名单
是手写的,在 `index.html`、`assets/i18n.js`(五种语言)和 `assets/plans.js` 里,要一并改。
`download.bytes` 用 `curl -sI <文件地址>` 核对;小于 50 KB 的文件按耗时计分,不折算速度。

## 命名依据

OpenCode、CommandCode、OpenDesign 三家官网都自称 agent(OpenCode: "The open source coding agent";CommandCode: "the coding agent built for open models";
OpenDesign: "The First Collaborative Design Agent Workspace"),没有一家用 cheap 定位自己,所以站点叫 AI Agent Platform Speed Test,
对五家的表述保持中立。
