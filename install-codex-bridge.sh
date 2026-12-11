#!/bin/bash
# Linux entry point; desktop environments may require "Run in Terminal".
installer_dir="$(cd -- "$(dirname -- "$0")" && pwd -P)" || exit 1
exec /bin/bash "$installer_dir/Install-Codex-Bridge.command" "$@"
