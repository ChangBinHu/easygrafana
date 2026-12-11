# 本机 Codex 桥接程序

EasyGrafana 的“直接分析”通过 Native Messaging 调用本机 Codex CLI，复用已有登录，在 Grafana 弹窗显示最终回答。无需模型 API Key，也不打开 Codex 窗口。模型处理通常仍在远端进行，会使用当前 Codex 账户额度。

## 安装

支持 macOS / Linux 上的 Google Chrome 和 Microsoft Edge。需要 Node.js 18+、已安装并完成 `codex login` 的 Codex CLI。已验证 CLI 0.154.0；CLI 必须支持 `exec --json --ephemeral --ignore-user-config --ignore-rules --strict-config`，较旧版本需要升级。不支持 Windows 安装器。

### 推荐：一键安装

1. 解压扩展包，在浏览器扩展管理页加载这个文件夹。
2. 在同一个文件夹中，macOS 双击 **Install-Codex-Bridge.command**；Linux 运行 **install-codex-bridge.sh**，文件管理器提供选项时选择“在终端运行”。
3. 安装器自动匹配扩展 ID、查找 Node/Codex、检查 CLI 兼容性和登录，并注册到 Chrome 与 Edge。看到安装成功后刷新 Grafana 即可；无需填写模型 API、复制 ID 或重新登录已登录的账号。

已有依赖和登录时以上流程即可完成。安装器不会自动下载依赖，也不会代替本人登录：缺少 Node.js 18+ 时提示安装；缺少/过旧的 Codex CLI 时提示 `npm install -g @openai/codex`；尚未确认登录时先完成桥接安装，再提示本人运行 `codex login`。只使用 Codex 的登录状态检查，不读取或复制凭据内容，不发送模型请求。

macOS 可能根据文件来源要求确认打开脚本，Linux 是否支持双击取决于文件管理器；不保证所有系统都能无提示运行。若脚本被当作文本打开，可在该文件夹的终端执行 `bash Install-Codex-Bridge.command` 或 `bash install-codex-bridge.sh`。不需要管理员权限。

自动 ID 适用于从同目录加载的未打包扩展；存在 `manifest.key` 时按公钥计算。不要从另一份副本运行安装器。移动目录后重新安装。浏览器商店版、特殊加载路径或 ID 不匹配时使用下方的明确 ID 备用方式。

### 命令行备用方式

直接运行 `node native/install.cjs` 也会自动识别，无需参数。自定义 ID 时，在分析弹窗展开“首次使用：一键安装本机桥接 → 命令行安装（备用）”复制带当前 ID 的命令，或将以下示例 ID 替换为扩展管理页中的实际 ID：

   ```sh
   node native/install.cjs --extension-id aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa --browser all
   ```

`--browser chrome` / `--browser edge` 只安装到指定浏览器。`--codex` 可指定 Codex 可执行文件的绝对路径。`--dry-run` 仅打印安装计划，不写文件或检查登录。这些参数也可以传给两个安装脚本。

启动器会检查 PATH、常见安装目录以及常见 nvm、fnm、Volta 目录。自定义 Node 路径可通过 `EASYGRAFANA_NODE` 指定；自定义 CODEX_HOME 会沿用到桥接配置。安装结束后终端窗口保留结果，按回车退出。

仅修改仓库不会更新从其他目录加载的扩展。切换目录可能导致扩展 ID 改变，需用新的 ID 重跑安装命令。Node / Codex 安装位置改变后也需重跑安装器；普通桥接业务模块更新遵循下方自动更新流程。

安装器将宿主程序及本机路径配置复制到用户应用数据目录，将 `com.easygrafana.codex.json` 注册到所选浏览器的 `NativeMessagingHosts` 目录。配置仅包含执行路径和扩展 origin 白名单，不复制凭据。重复安装保留已授权的扩展 ID。生成的机器路径配置不进入源码和扩展 ZIP。

## 运行行为

- 只有点击“直接分析”才发送当前编辑内容和分析重点；不重新抓取被删去或脱敏的日志。
- 首次回答后可在“继续追问”中提问或补充脱敏日志。每轮通过同一桥接发送原始上下文和已完成的问答，历史仅保存在弹窗内存中，不使用持久化 Codex 会话。修改原始内容需重新分析，避免重发旧上下文。
- 当前已渲染日志范围、截断提示及查询未必执行的说明保持不变。不修改或执行 Grafana 查询。
- 模型最终回答按纯文本渲染，日志或回答中的 HTML 不执行。不转发 reasoning 或原始事件。
- 单次输入上限为 600,000 UTF-8 字节，Codex 输出流上限为 600,000 字节，执行上限为 3 分钟。超限明确失败，不静默截断结果。
- 取消、关闭弹窗、页面离开或连接中断会终止本次 Codex 进程。失败不会自动重试或自动跳转桌面应用。
- 扩展不持久化日志和结果；Codex 使用 ephemeral 会话，不保留会话文件。Codex 自身仍可能写运行状态或诊断信息，不承诺操作系统和模型服务零留存。

## 隔离与权限

Codex 分析请求只接受日志分析所需的数据，不接受可执行路径、环境变量、命令参数或项目目录。代码检索和目录选择使用各自的固定协议，代码检索可接收所选项目路径。日志通过 stdin 传入，使用 `spawn` 且 `shell:false`。浏览器与宿主均校验调用来源；无本地 HTTP 监听端口。

直接分析在新的空临时目录运行，使用 read-only 沙箱、never 审批，并关闭 shell、unified exec、浏览器、应用、插件、hooks、多代理及相关工具入口；不加载用户执行配置和项目说明。身份验证仍由 Codex 使用原有 CODEX_HOME 完成。项目目录配置只用于“打开 Codex（备用）”，直接分析不读取项目源码。

未知的执行事件会触发中止。这是额外的兼容性保护，不能替代 CLI 的工具权限控制。CLI 升级后应重新进行安全回归；不要为了兼容旧版删除安全开关或启用 bypass。

## 排错与卸载

- 提示未安装桥接：确认扩展 ID、浏览器种类和加载目录；重新运行安装命令。
- 提示登录失效：在终端运行 `codex login`，然后重试。
- 配置不兼容：升级 Codex CLI，重新安装桥接。桥接不继承用户自定义模型提供商配置，使用 Codex 默认模型和已有 ChatGPT 登录。
- 网络、额度、超时或空回答：检查本机 Codex，缩小日志范围后手动重试。
- 卸载：删除所选浏览器的 `NativeMessagingHosts/com.easygrafana.codex.json`，再删除用户应用数据目录中的 EasyGrafana `native` 子目录。不会删除 Codex 或其登录信息。
# 代码检索更新（1.19.0）

SK 模式勾选“结合本机项目代码”时复用此桥接。首次使用需要安装桥接；早期用户需运行一次新版安装器迁移，此后按下方自动更新流程升级。当前共用安装器要求兼容的 Codex CLI；SK 代码检索不要求 Codex 登录，也不使用 Codex 额度。桥接仅接收项目路径和检索上下文，不接收模型 SK；代码片段由扩展后台发送至配置的模型服务。桥接不执行项目命令或模型工具。本机 Codex 分析行为保持不变。



## 自动更新

首次安装新版启动器后无需随每次扩展升级重装。安装器将允许的 origin 与扩展真实目录绑定；固定启动器仅从绑定目录的 native/bridge-bundle.json 及白名单文件读取更新，不接收网页提供的源路径、代码或命令。版本目录校验和启动自检成功后原子切换指针，旧版目录保留；失败继续使用旧版并在 UI 提示，下次连接重试。摘要用于完整性检查，不是远程签名；安全边界是用户已安装的本机扩展目录。

开发时修改桥接文件后必须递增 manifest 版本并运行 node native/build-bundle.cjs；package.py 会自动刷新清单。相同版本内容不同或降级不会自动覆盖旧版本。当前固定启动器协议为 1；未来更改启动器或更新协议需一次安装器迁移。Chrome 商店自动变更版本目录的安装方式暂未支持。
