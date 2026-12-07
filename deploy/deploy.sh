#!/usr/bin/env bash
# 私有化部署脚本：构建前端 → 同步到目标目录 → 重启后端 → 健康检查
#
#   bash deploy/deploy.sh user@host /opt/vocational-course
#
# 前置：目标机已装 node(>=18)、nginx；nginx 配置见 deploy/nginx.conf，
#      systemd 单元见 deploy/vocational-course.service
set -euo pipefail

TARGET="${1:?用法: deploy.sh user@host [目标目录]}"
DEST="${2:-/opt/vocational-course}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-9200}"

echo "== 1/5 构建前端"
( cd "$ROOT/web" && npm ci --silent && npm run build )
test -f "$ROOT/web/dist/index.html" || { echo "构建失败：dist/index.html 不存在"; exit 1; }

echo "== 2/5 准备远端目录"
ssh "$TARGET" "mkdir -p '$DEST/server/src' '$DEST/web/dist'"

echo "== 3/5 同步代码与产物"
rsync -az --delete "$ROOT/server/src/" "$TARGET:$DEST/server/src/"
rsync -az "$ROOT/server/package.json" "$ROOT/server/package-lock.json" "$TARGET:$DEST/server/"
rsync -az --delete "$ROOT/web/dist/" "$TARGET:$DEST/web/dist/"
rsync -az "$ROOT/serve.mjs" "$TARGET:$DEST/" 2>/dev/null || true

echo "== 4/5 安装依赖并重启后端"
ssh "$TARGET" "cd '$DEST/server' && npm ci --omit=dev --silent && sudo systemctl restart vocational-course && sleep 1 && systemctl is-active --quiet vocational-course"

echo "== 5/5 健康检查"
ssh "$TARGET" "curl -sf -o /dev/null -w 'api=%{http_code}\n' http://127.0.0.1:$PORT/api/meta"

echo "部署完成：http://<host>/v/login"
