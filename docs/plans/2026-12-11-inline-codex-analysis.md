# Inline Codex log analysis implementation plan

**Goal:** Analyze the editable log preview through the local Codex login and show results inside EasyGrafana.

**Architecture:** The content script connects to the extension service worker, which owns a Native Messaging port. A locally installed Node host starts `codex exec` with stdin input and consumes JSONL events. No HTTP listener or model API key is required. The approved Native Messaging design is used; desktop launch stays an explicit fallback.

**Tech stack:** Manifest V3, browser ports, Node standard library, Codex CLI.

## Implementation checklist

- [x] Add failing tests for framed native transport, input limits, final-response filtering, cancellation and failures.
- [x] Implement the native host and macOS/Linux installer with exact extension origin allowlisting and fixed executable paths.
- [x] Disable command/tool integrations, use an empty temporary working directory, ignore user execution configuration while retaining authentication, and pass untrusted logs via stdin rather than command arguments.
- [x] Add worker relay tests for sender validation, disconnect cleanup, bounded input and terminal events; implement relay.
- [x] Add dialog tests for explicit submission, edited input, results rendered as text, duplicate-click protection, cancellation and missing-host guidance; implement UI.
- [x] Update installation documentation and package host files with the extension. Keep generated machine paths out of tracked files.
- [x] Run `node --test tests/*.test.cjs`, package validation, synthetic native-host integration and real local Codex checks. Subsequent Chrome verification loaded 1.15.0 from the source directory and confirmed the completed answer inside a real Grafana dialog; the user interacted with the dialog during verification.

## Behavior and boundaries

Direct analysis sends only the edited preview and optional focus. Project paths are not used by this mode. No automatic submission on opening the dialog. Results and logs are not stored in extension settings. Only final assistant messages are displayed; reasoning events are discarded. Failures do not launch the desktop or silently retry. Closing, navigating away or cancelling terminates the child process. Input/output sizes and execution time are bounded.

The host is installed once per machine for a specific extension ID. Missing host, incompatible CLI, expired login, network/quota failure and empty output produce actionable messages. Model processing is remote under the existing Codex account, not offline inference.
