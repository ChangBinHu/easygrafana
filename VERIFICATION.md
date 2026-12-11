# EasyGrafana 1.2.0 验证记录

- Node 自动测试 30 项通过（查询语法、URL 保留、模式切换、原输入框唯一映射、复杂编辑器排除、grep 日志数据源 标签分离）。
- 使用 Chrome DevTools Elements 在实际 grep 日志数据源 页面确认：query-row / Query editor row 内为普通 textarea，body.theme-dark。
- 本地同构查询区域使用实际运行时代码验证：原位替换；简易包含/排除同步；原生 Run Query 收到编译语句；插件搜索按钮调用原生按钮；高级切换保留语句；不完整引号禁用搜索并拦截 Run Query。
- 本地验证主题、普通页面退出和 SPA 重新定位。
- 尚未在真实站点重载扩展后执行日志查询；原生 React 状态接受合成事件及服务端结果需要现场验收。
- Monaco 等富编辑器保留原生框，嵌入辅助栏通过 URL 查询；不声明所有 Grafana 版本完成替换适配。


## 1.3.0 增量验证

- 38 项自动测试通过：新增 NOT 单项/分组/中文括号/短语/错误语法/字面 NOT 往返，历史排序/上限/损坏记录处理/隔离，后台多标签并发计数和清空范围测试。
- 本地 UI：提交 request123 NOT （11 22），原生查询收到 grep request123 | grep -v 11 | grep -v 22。
- 插件按钮与原生按钮各提交一次，刷新后下拉显示使用 2 次。选中填入且收起，不触发搜索；方向键/Enter 可选取。
- 本地演示使用独立的 demo-only 存储适配器；真实扩展使用 chrome.storage.local，后台逻辑经过自动测试，尚未在已安装 Chrome 扩展中重载验收。

## 1.3.1

39 项测试通过。简易模式拒绝减号排除；两种数据源反向转换均生成 NOT；保留高级原文和 NOT 批量排除。界面提示和文档已同步，旧语法历史不再展示为候选。

## 1.4.0

40 项自动测试通过。新增词拆分、短语、连续空格、排除分组及不完整输入的解析测试。本地 UI 验证 11 22 "11 22" NOT (33 "44 55") 展示 5 个独立标签（两个短语），原生 Run Query 收到一致的 grep 语句。已目视检查标签边框、包含/排除颜色及短语标记。

## 1.4.1

仅调整检索词展示。已在本地 UI 目视确认 11、22、11 22 三个色块有独立底色和间隙，短语整体包裹，排除词为橙色带 NOT。查询内容保持一致。

## 1.5.0

44 项自动测试通过，包含 OR 分组、括号/短语/中文括号、混合条件歧义、往返转换，以及实际调用本机 grep -E 验证正则符号按字面匹配。本地 UI 确认 OR 色块分组，Run Query 收到 grep request123 | grep -E "(11|22 33)" | grep -v debug。真实 grep 日志数据源 服务器 OR 查询结果尚未现场验收。

## 1.6.0

45 项测试通过；新增高亮分段逐字符保真、短语/NOT/OR 语义、无效输入回退测试。本地目视确认色块仅在输入框内，实际查询内容一致。长输入的原生 scrollLeft=732 时高亮同步 translateX(-732px)，末尾短语底色对齐。

## 1.6.1

46 项测试通过，新增高级检索字段移除环境前缀、提交保留环境、清空条件、模式往返及禁止在检索字段改环境。实际本地 UI 显示 grep request123 | grep ProcessRequest，编辑后原生按钮收到 grep request123 | grep -v debug。

## 1.6.2
- node --test tests/*.test.cjs：47 项通过。
- 本地浏览器验证聚焦展开五种语法提示；选择批量 NOT 模板后输入 debug timeout，原查询保留且示例词正确替换。
- 未向真实 Grafana 服务执行查询。

## 1.7.0
- 51 项 node:test 通过；包括 JSON 字符串、对象数组、非法输入、长 ID 保真和深度/长度限制。
- 本地页面选中 JSON 后弹窗成功，显示完整长数字和缩进；Esc 关闭验证通过。

## 1.7.1
- 修复前 grep 日志数据源 expr-only 复现测试失败（0 个可编辑查询），修复后通过。
- 共 53 项测试通过；覆盖未知源高级模式、已知源简易模式、多查询互不覆盖。
- 本地浏览器 grep 日志数据源 场景确认自动嵌入；未在实际 Docker 日志服务运行查询。

## 1.7.2
- 新增不含外层引号的转义 JSON 回归测试：修复前失败，修复后通过。
- 全部 55 项测试通过，覆盖多层转义、路径和换行、长数字、不完整输入拒绝。
- 本轮浏览器连接超时，未完成真实选中弹窗复测；已增加本地演示样例。

## 1.8.0
- 58 项测试通过，新增复制顺序/重复日志/换行、空结果保护、复制失败后清理测试。
- 语法检查通过。日志选择器参考 Grafana v7.5.0 官方 getLogRowStyles.ts / LogRowMessage.tsx 源码。
- 真实 Grafana 页面 DOM 与剪贴板交互未实测。

## 1.8.1
- 根据用户 多区域日志数据源 链接建立回归测试；修复前 mode 为 advanced，修复后 simple。
- 59 项测试通过，包含 NOT/OR 双模式往返、环境与 timestamp 保留。
- 未在真实美国环境执行日志查询。

## 1.9.0
- 共 62 项 node:test 通过；新覆盖重命名数据源语法推断、类型优先、手动选择与清除、站点/组织/数据源隔离、复杂 grep 保留高级模式。
- query.js / content.js 语法检查通过。
- 本轮浏览器验证连接超时，未完成选择器及持久存储端到端交互复测。

## 1.10.0
- 63 项测试通过，删除回归覆盖短语、重复词、NOT 批量排除、OR 分支缩减、末项删除、非法语法和越界位置。
- content.js 语法检查通过；页面按钮布局尚未浏览器复测。

## 1.10.1
- 本地浏览器验证默认无删除按钮、点击第一个词只显示对应 ×、按钮处于色块右上角且输入保持单行、点击删除保留第二词并隐藏按钮。
- content.js 语法检查通过。


## 2026-10-24 · 1.11.0
- Node tests: 65/65 passed. Added literal selection/quoted phrase/reserved words/OR grouping/invalid selection tests.
- content.js syntax check passed.
- Local IAB: selected message in log row, button appeared, clicking appended message to request123 ProcessRequest, status confirmed pending search and URL remained unchanged.
- Real intranet Grafana not executed; installed Chrome extension requires reload and page refresh.


## 2026-10-24 · 1.11.1
- Added regression cases proving recent low-frequency items outrank old popular items, frequency breaks equal-time ties, and retention favors recency. Both new cases failed before fix and passed after fix.
- Full Node suite: 67/67 passed.


## 2026-10-24 · 1.11.2
- Reproduced missing toolbar with a stopped-bubbling mouseup in an isolated event harness; failed before capture-listener fix and passed after. Full suite 68/68 passed.
- Real Chrome tab inspection timed out. Actual installed version and this specific production-page cause remain unverified.


## 2026-10-24 · 1.11.3 real Chrome verification
- Chrome extension UI confirmed prior version 1.11.2 and desktop EasyGrafana path.
- Live page diagnosis: selected middleware had valid range; toolbar reached shown then hidden:scroll.
- Replaced scroll dismissal with position update; 69 tests passed, including layout-scroll regression.
- Reloaded extension and real Grafana tab; native double-click middleware produced persistent button. Clicking it appended middleware to the existing three search terms and displayed pending-search confirmation. Did not submit query.
- Screenshot: /tmp/easygrafana-selection-fixed.png


## 2026-10-24 · 1.11.4
- Added selected-text submission regression: successful addition calls run once; invalid and busy drafts do not submit or alter input.
- Full suite 70/70 passed. Desktop folders and ZIPs synchronized. Browser runtime requires extension reload and page refresh.
# 1.15.0 本机 Codex 直接分析验证

- 自动化：`node --test tests/*.test.cjs`，118 项通过。包含简易/高级模式、grep/Loki、原选择器与时间范围保留，以及新增的 Native Messaging 分帧、中文及转义边界、来源限制、取消、超时、异常退出、纯文本结果、网页脚本伪造点击拦截。
- 本机集成：已使用 Codex CLI 0.154.0 和已有 ChatGPT 登录分析虚构日志，并通过安装后的原生启动器完成消息分帧、结果返回和正常退出验证。未使用真实业务日志。
- 打包：`python3 package.py` 成功，ZIP 内容与源码一致，包含桥接源码和安装说明，不包含本机生成配置或测试文件。
- 真实 Grafana 页面（2026-12-11）：已在 Chrome 停用旧目录版本，加载当前源码目录的 1.15.0，并刷新现有 Explore 页面。已确认新版入口及页面内“分析完成”状态、完整中文分析结果和可用的“复制结果”按钮。验证中用户操作了分析弹窗；最终结果通过页面可见状态确认，未将业务日志或凭据写入本验证文档。

## 1.16.0 连续追问验证

- 自动化：123 项测试全部通过。新增覆盖多轮上下文、原始脱敏内容保留、失败/取消不进入历史、旧请求迟到响应、修改上下文后必须重新分析、重复点击及伪造点击、输入超限提示。
- 真实 Grafana 页面：Chrome 已重新加载 1.16.0。在独立页面副本中以虚构日志完成首轮分析及一次追问。追问未重复提供原业务码或样例标记，返回结果仍准确引用原上下文；首轮结果与追问回答同时保留在弹窗中。
- 验证时原页面及其已有结果保留；新副本中发送的首轮数据明确标注为虚构样例。用户随后继续操作了追问框，未覆盖其后续输入。
- 本机桥接协议和权限未改变，无需重装桥接程序。源码读取、数据库查询及自动补采日志不在此次功能范围内。

## 1.17.0 一键安装验证

- 自动化：130 项测试通过，新增覆盖目录/公钥 ID 推导、无参数安装计划、CLI 能力及登录诊断、带空格和引号的解压路径、未登录提示、缺少运行时及旧 CLI 不产生半成品注册。
- 本机 macOS：实际执行无参数 `Install-Codex-Bridge.command` 成功，自动匹配当前目录扩展 ID，识别已有 Codex 登录并注册 Chrome / Edge。未发送模型请求，未改动登录凭据。
- 打包：两个启动器均包含在 ZIP 中且保留可执行位；包内文件与源码一致，不包含机器生成配置。Bash 语法检查通过。
- Linux 安装脚本未在真实 Linux 桌面测试；macOS 文件管理器双击及下载来源安全提示未实测。Chrome 重新加载时控制服务报告无可用窗口，因此本次未确认浏览器已加载 1.17.0。

## 1.18.0 模型 API / SK 验证

- 自动化：139 项测试通过。覆盖 HTTPS / 本机 HTTP 地址校验、认证头与禁止重定向、SSE 分片中文解码、忽略推理字段、JSON 响应、错误提示、响应上限、取消、密钥与页面隔离、配置变更阻止旧对话继续提交。简易/高级、grep/Loki、原查询范围保留及本机 Codex 回归通过。
- 本机 HTTP 集成：临时 loopback 模拟服务收到预期 Chat Completions 路径、模型名和认证头，流式回答完整返回；仅使用虚构日志及虚构密钥，完成后关闭服务。
- JavaScript 语法检查和 `git diff --check` 通过；安装包包含模型 API 客户端和独立设置页。
- Chrome 页面验证：已重新加载当前项目目录中的 1.18.0，旧目录版本保持禁用。真实 Grafana 页面刷新后显示“分析日志”入口。
- 使用本机模拟 API、虚构密钥及完全替换后的虚构日志，实际验证了设置保存、服务访问授权、刷新配置、首轮分析和连续追问，回答均显示在 Grafana 弹窗且没有跳转到 Codex。模拟接口确认第二次请求包含第一轮回答。未发送原页面业务日志。
- 验证后已删除临时模型配置和虚构密钥；刷新配置后显示未配置提示，重新分析和继续分析均禁用，已完成结果仍保留。
- 未使用真实 SK 调用外部模型。实际使用需在扩展设置页填写自己的服务配置；本机模拟结果不代表真实模型服务的可用性或分析质量。

## 1.18.1 记住分析方式

- 自动化：141 项测试通过。新增覆盖本机保存 API / Codex 选择、重新打开时恢复、API 未配置时禁止发送、不自动提交、读取偏好期间阻止发送以及晚到的读取不覆盖手动选择。
- 本次首次全量回归出现一次原生进程测试超时，重新执行全部测试通过；未改动原生进程代码。
- 安装包已更新，`git diff --check` 通过。本次新增偏好功能尚未在真实浏览器中验证；需重新加载扩展并刷新 Grafana 后生效。

## 1.19.0 SK 模式结合本机代码

- 自动化：148 项测试通过，覆盖相对路径/行号/哈希证据、源码匹配、敏感文件排除、符号链接与硬链接排除、疑似凭据行遮蔽、读取上限、取消、桥接协议、SK 不进入桥接、失败不降级、项目变化阻止旧对话追问、历史代码证据保留。原查询模式和范围保留回归通过。
- 已更新本机桥接，并在 Chrome 当前项目目录重新加载 1.19.0。在独立真实 Grafana 标签页中使用完全替换的虚构日志、临时虚构项目、模拟模型 API 验证首轮及追问；弹窗显示源码片段、相对路径、行号、SHA256 和两轮结果。模拟服务确认收到真实检索出的测试代码及历史回答。
- 原页面已有的用户分析任务保留；测试没有提交原页面业务日志到模拟 API。临时 API 配置及虚构密钥已删除，模拟服务已停止，默认分析方式恢复为验证前的本机 Codex。
- 验证仅证明浏览器—桥接—代码检索—API—结果/追问链路，不代表真实模型服务可用性或推理质量。未向外部模型发送项目代码，未验证 Linux 桌面。

## 1.19.1 AI 分析弹窗布局

- 入口和弹窗标题统一为“AI 分析”。SK 模式隐藏 Codex 备用入口；启用代码分析时仅展示对应的本机项目目录。关闭按钮移至结果和追问区域之后的底部。
- 全量 148 项回归通过，移动关闭按钮后重新运行弹窗相关 32 项测试通过；打包及 diff 检查通过。Chrome 已重新加载当前目录的 1.19.1，并在真实 Grafana 页面核对：入口和弹窗标题均为“AI 分析”；SK 模式隐藏 Codex 备用按钮及配置；截图确认“关闭”独占弹窗底部右侧一行。本次仅检查界面，未提交模型请求。

## 1.20.0 本机目录选择

- 152 项测试通过：固定系统选择命令、不拼接页面输入、Linux 取消、不支持平台提示、桥接转发与断开释放、仅可信点击启动、两个输入框自动回填、取消保留路径、现有保存操作及重新打开后恢复。打包和 diff 检查通过。
- 已更新本机桥接并重新加载 Chrome 1.20.0；在独立 Grafana 页面确认两个按钮可用，根目录选择成功返回并填入输入框。未替用户保存目录，未发送日志或调用模型。
- 本次项目目录选择请求已启动，但系统窗口未由自动化工具完成选择，因此该入口的成功回填与保存以自动化测试为证；未宣称两处均完成真实系统窗口验证。Linux 桌面未实测。

## 2026-12-11 系统目录选择闭环

- macOS 目录窗口改由 Finder 前置显示；更新本机已安装的目录选择模块。
- 真实 Grafana：分别通过系统窗口选取根目录和不同的项目目录，返回后自动填入；不点击保存，关闭再打开后恢复系统选中的目录。
- 验证结束恢复原项目映射，清理验证新增记录，并恢复项目目录区域的折叠状态；未发送模型分析请求。
- 自动化回归与真实页面验证分别完成；Linux 系统窗口未做现场验证。

## 1.22.1 本机桥接自动更新

- 全量 164 项回归通过：包含独立进程启动器的首次安装、自动升级、校验失败、启动自检失败、保留可调用的旧版本、后续重试、拒绝降级、来源消失、符号链接和并发锁检查。原查询简易/高级模式、grep/Loki 与范围保留回归通过。
- 真实 Chrome/Grafana：先安装 1.22.0 启动器，再将同目录扩展更新并重新加载为 1.22.1，未再次运行安装器。点击“选择目录”时页面显示“本机桥接已自动更新至 1.22.1”，系统窗口选取后正常回填并自动保存，关闭重开仍恢复原目录。验证后恢复目录区域折叠状态。
- 失败保留旧版及重试场景在临时安装目录中通过真实子进程验证；没有破坏现场桥接来制造故障。本轮未调用模型或发送日志、项目代码。Linux 桌面未现场验证。
- 打包和差异空白检查通过。自动更新范围是安装时绑定的同一扩展目录中的桥接业务模块；旧安装需迁移一次。扩展换目录或 ID、启动器协议或运行环境变更仍需重新安装；未实现商店版本目录迁移。

## 1.23.0 选区 AI 分析

- 选词操作栏增加 AI 分析，将点击前保存的选区内容带入现有弹窗，附带当前查询目标及时间上下文，不触发搜索或模型请求。沿用分析方式、项目配置、结果与追问流程。
- 多行及长文本只显示 AI 分析，单行短文本保留三个搜索按钮；完整 JSON 沿用自动格式化查看行为。
- 全量 167 项测试通过，覆盖选区快照、错误提示、页面上下文变化、只传选区内容，以及简易/高级模式、grep/Loki、查询范围保留回归。打包与 diff 检查通过。
- 本轮未重新加载 Chrome，也未做真实 Grafana 页面验证；未发送日志或代码到模型服务。

### 1.23.0 Chrome/Grafana 现场验证

- Chrome 扩展详情确认从当前开发目录加载，重新加载后版本由 1.22.1 变为 1.23.0。
- 刷新真实 Grafana 页面，拖选日志中的短片段后，浮层显示加入搜索、替换搜索、排除搜索和 AI 分析。
- 点击浮层 AI 分析，弹窗来源为选中日志，日志正文仅包含被选择的片段，没有带入其他日志；保留查询与时间说明。
- 已保存的 SK 模式、结合代码选项、项目根目录及按 app 匹配的目录均恢复。模型 API 仍显示未配置，未输入凭据或发送模型请求。展开核对目录后恢复原折叠状态。

## 1.23.1 发布准备

- GitHub Linux CI 发现目录选择测试固定使用 macOS 的临时目录真实路径；改为依据运行平台解析真实路径，保留原有路径规范化断言。运行逻辑未改变。
- 发布版本递增到 1.23.1，保留失败的 1.23.0 标签；重新打包后继续验证远端发布与下载内容。

## 1.23.2 发布验证

- 服务域名根路径不再生成双斜杠；覆盖无尾斜杠、单尾斜杠及多个尾斜杠。桥接错误在两个目录按钮附近显示安装步骤，覆盖失败、断开、重试及取消。关闭操作置于独立固定底栏。
- 真实 Chrome 已核对修复后的请求目标；虚构日志测试关闭了代码检索，原先 404 消失，服务返回 429，用户确认额度不足。未发送业务日志或源码，未验证成功模型回答。关闭底栏布局尚未做真实页面滚动验证。

## 1.23.3：AI 分析入口与配置提示

- 171 项 Node 自动测试通过，覆盖 API 缺项汇总、无密钥泄露、格式错误、配置刷新恢复、读取失败和切换分析方式。原查询模式与范围保留回归保持通过。
- 真实 Chrome / Grafana：重载扩展并刷新后，查询栏显示紫色星芒 AI 分析按钮；缺少配置时按钮旁列出 API 地址、模型名和 SK。
- 使用虚构测试配置保存后，点击刷新配置，提示消失且按钮可用；删除测试配置并刷新后，缺项提示和禁用状态恢复。没有发送模型请求。
- 本次真实页面验证为深色主题；浅色主题未进行单独人工验收。本次未重新提交真实日志查询。
