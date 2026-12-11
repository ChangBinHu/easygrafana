#!/bin/bash
# Double-click on macOS. Uses existing runtimes; never downloads dependencies or reads credentials.
set -u
installer_dir="$(cd -- "$(dirname -- "$0")" && pwd -P)" || exit 1
finish() {
  local code="$1"
  if [[ -t 0 ]]; then
    printf '\n按回车关闭安装窗口…'
    read -r _reply || true
  fi
  exit "$code"
}
if [[ "$(uname -s)" != Darwin && "$(uname -s)" != Linux ]]; then
  printf '当前安装器仅支持 macOS 和 Linux。\n' >&2
  finish 1
fi
if [[ -n "${EASYGRAFANA_NODE:-}" ]]; then
  candidates=("$EASYGRAFANA_NODE")
else
  candidates=("$(command -v node 2>/dev/null || true)" /opt/homebrew/bin/node /usr/local/bin/node /usr/bin/node
    "$HOME"/.volta/bin/node "$HOME"/.nvm/versions/node/*/bin/node
    "$HOME"/.local/share/fnm/node-versions/*/installation/bin/node)
fi
runtime=''
for candidate in "${candidates[@]}"; do
  if [[ -f "$candidate" && -x "$candidate" ]] && "$candidate" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' >/dev/null 2>&1; then
    runtime="$candidate"
    break
  fi
done
if [[ -z "$runtime" ]]; then
  printf '未找到 Node.js 18 或更新版本。\n请先安装 Node.js，完成后重新双击本安装文件。\n若安装在自定义目录，可设置 EASYGRAFANA_NODE 为 node 可执行文件的绝对路径。\n' >&2
  finish 1
fi
export PATH="$(dirname -- "$runtime"):${PATH:-/usr/bin:/bin}"
"$runtime" "$installer_dir/native/install.cjs" "$@"
finish "$?"
