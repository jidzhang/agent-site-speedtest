# AI 智能体测速站(纯静态)

访问者在**自己的浏览器**里实测 OpenCode / CommandCode / OpenDesign / OpenKodo 的连接速度,决定买哪一家。
所有请求由浏览器直发目标站,没有后端,不收集、不上传任何数据。本 README 是给站主看的运维文档。

## 功能

- **手机适配**:820px 以下每家服务一张卡片,指标带标签;更宽的屏幕显示为一张表。
- **五语切换**:英 / 法 / 德 / 中 / 日,默认跟随浏览器语言,右上角可手动切换。文案全在 `assets/i18n.js`。
- **明暗主题**:默认跟随系统,右上角三档可选(跟随系统 / 浅色 / 深色)。
- **120 秒冷却**:测速进行中按钮禁用;测完后 120 秒内不能再测,避免对目标站频繁请求。改 `assets/app.js` 里的 `COOLDOWN_MS`。

## 目录

```
index.html            页面结构(内置英文文案)
config.js             目标站配置
assets/i18n.js        五语文案
assets/app.js         测速、渲染、语言、主题
assets/style.css      样式与配色(颜色都在顶部的 :root 变量里)
deploy/caddy-site-block.conf  Caddy 站点块片段
deploy/deploy.sh      服务器部署脚本(Ubuntu / Debian + Caddy)
tools/verify.mjs      无头浏览器自检脚本(不需要部署)
```

## 本地预览与自检

```
python -m http.server 8787
node tools/verify.mjs            # 完整一轮,含等待冷却结束,约 5 分钟
FAST=1 node tools/verify.mjs     # 跳过冷却等待,约 2 分钟
```

## 部署（Caddy）

把整个目录传到服务器，在项目目录里执行：

    sudo bash deploy/deploy.sh                     # 默认跑在 8080 端口
    sudo bash deploy/deploy.sh speed.example.com   # 有域名时用这个，Caddy 自动签 HTTPS

脚本会装 Caddy（如果没装）、把站点发布到 `/var/www/agent-site-speedtest`、
在 `/etc/caddy/Caddyfile` 里追加带标记的站点块；重复执行会先删旧块再追加，
改坏了会自动恢复原配置。云安全组放行对应端口（8080，或域名模式的 80 / 443）。

## 换域名 / 加站点

只改 `config.js`。`download.bytes` 用 `curl -sI https://域名/favicon.ico` 核对;小于 50 KB 的文件按耗时计分,不折算速度。

## 命名依据

三家官网都自称 agent(OpenCode: "The open source coding agent";CommandCode: "the coding agent built for open models";
OpenDesign: "The First Collaborative Design Agent Workspace"),没有一家用 cheap 定位自己,所以站点叫 AI Agent Speed Test,对三家的表述保持中立。
