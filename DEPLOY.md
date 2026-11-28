# GapShore · 失业自救指南 部署说明

本项目基于 **Node.js 22+ 原生 `node:sqlite`**，**零第三方依赖**，512MB 内存的香港 / 日本 VPS 即可流畅运行。

## 1. 本地运行测试
```bash
node server.js
```
- 前台访问：`http://localhost:3000`
- 管理后台：`http://localhost:3000/admin`（默认密码 `gapshore2026`）

## 2. 部署到香港 / 日本 VPS（Ubuntu / Debian）

### 第一步：安装 Node.js 22+ 与 Caddy（自动 HTTPS）
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs caddy
```

### 第二步：上传代码并设置管理员密码
将整个目录上传到 `/opt/gapshore`，用 systemd 守护进程运行（替换 `你的强密码`）：
```bash
sudo tee /etc/systemd/system/gapshore.service << 'EOF'
[Unit]
Description=GapShore Web Server
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/gapshore
Environment=PORT=3000
Environment=ADMIN_PASSWORD=你的强密码
ExecStart=/usr/bin/node /opt/gapshore/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now gapshore
```

### 第三步：配置域名自动 HTTPS
1. 在域名商处将你的域名 A 记录解析到 VPS 的公网 IP。
2. 编辑 `/etc/caddy/Caddyfile`，填入本项目的 `Caddyfile` 内容并改成你的域名。
3. 重载 Caddy：`sudo systemctl reload caddy`。

### 数据备份
所有树洞、共创、连载章节和上传图片均保存在 `/opt/gapshore/data/` 目录（`gapshore.db` + `uploads/`），定期打包备份这一个目录即可。
