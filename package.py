"""Package only runtime files and instructions, excluding tests and local demos."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
import subprocess
subprocess.run(["node", str(root / "native/build-bundle.cjs")], check=True)

target = root / "dist" / "EasyGrafana.zip"
target.parent.mkdir(exist_ok=True)
with ZipFile(target, "w", ZIP_DEFLATED) as archive:
    for name in ("manifest.json", "query.js", "inline.js", "history.js", "background.js", "native-relay.js", "model-api.js", "options.html", "options.js", "content.js", "json-viewer.js", "log-copy.js", "codex-analysis.js", "popup.html", "README.md", "README.en.md", "EasyGrafana-需求说明.md", "Install-Codex-Bridge.command", "install-codex-bridge.sh", "native/codex-host.cjs", "native/code-context.cjs", "native/directory-picker.cjs", "native/install.cjs", "native/bridge-launcher.cjs", "native/bridge-update.cjs", "native/bridge-bundle.json", "native/README.md"):
        archive.write(root / name, name)
print(target)
