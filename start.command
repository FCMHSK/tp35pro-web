#!/bin/bash
set -e

cd "$(dirname "$0")"

# Find a free port starting at 8765
PORT=8765
while lsof -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1; do
  PORT=$((PORT + 1))
done

URL="http://127.0.0.1:${PORT}/"
echo "正在启动 TP35 Pro 离线控制台: ${URL}"
echo "提示：WebHID 需要使用 Chrome 或 Edge 浏览器。按 Ctrl+C 停止服务。"

# Open in Chrome/Edge if available, otherwise default browser
(
  sleep 0.6
  if [ -d "/Applications/Google Chrome.app" ]; then
    open -a "Google Chrome" "$URL"
  elif [ -d "/Applications/Microsoft Edge.app" ]; then
    open -a "Microsoft Edge" "$URL"
  else
    open "$URL"
  fi
) &

exec python3 -m http.server "$PORT" --bind 127.0.0.1
