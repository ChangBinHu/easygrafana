# One-click bridge installation

**Goal:** Reuse each person's Codex login while removing extension ID copying and routine path configuration.

**Architecture:** Executable launchers in the extension root locate Node.js 18+ and invoke the existing installer. The installer derives the unpacked extension ID from the current directory (or manifest public key), discovers Codex, checks CLI compatibility and login status, then registers the host. No model request, credentials copying, privilege elevation, or automatic dependency download.

1. Add failing tests for directory/key ID derivation, auto-mode plans, CLI capability and login diagnostics, and executable launchers.
2. Implement automatic defaults in `native/install.cjs`; keep explicit ID and Codex overrides for nonstandard installations.
3. Add macOS `.command` and Linux `.sh` launchers, with safe quoting and missing-dependency instructions.
4. Update dialog setup guidance and package both executable launchers. Document same-directory loading, manual login, missing dependencies, and OS execution prompts.
5. Run regression tests, isolated full installation tests, archive mode/content checks and a local dry run. Verify actual installation without changing the user's Codex authentication.
