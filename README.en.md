# EasyGrafana 1.23.3

[简体中文](README.md) | **English**

A Chrome / Edge extension for Grafana Explore queries, selected-text actions, and in-page AI analysis with follow-up questions. UI labels are currently in Chinese.

## Mac manual-install quick start

These steps use Chrome. Skip step 3 for log-only API analysis; API code context and local Codex require the bridge.

1. **Download and extract** [EasyGrafana.zip](https://github.com/ChangBinHu/easygrafana/releases/latest/download/EasyGrafana.zip) by double-clicking it in Finder. Move the extracted folder to its permanent location before loading it. Do not move or delete it after installation.
2. **Load the extension**: open `chrome://extensions`, enable **Developer mode**, and click **Load unpacked**. Select the folder that **directly contains `manifest.json`**, not the ZIP or its parent folder. Confirm EasyGrafana appears with the version shown in this document's title.
3. **Install the bridge**: in Finder, open **the same folder loaded by Chrome** and double-click `Install-Codex-Bridge.command`. Wait for a successful installation message, then press Enter to exit. If Node.js or Codex CLI is missing, follow the installer instructions and rerun it. Local Codex analysis also requires `codex login`; an existing login can be reused. Uninstalling only the extension and bridge does not remove Node.js, Codex or its login, so existing dependencies need not be reinstalled.
4. **Refresh Grafana and analyze**: open **AI 分析** from the query bar or the selected-text toolbar. Configure the chosen setup below, review the content, then click **直接分析**. Follow-ups are available below the answer.

| Setup | First-use configuration |
| --- | --- |
| API, logs only | Save the service URL, model and key in the extension popup → 模型 API 设置（SK）; choose 模型 API（SK）, click 刷新配置, and uncheck 结合本机项目代码 |
| API with code | Configure the API and install the bridge; choose 模型 API（SK）, keep 结合本机项目代码 checked, and choose the correct source directory |
| Local Codex | Install the bridge and sign in to your own Codex account; choose 本机 Codex（复用登录）; no API key is needed and only logs are analyzed |

### macOS says the installer cannot be verified or was not opened

The current `Install-Codex-Bridge.command` is not signed or notarized by Apple. macOS may block the downloaded file because it cannot verify whether it contains malware; the installer has not run yet. Only proceed if you have verified that the file came from this project's GitHub Release and has not been modified:

1. Click **Done** in the warning, rather than **Move to Trash**.
2. Open **System Settings → Privacy & Security**, scroll down, and locate the blocked `Install-Codex-Bridge.command` notice.
3. Click **Open Anyway**, verify the filename, personally confirm or authenticate as requested, and click **Open**.
4. Wait for a successful installation message in Terminal, press Enter to exit, and refresh Grafana.

If **Open Anyway** is missing, try opening the script again to trigger the warning, then return to Privacy & Security. If organization policy prevents an exception, contact your administrator. Stop if the warning identifies detected malware or tampering; these steps are not intended for those warnings.

This grants an exception for the individual file. **Do not disable Gatekeeper or system-wide security**, or remove quarantine attributes in bulk. See [Apple: Safely open apps on your Mac](https://support.apple.com/en-us/102445).

### The file opens as text

If the `.command` file opens as text, right-click the extension folder in Finder and choose **Services → New Terminal at Folder** (wording varies by system language), then run:

```bash
bash Install-Codex-Bridge.command
```

The installer detects the extension ID automatically. Refresh Grafana after installation. If the bridge remains unavailable, verify that the installer ran from Chrome's actual loaded folder. Detailed prerequisites, setup differences and troubleshooting follow below.

## 1. Install the extension

1. Get the [published ZIP](https://github.com/ChangBinHu/easygrafana/releases/latest/download/EasyGrafana.zip) or the current package from the maintainer. This guide describes 1.23.3; check the installed version on the extensions page.
2. Extract it into a permanent `EasyGrafana` folder and keep that folder.
3. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge), enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
4. Refresh Grafana Explore. Allow access to the Grafana sites where you use the extension if prompted. Disable any older duplicate copy.

Installing the extension and using query features require neither Node.js nor Codex. Choose one of the AI setups below.

## 2. Choose an analysis setup

| Setup | Account and quota | Local requirements | Input |
| --- | --- | --- | --- |
| API key, logs only | Your API endpoint, model and key; provider quota | No bridge, Node.js or Codex | Selected text or rendered logs |
| API key with code | Your API endpoint, model and key; provider quota | Node.js 18+, bridge; the current installer also requires a compatible Codex CLI | Logs and relevant local source excerpts |
| Local Codex | Your Codex login and quota; no API key | Node.js 18+, compatible Codex CLI, bridge | Logs only; no project source access |

The bridge installer supports Chrome / Edge on **macOS and Linux**, not Windows. Log-only API analysis does not need the bridge.

### A. API key: logs only

1. Open the extension popup → **模型 API 设置（SK）**.
2. Save the service URL, model name and API key; grant access to that service.
3. In Grafana, open **AI 分析**, select **模型 API（SK）**, and click **刷新配置** to verify the destination and model.
4. **Uncheck 结合本机项目代码**. This option defaults to checked each time a dialog opens, so uncheck it for log-only analysis.
5. Review/redact the logs, then click **直接分析**.

The endpoint must support OpenAI-compatible **Chat Completions**, such as `https://api.example.com/v1` or a full `/chat/completions` URL. Responses-only and Anthropic Messages endpoints are unsupported. Use the provider's model name. HTTPS is required except on localhost / 127.0.0.1.

Keys stay in local extension storage, without browser sync, and are not shown in Grafana. Storage is not an encrypted vault. Logs and follow-ups go to the configured provider. Changing the URL requires re-entering the key; credentials can be removed in settings.

### B. API key with local code

1. Configure the API as above.
2. Install the bridge using the instructions below. **The shared installer currently requires a compatible Codex CLI, even for this setup. Code retrieval does not require a Codex login or consume Codex quota.**
3. Select **模型 API（SK）** and keep **结合本机项目代码** checked.
4. Expand **本机项目目录**. Choose a root directory to match a subfolder by the query's app label, or choose the specific project directory directly. Confirm it contains the intended source.
5. Review the logs and API destination, then click **直接分析**. Source evidence and the answer appear in the dialog; follow-ups are available below.

System-picker and recent-list selections save automatically and are restored next time. Roots are shared locally; project choices are stored per app, with a separate fallback for unidentified apps. Manually edited roots save on blur; use **记住此 app 的指定路径** for a manually entered project override. The section's collapsed state is remembered.

Click a directory input to filter up to 12 recent paths. Arrow keys and Enter select; × removes a record and matching current settings, **not the actual folder**. Records are not synced. Linux's system picker requires `/usr/bin/zenity` and a desktop session; manual absolute paths remain available.

The bridge retrieves read-only excerpts by filenames, lines and identifiers. The extension sends excerpts to the API provider; the key is never sent to the bridge. Evidence includes relative paths, line numbers and SHA256. Follow-ups retrieve code again; directory or code-option changes require a fresh analysis.

Retrieval is bounded: 10,000 entries, 600 source files, 8 MiB scanned, 256 KiB per file, and up to 12 excerpts / 48,000 characters. Hidden files, common dependency/build folders, credential/config files, symlinks and hardlinks are excluded; suspected credential lines are redacted, but arbitrary source may still contain sensitive data. This is not a complete call graph or proof of deployed behavior. Missing evidence and limits are reported; bridge failures do not silently fall back to logs only.

### C. Local Codex

1. Install Node.js 18+ and a compatible Codex CLI: `npm install -g @openai/codex`.
2. Run `codex login` and sign in with your own account, or reuse your existing login.
3. Install the bridge below and refresh Grafana.
4. Open **AI 分析**, select **本机 Codex（复用登录）**, review the logs, and click **直接分析**.

Answers appear in Grafana without opening Codex or configuring an API key. Model processing is normally remote and uses your own Codex quota. **This mode analyzes logs only; the project path is not used for direct analysis and source files are not read.** Only the explicit **打开 Codex（备用）** fallback opens the desktop app using its directory settings.

### Install the local bridge once

Only setups B and C need this step. Load the extension first and prepare Node.js 18+ plus a compatible Codex CLI. The installer checks compatibility; if missing or outdated, run `npm install -g @openai/codex` and retry. Dependencies are not downloaded automatically and the installer does not sign in for you.

1. Open **the same extension folder loaded by the browser**.
2. On macOS, double-click **Install-Codex-Bridge.command**. On Linux, run **install-codex-bridge.sh**, using “Run in terminal” if offered.
3. The installer detects the extension ID and dependencies and registers the bridge. Refresh Grafana after it reports success.

Administrator privileges are unnecessary. If the script opens as text, run the corresponding command in that folder:

```sh
# macOS
bash Install-Codex-Bridge.command
# Linux
bash install-codex-bridge.sh
```

A Codex login notice after successful installation does not block API code retrieval. Local Codex analysis does require `codex login`. For explicit extension IDs or custom paths, see [bridge details](native/README.md).

## 3. Analyze and follow up

- Select log text and click the floating **AI 分析** button to include only that selection, with query/time context. Multiline and long selections work; complete JSON selections retain the automatic JSON viewer.
- The query-bar **AI 分析** button prioritizes selected log text, otherwise collecting currently rendered rows. Unloaded or virtualized rows are excluded.
- Opening the dialog sends nothing. Inputs above 100,000 characters show a truncation notice. Review/redact the preview and destination, optionally enter a focus, then click **直接分析**. An edited query may not match displayed logs until executed.
- Use **继续追问 → 继续分析** for additional questions or redacted logs. Follow-ups carry submitted context and completed answers; API code mode retrieves code again. Changes to the original input, focus, model configuration or directory require **重新分析**.
- The provider and saved project settings are remembered. Logs, answers and conversations are not saved in extension settings. Closing stops the task and clears the conversation; copy results to retain them. Failures can be retried manually; there is no automatic provider fallback.

AI analysis does not modify/execute Grafana queries, commands in logs, project scripts or model tools.

## Updating

1. Replace files in the **original extension folder** with the new ZIP contents; keep the folder in place.
2. Click **Reload** on the extension management page, then refresh Grafana.
3. After installing the new bridge bootstrap once, the next Codex, code-retrieval or folder-picker operation checks for bridge updates. Hash validation and startup checks must pass before switching. Failures keep the old version, show a warning and retry at the next connection.

Older bridge installations need one installer run to migrate. Later business-module updates do not need repeated installation. Moving the extension, changing its ID, changing Node/Codex paths or a future bootstrap protocol upgrade still requires the installer. Auto-update currently supports same-folder unpacked installs, not store version-folder migration.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| API not configured | Save the URL/model/key in extension settings, then click 刷新配置 |
| Log-only mode asks for a bridge or directory | Uncheck 结合本机项目代码 |
| Bridge unavailable | Run the installer from the browser-loaded folder; check ID/browser and refresh Grafana |
| Missing or outdated Node/Codex | Follow installer instructions and rerun it |
| Codex login expired | Run codex login and retry |
| No code evidence | Check the project directory and source version; missing evidence is not proof |
| Old UI after updating | Verify the loaded folder, reload the extension and refresh Grafana |

## 1.23.3: AI analysis entry and configuration hints

- The query-bar AI analysis entry now uses a solid purple button, a sparkle icon, bold text, and distinct hover and keyboard-focus states.
- When API configuration is incomplete, a hint next to the analysis button lists the missing URL, model, or key. Invalid configuration, loading, and read failures also have explicit messages without exposing key values.
- After saving complete settings, click Refresh configuration in the dialog to clear the hint and enable analysis.
- All 171 automated tests pass. Live Chrome / Grafana checks confirmed the button appearance, missing-field hint, refresh recovery, and state after test configuration cleanup. No model request was sent during these checks.

## 1.23.2: API endpoint and analysis dialog fixes

- Fix the extra slash in requests when the configured base URL is a bare service origin; retain explicit endpoints and prefixed base paths.
- Show folder-picker progress, errors and cancellation beside the relevant button, with bridge installation instructions on connection failures.
- Keep Close visible at the bottom of the analysis dialog while its content scrolls independently.
- Validation: 169 automated tests passed. Live checks confirmed the corrected endpoint no longer returned the original 404. The provider returned 429 due to insufficient quota; a successful model answer was not verified in this run.

## 1.23.1: In-page AI analysis and local bridge

- Analyze selected text from the selection toolbar, including multiline and long log excerpts.
- Choose log-only API analysis, API analysis with local code, or local Codex; view answers and follow-ups inside Grafana.
- Install the native bridge once and update it from the same extension folder. Older installations need one migration; failed update validation retains the previous release.
- System folder selection, recent paths, automatic saving, per-app project restoration and remembered collapsed state.
- Rewritten Chinese/English installation instructions distinguish dependencies, accounts, quota and platform limits.
- Validation: 167 local tests passed; Chrome/Grafana checks covered selection entry, input scope and restored settings. Successful native upgrades were checked live; failed-update retention was tested in isolation. Linux desktop UI was not tested live.

## Automatic activation

EasyGrafana appears automatically on **supported Grafana Explore log pages** on any domain. You do not need to click the extension icon or configure a domain. It does not steal input focus. Subpaths such as `/grafana/explore` are supported.

It stays hidden on ordinary pages and follows navigation within single-page applications. The query bar integrates with the original editor location and follows the light or dark theme. Press **Alt + Shift + S** to focus it.

When a plain query text box can be uniquely identified, EasyGrafana replaces it in place, synchronizes input to Grafana, and supports the native Run Query action. For complex editors such as Monaco, or when identical expressions make the target ambiguous, it keeps the native editor and adds a bar above the query area. Use that bar's search button to run the query through the URL. If no query editing area is found, the bar stays hidden.

Select the data source and query scope in Grafana before your first search. The extension does not guess an environment or generate an unrestricted query.

## Simple mode

```text
request123 ProcessRequest NOT debug
"request failed" NOT "debug mode"
```

| Input | Meaning |
| --- | --- |
| `request123 NOT debug` | Include request123; exclude debug |
| `request123 NOT (11 22)` | Include request123; exclude both 11 and 22 |
| `NOT （11 22）` | Full-width parentheses also exclude both terms |
| `NOT ("debug mode" timeout)` | Exclude a phrase and a word |
| `"NOT"` | Search for the literal word NOT |

NOT is case-insensitive. Exclusion groups cannot be nested, and parentheses must be balanced. Quote literal parentheses and the word NOT with double quotes.

Space-separated terms use AND semantics. `NOT` excludes terms, and double quotes group a phrase. Press **Enter** to search. Submitting empty input clears the simple keyword filters.

The syntax is selected automatically:

| Data source | Filter for `request123 NOT debug` |
| --- | --- |
| grep-based logs | `grep request123 \| grep -v debug` |
| Loki | `\|= "request123" != "debug"` |

Query scope, organization, time range, data source, other queries, and other panes are preserved. Complex Loki pipelines are retained with an explicit notice. Loki uses literal substring filters; the grep dialect follows the platform's grep semantics.

## OR matching

- `11 OR 22`: Match either term. More than two alternatives and lowercase `or` are supported.
- `request123 (11 OR 22) NOT debug`: Match request123 and either 11 or 22, excluding debug.
- `("request failed" OR timeout)`: Combine phrases and individual words.
- `(11 OR 22) (33 OR 44)`: Both OR groups must match.
- Full-width parentheses, such as `（11 OR 22）`, are supported. Parentheses and OR operators remain visible in the input.

Use parentheses when combining OR with other conditions. `request123 11 OR 22` prompts you to add a group rather than guessing precedence. Nested Boolean expressions and `NOT (11 OR 22)` are not supported. Use `NOT (11 22)` to exclude both terms. Write `"OR"` to search for the literal word.

The grep dialect compiles OR groups to `grep -E`; Loki uses `|~` regex filters. Regex metacharacters in each alternative are escaped for literal matching. Generated OR queries can round-trip between simple and advanced modes. See the [Loki log query documentation](https://grafana.com/docs/loki/latest/query/log_queries/).

## Inline keyword highlighting

Keywords are highlighted directly inside the simple input, without a duplicate row underneath. Included terms are blue and excluded terms are orange. Quoted phrases are highlighted as a single unit; parentheses and OR/NOT operators retain their original text.

Native cursor movement, selection, copy/paste, and undo remain available. Highlighting does not insert characters or change spaces and follows horizontal scrolling. Incomplete syntax keeps the original text and pauses highlighting while validation messages remain available.

## Recent searches

Click **▾** beside the simple input to see saved complete searches, filtered as you type. Most recently used entries come first; ties are sorted by usage count in descending order. Click an entry or use **↑ / ↓** and **Enter** to insert it, then press **Enter** again to search. **Esc** closes the list. Selecting an entry does not run it.

Valid simple queries are recorded when submitted through the extension's search button or a supported native Run Query action. Counts represent submissions, not successful server responses. Unsubmitted drafts, empty input, invalid syntax, and raw advanced queries are not recorded.

History is stored only in the current browser's extension local storage, isolated by site and data source dialect. Up to 100 entries are retained, with a maximum of 2,000 characters each; the dropdown shows up to 12. History survives page refreshes and browser restarts but does not sync between devices. The dropdown can clear history for the current site and dialect.

## Advanced mode

Click **高级模式** (Advanced mode) to edit raw search conditions, such as the grep expression `grep request123 | grep -v debug` or Loki's `|= "error" | json`. Environment selectors stay in Grafana's original controls and are reused when submitting. Clearing the conditions preserves the environment scope. Loki aggregation expressions whose environment prefix cannot be separated are kept intact. **Enter** inserts a newline; **Ctrl + Enter** or **⌘ + Enter** on Mac runs the query. You can also click the execute button.

Switching modes preserves unsubmitted input. An advanced query that cannot be converted without loss remains in advanced mode with an explanation. Complex existing queries open in advanced mode by default.

Expand **查询预览与说明** (Query preview and explanation) to select and copy the complete expression. On pages with multiple queries, select the target to edit; each has its own in-page draft. Unsubmitted drafts do not survive refreshing or closing the page.

## Compatibility and limits

- Standard `/explore` and `/.../explore` routes on any HTTP or HTTPS domain.
- Legacy left/right arrays, left/right objects, and newer panes state (`schemaVersion: 1`).
- Automatic recognition of standard Loki and supported grep-based data sources.
- Dashboard-embedded queries, other data source dialects such as SQL / Elasticsearch / Prometheus, unknown state versions, and nonstandard routes are not supported for simple-mode rewriting. Ambiguous detection does not trigger speculative changes.
- If type metadata is missing and Loki cannot be distinguished from another data source, use the native query editor. Provide a sample through the requirements document to help extend compatibility.
- Compatibility with every Grafana version is not guaranteed. Plain textarea structure has been checked on a real grep-based log page; replacement, synchronization, themes, and button interactions have been verified on a local demo. Actual log results after reloading the extension still require validation on the target site.

Later releases add advanced-mode fallback for other sources with a supported string `expr` field; see 1.7.1 below.

## Privacy and permissions

The extension uses HTTP/HTTPS content scripts and the `storage` permission. It does not request `cookies`, `tabs`, or background network permissions. The background worker handles local search history and counts in `chrome.storage.local`. The extension does not scrape logs, read credentials, or upload content. On unrelated sites, it checks only the URL; page markers and query structures are inspected only after an Explore route matches. Searches update the current Grafana URL and may appear in browser history, just like native Grafana searches.

## Requirements and feedback

See [EasyGrafana-需求说明.md](EasyGrafana-需求说明.md) (Chinese) for requirements R01–R15, acceptance scenarios, and templates for issues and feature requests. For example:

> R08: After editing in advanced mode and switching back to simple mode, I expected …, but observed ….

## Local development and verification

This repository is the development source. Clone it to any local directory.

Load the repository root as an unpacked extension. After saving changes, reload the extension and refresh Grafana. Old desktop copies are not updated automatically. Loading from a different directory may create separate extension local storage; previous search history is not migrated automatically.

Run from the repository root with Node.js and Python 3 installed:

```sh
node --test tests/*.test.cjs
node dev-server.cjs
# Open http://127.0.0.1:4178/explore
python3 package.py
```

The package is written to `dist/EasyGrafana.zip`. The demo switches between grep-based logs / Loki, old / new URL formats, and ordinary pages. It uses the same runtime code without connecting to a real data source.

References: [Grafana Explore URLs](https://grafana.com/docs/grafana/latest/visualizations/explore/get-started-with-explore/) and [Loki LogQL](https://grafana.com/docs/loki/latest/query/log_queries/).

## 1.6.2: Syntax suggestions

Focusing or typing in the simple input, or clicking **▾**, shows saved searches and syntax examples. Examples cover included keywords, double-quoted phrases, single NOT exclusions, `NOT (word1 word2)` groups, and `(word1 OR word2)` alternatives.

Syntax items include Chinese explanations. Clicking one appends a template and selects its example terms for replacement; selecting a saved search replaces the entire input. Neither runs a query. Use arrow keys to select, Enter to insert, and Esc to close. With no candidate selected, Enter still searches. Suggestions appear even without history. They cover existing simple syntax only, do not fetch a dictionary from the log service, and do not restore the old `-debug` syntax.

## 1.7.0: View selected JSON

On a recognized Grafana Explore page, select a complete JSON object or array and release the mouse to open a formatted viewer. Objects and arrays wrapped in JSON strings are supported. Long numeric IDs, original number notation, and field order are preserved. Copy JSON or close the viewer with its button or Esc. Processing is local; selected content is neither uploaded nor saved.

Ordinary text, incomplete JSON, and whole log lines containing prefixes or suffixes do not trigger the viewer; select only the JSON. Selections inside inputs or editors are ignored. Limits are 200,000 characters and 100 nesting levels. Selections inside iframes are not supported. Total match counting was not released because its server-side counting semantics still required verification.

## 1.7.1: Grep-based logs and generic advanced mode

Fixed recognition of grep-based data sources in legacy Explore links containing only `expr`, without a domain allowlist. Supported grep-based sources and Loki support simple mode.

Other data sources with a string `expr` field in a supported Explore URL receive an advanced-mode entry point. Their expressions and other query fields are preserved; grep or LogQL is not applied automatically, and simple mode is unavailable. Unknown syntax with an inseparable environment prefix displays the complete original expression.

A recognizable query editing area is still required. Not all Grafana versions, custom plugins, pages without URL query state, non-`expr` fields, or dashboard editors can be replaced. JSON selection viewing is available on recognized Explore pages.

## 1.7.2: Escaped JSON fragments

Supports escaped JSON objects or arrays without surrounding double quotes, such as `{\"a\":1}`, with up to four decoding layers. Already-valid JSON takes priority. Escaped content inside fields and long-number precision are preserved. Incomplete JSON is not repaired, and log prefixes or suffixes are not removed; the selection must cover a complete object or array.

## 1.8.0: Copy page logs

The **复制页面日志** (Copy page logs) button copies visible log bodies currently rendered in the page DOM, in page order. Duplicate logs and body line breaks are preserved. Charts, query conditions, timestamp columns, labels, row action buttons, and expanded field tables are excluded. A success message reports the number copied. Empty results leave the clipboard untouched. If the Clipboard API fails, a browser copy fallback is attempted; an error is shown if both fail.

This does not copy the entire time range. Unrendered virtual-scroll rows, unloaded results, and hidden collapsed records are excluded. Supported selectors include `logs-row__message` and the `log-row-message` test marker. Unrecognized custom markup produces a no-log-body message instead of copying the entire page. The limit is 10 million characters per operation.

## 1.8.1: Regional grep-based logs simple mode

Added regional grep-based logs names/types to grep-based logs dialect recognition, fixing regional environment links with only `expr` being treated as unknown syntax. Simple mode supports included terms, NOT, and OR; advanced mode shows only search conditions. Original cluster combinations, namespace, timestamp, time range, and data source are preserved.

## 1.9.0: Dialect detection and remembered overrides

Detection no longer relies solely on data source display names. Declared Loki / grep-based logs types take priority. When type metadata is absent, detection examines grep and LogQL filter/parser syntax in the full expression, plus separate `queryText`/`value` fields; known names are a final hint. Explicitly declared other data source types are not automatically reinterpreted as log dialects. Complex queries remain in advanced mode.

The **查询语法** (Query syntax) selector offers automatic detection, grep-based logs, and Loki (LogQL). Manual choices override automatic detection and are stored by site origin, `orgId`, and data source UID/type (name for legacy links). Choices persist after refresh. Selecting automatic detection clears the saved override. Renaming a legacy source without a UID may require selecting the dialect again for ambiguous empty queries.

Switching preserves the current draft and does not execute a query. Other unsubmitted drafts for the same source are marked for rereading to avoid applying the wrong dialect. Storage failures indicate that the choice applies now but was not saved. This feature adds no server requests or permissions and does not imply support for every custom Grafana editor.

## 1.10.0: Remove individual keywords

An × button above each keyword removes that term and updates the draft without searching. Phrases are removed as a unit; duplicate terms are removed by position. Removing NOT conditions leaves no dangling operator. An OR group reduced to one term becomes a regular included term. Removing the final term clears keyword filters while preserving the environment. Buttons are keyboard-focusable and have accessible names identifying their terms. Incomplete or invalid syntax does not generate removal buttons.

## 1.10.1: Show removal buttons on demand

Restored the 34px single-line input; removal buttons no longer occupy a separate row. All × buttons are hidden by default. Clicking a highlighted keyword shows only its button at the upper right and closes the syntax dropdown. Clicking another term changes the target. Clicking empty space or outside, typing, or deleting hides the button. Removal semantics are unchanged from 1.10.0.

## 1.11.0: Add selected text to a search

- Select text in Grafana Explore logs to show **＋ 加入搜索** (Add to search). Clicking it appends to the selected query, preserves existing keywords, environment, and time range, and immediately runs the search.
- Text containing spaces is treated as one keyword. NOT / OR are literal text, not operators. With multiple queries, the current EasyGrafana target is used.
- Simple mode appends directly. Advanced mode appends only when conversion is lossless and remains in advanced mode; otherwise, it explains why and preserves the expression. Invalid drafts and unsupported characters do not overwrite the query.
- Complete JSON still opens the JSON viewer first. Selections in editors are ignored. Only a single line of up to 2,000 characters is supported, with surrounding whitespace trimmed.
- Clicking empty space, pressing Esc, or clearing the selection closes the button. It follows the selection while scrolling and closes when the selection leaves the viewport. Reload the extension and refresh Grafana after updating.

## 1.11.1: Recent-search ordering

Most recently used entries come first; ties use descending frequency. History still retains up to 100 entries and displays up to 12. Existing entries follow the new order without clearing history. Submitting a query updates its timestamp and count; choosing a dropdown entry does not.

## 1.11.2: Selection event compatibility

Listens for mouseup in the capture phase so log components that stop event bubbling do not prevent the Add to search button from appearing. Reload the extension and refresh open Grafana pages after updating.

## 1.11.3: Keep the selection button visible

Real pages sometimes trigger a scroll event immediately after text selection, which previously closed the button. Scrolling now repositions it; it closes only when the selection leaves the viewport.

## 1.11.4: Search immediately after adding a keyword

Clicking **＋ 加入搜索** appends the complete keyword and immediately executes the query, preserving the environment, time range, and other query conditions, and updating usage history. Selecting text alone does not search; invalid queries are not executed.

## 1.12.0: Replace search with selected text

Selecting text shows both **＋ 加入搜索** (Add to search) and **替换搜索** (Replace search):

- **Add to search** keeps existing keywords, appends the selection, and immediately runs the query.
- **Replace search** clears all keyword conditions in the selected query, including exclusions, then searches immediately using the selection as one literal keyword. For example, `oldId NOT debug` becomes `newId`.

Both actions preserve the environment, time range, and other queries, as well as subsequent Loki parsing/filtering stages. Advanced queries must support lossless conversion; otherwise the original draft is kept and an error is shown. Reload the extension and refresh Grafana after updating.

## 1.12.1: Automatic literal matching for special characters

Simple-mode keywords containing regex punctuation use `grep -F` for fixed-string matching, or `grep -F -v` for exclusions. For example, `"messageNum: 100 not in [3, 14]"` matches the original text instead of treating the brackets as a character class. Typing, Add to search, and Replace search share this behavior; numbers still match exactly. OR and Loki retain their existing literal matching behavior.

Existing grep patterns with special characters and no `-F` remain in advanced mode to preserve regex semantics. To search them literally, clear the advanced search conditions, switch to simple mode, and enter the text again. Custom grep data sources must support `-F`.

## 1.13.0: Exclude selected text from search

Select text and click **排除搜索** (Exclude from search) to keep existing keywords, append one literal exclusion, and run the query immediately. For example, selecting `debug message` while searching for `request123` produces `request123 NOT "debug message"`. Exclusions can also be added to an empty search.

Special characters retain literal matching: grep uses `-F -v`, while Loki uses `!=`. Environment, time range, other queries, and subsequent Loki pipeline stages are preserved. Advanced queries that cannot be converted losslessly retain their original draft and display an error. Reload the extension and refresh Grafana after updating.

## 1.14.0: Analyze logs with Codex

- Add a Codex analysis entry point using selected log text or currently rendered rows, with the page query and time range.
- Review, edit, and redact context before opening the desktop app. Add an optional analysis focus above the action buttons. Nothing is sent automatically.
- Configure a local project root and match an exact app label, with locally stored per-app path overrides.
- Prefill long prompts through the launch URL, keep a clipboard backup, and offer a fallback link when launching cannot be confirmed. Only rendered logs are collected; input beyond 100,000 characters is visibly marked as truncated in the preview.
- Local desktop checks confirmed start/end markers for short, medium, and approximately 60,000-character logs, plus the focus and log boundaries passed through the installed extension. Check prefill results on other browsers, operating systems, and desktop versions.
- All 95 automated tests pass, covering query scope preservation, simple/advanced modes, grep/Loki, and Codex context transfer.
