# SK analysis with local code

Approved scope: reuse the native bridge for read-only project code retrieval. API calls remain in the worker and use the existing saved API credentials. No commands or model-directed tools execute. Logs, code and historical answers remain untrusted evidence.

1. Add a bounded native source retriever with tests for file/line and identifier matching, excluded directories/files, symlinks and size limits. Return relative paths, line numbers, content hashes and excerpts.
2. Extend the bridge protocol with `code-context`, independent of Codex execution. Include the retriever in bridge installation and ZIP packaging.
3. Extend the API relay: validate configuration, request project code, report evidence, append bounded evidence to the model prompt, support cancellation and old-bridge errors. Never forward the API key to the bridge.
4. Add an opt-in code checkbox and reuse existing project directory configuration. Show code evidence, preserve it in successful follow-up turns, and require fresh analysis after project/mode changes.
5. Run source-retrieval and bridge/worker/dialog tests, full regression and packaging checks. Record separately any live-browser or real-provider validation.

Limits: selective retrieval is not full repository understanding; local files may differ from deployed code. Source allowlisting, sensitive filename exclusion and obvious-secret line redaction reduce disclosure but cannot guarantee that arbitrary source is free of secrets. Explain code transmission near the opt-in control.
