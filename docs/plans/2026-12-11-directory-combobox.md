# Directory input history implementation plan

**Goal:** 点击目录输入框即可选择最近目录，取消独立下拉框。
**Architecture:** 两个输入框使用可编辑 combobox 和就地 listbox；复用现有历史记录、自动保存和 app 目录隔离逻辑。点击或聚焦展示全部历史，输入时过滤，方向键及回车选择，Esc 或失焦关闭。没有历史时提示可输入或使用系统选择目录。
**Tech Stack:** 原生 JavaScript、Shadow DOM、Chrome storage、Node test。

1. 修改 codex-analysis.js 的目录控件和历史渲染，保留系统选择按钮。
2. 更新 tests/codex-analysis.test.cjs，验证输入框展开、键盘选择、自动保存和重开恢复。
3. 运行 node --test tests/*.test.cjs，检查打包结果。真实 Grafana 验证单独说明。

后续调整：移除保存根目录按钮；系统选择和历史选择沿用自动保存，手动修改根目录在 change 时校验并保存，无效路径显示错误且保留已存配置。

列表删除：移除清除根目录按钮，两个列表逐行提供 ×；删除历史记录并清空匹配的当前根目录或当前 app 覆盖，不修改其他 app 配置，不操作文件系统。删除通过原保存队列串行化；测试重新打开后不恢复已删记录。
