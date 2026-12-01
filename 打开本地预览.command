#!/bin/zsh
set -eu
cd -- "${0:A:h}"
runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin"
if [[ -x "$runtime/node" ]]; then export PATH="$runtime:$PATH"; fi
port=3233
if curl -fsS --max-time 2 "http://127.0.0.1:$port" | grep -q 'Our Atlas'; then
  open "http://127.0.0.1:$port"
  exit 0
fi
if [[ ! -f node_modules/next/dist/bin/next ]]; then
  print '请先按 README 安装依赖。'
  read -r '?回车退出'
  exit 1
fi
if [[ -e .next/BUILD_ID ]]; then
  mode=start
  export OUR_ATLAS_LOCAL=1
else
  mode=dev
fi
export NEXT_TELEMETRY_DISABLED=1
node node_modules/next/dist/bin/next "$mode" --hostname 127.0.0.1 --port "$port" &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT INT TERM
for ((i=0; i<45; i++)); do
  if ! kill -0 "$server" 2>/dev/null; then wait "$server"; exit 1; fi
  if curl -fsS --max-time 2 -o /dev/null "http://127.0.0.1:$port"; then
    open "http://127.0.0.1:$port"
    break
  fi
  sleep 1
done
wait "$server"
