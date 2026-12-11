# 选中文本 AI 分析

**Goal:** 在选词操作栏增加 AI 分析，只把选中内容带入已有弹窗。

**Architecture:** 复用当前查询目标和分析弹窗；打开弹窗不发送请求。选词栏保存选区快照，在点击时验证页面上下文。单行短文本保留搜索按钮，多行和长文本仅提供 AI 分析；现有 JSON 自动查看行为保持。

**Tech Stack:** Manifest V3、原生 JavaScript、Node test。

1. content.js 提取分析弹窗打开函数，支持明确的选区快照并保留查询、时间和项目识别。
2. 选词栏新增 AI 分析按钮，错误留在浮层，成功收起；不调用搜索、不改变查询。
3. tests/selection-search.test.cjs 覆盖快照、多行、长文本、错误、URL 变化，以及原搜索回归。
4. 运行 node --test tests/*.test.cjs，更新版本、打包并记录验证边界。
