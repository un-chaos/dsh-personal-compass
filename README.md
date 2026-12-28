<div align="center">
  <img src="icon.svg" width="72" height="72" alt="Personal Compass icon">

  # Personal Compass

  **A local-first personal brief for DeepSeek Harness — one inspectable page that every session can carry.**

  English · [简体中文](#简体中文)
</div>

> Status: `0.1.0`, verified against **DSH 0.4.0-rc.1** on Windows. See [Verification status](#verification-status) for exactly what was and was not exercised.

## English overview

Most personal-agent plugins add more background loops, memory databases, and connectors. Personal Compass deliberately adds less: one user-owned brief containing your preferred name, context, current focus, working style, boundaries, and a few short notes.

- A **Personal brief** entry in DSH's own left sidebar (the plugin itself is named Personal Compass), built on the public `sidebar.panellist` and `main` slots.
- An optional system-prompt section (`personal-compass:brief`) that carries the brief as **background**, not as a higher-priority instruction, and adds **no model calls**.
- One local agent tool, `personal_compass`, which reads or updates the same state only when you explicitly ask.
- No hidden agents, no background polling, and no third-party network requests. The brief lives at `$DSH_HOME/data/personal-compass/brief.json`.

This is a personal-context layer, not a full personal assistant. It intentionally leaves chat, reminders, autonomous tasks, semantic memory, and IM channels to DSH and to other plugins. The reasoning behind that choice, and a survey of the 2026 personal-agent landscape, are in the [research report](docs/research.md).

## 简体中文

### 它是什么

**Personal Compass（个人指南针）** 是一个带左侧栏入口的 DSH 插件。它把最重要的几件事收进一页可查看、可修改的个人简报：

- 怎么称呼你
- 你的背景
- 你现在的重点
- 怎样帮助最合适
- 边界与禁忌
- 少量长期笔记

启用后，简报会作为背景加入此配置下会话的系统提示词；你也可以在面板里随时暂停。`personal_compass` 工具让 Agent 仅在你明确要求时读取或更新同一份简报。

### 为什么不是又一个全能助手

调研显示，DSH 社区已经有多款“侧栏个人助手 + 长期记忆 + 提醒/心跳 + 子 Agent + IM”的全能方案，海外和国内大厂也在把常驻云代理产品化。因此 Compass 不做重复的后台循环、聊天入口或记忆库，而是解决一个更窄的问题：**让跨会话的个人上下文保持短、透明、可审计、成本可预测。**

- 不新增模型调用，不在后台运行代理。
- 不采集更多信息，只保存你在面板中写下的内容。
- 不替 DSH 决定如何调度、记忆或执行任务。
- 需要更完整能力时，可以同时使用专门的个人助手或记忆插件。

完整调研见 [docs/research.md](docs/research.md)。

### 主要特性

- **原生左侧栏入口**：通过 DSH 官方 `sidebar.panellist` 注册图标与标签，通过 `main` 注册主面板；不替换侧栏，也不修改 DOM。
- **实时提示词预览**：右侧显示会话将看到的原文，编辑时同步更新；保存后从下一个模型步骤生效。
- **双语界面**：界面文案通过 DSH Client locale 服务注册，提供简体中文与英文。
- **可暂停**：关闭「在所有会话中生效」后，数据仍保留，但不再注入提示词。
- **可读的保存状态**：保存中、未保存、已保存、保存失败与“在别处已更新”的冲突都有明确反馈；冲突时可保留草稿覆盖，也可确认后重载最新版本。
- **不轻易丢稿**：未保存的草稿与尚未点「添加」的笔记暂存在当前标签页的 `sessionStorage`，切到别的面板再回来会恢复。如果期间已保存版本在别处变化，草稿会以冲突状态恢复，由你选择“保留草稿并保存”或确认后重新载入。关闭或刷新有未保存修改的标签页时浏览器会提示。放弃草稿、确认重载或保存成功后清除。
- **同一份数据，两个入口**：面板保存与 Agent 工具读写共享 Host 端状态和校验逻辑。
- **安全落盘**：仅本机 DSH 数据目录；API 要求 owner 身份；字段长度与数量受限；同进程写入串行化；使用临时文件 + rename 原子提交；UI 保存带乐观并发校验。
- **零第三方运行时依赖**：Host 端只用 Node.js 内置模块，Client 端只使用浏览器模块表中的 React；不需要构建步骤。

### 安装

前提：DSH **0.4.0-rc.1**（`engines.dsh` 声明为 `^0.4.0-rc.1`）。Web 与 Desktop 均使用同一套客户端插槽；本项目在 Windows Desktop 上验证。

**本地目录安装**

1. 打开 DSH 的 **插件 / Plugins** 页面。
2. 选择 **添加插件 / Add plugin**，来源类型选择本地目录。
3. 选择本仓库根目录（包含 `package.json` 与 `cordis.patch.yml` 的目录）。
4. 确认出现 **个人指南针 / Personal Compass** 并且开关已启用。
5. 开启一个**新会话**或刷新页面，然后点击左侧栏的 **个人简报 / Personal brief**。

也可以先用 `npm pack` 生成 `.tgz`，再按 DSH 支持的方式作为本地 bundle 安装。仓库不发布 npm 包。

升级时直接替换本仓库内容，然后在插件页切一次启用状态（或重启 DSH）以触发重新组合。

### 使用

1. 点击左侧栏 **个人简报 / Personal brief**（插件管理器中显示为 **个人指南针 / Personal Compass**）。
2. 填写任意字段；全部可选。右侧会实时显示实际会进入系统提示词的文本。
3. 在「随手记下」里添加或删除短笔记。还没点「添加」的笔记也会在点击保存时一并提交，并已进入右侧预览。
4. 点击 **保存简报**。保存成功后，后续模型步骤会收到新版本；旧会话不需要重新创建，也不需要手动复制粘贴。
5. 如果暂时不想让任何会话看到这份简报，关闭「在所有会话中生效」并保存。
6. 想让 Agent 帮忙更新时，直接说：「记住我更喜欢先看结论，再看细节。」或「把我现在的重点改成……」。Agent 会在得到你的明确请求后调用 `personal_compass`。

**注意**：这个工具只修改本地简报，不会授予任何系统权限，也不会执行你当前会话之外的操作。要避免把密码、密钥、证件号、金融或健康等敏感信息写进简报——任何进入系统提示词的内容都会发送给你在 DSH 中使用的模型提供商。

### 数据与权限

数据文件：`$DSH_HOME/data/personal-compass/brief.json`。未设置 `DSH_HOME` 时使用 `~/.dsh`。

文件格式（版本 1）：

```json
{
  "version": 1,
  "brief": { "name": "", "context": "", "focus": "", "style": "", "boundaries": "" },
  "notes": [{ "id": "…", "text": "…", "createdAt": "…" }],
  "inject": true,
  "updatedAt": "…"
}
```

限制：称呼 40 字、背景 160 字、当前重点 320 字、协作方式 500 字、边界 500 字；最多 20 条笔记，每条最多 200 字。长度按 JavaScript 字符串长度计，不按字节。

- UI 接口：`GET/PUT /api/personal-compass/state`，只接受已认证的 **owner** principal；`PUT` 要求 `content-type: application/json` 并校验 `expectedUpdatedAt`。
- 写工具：`personal_compass`，参数 `action=read|update`，更新时可设置部分字段、追加笔记或按 id 删除笔记。未知 id、超长字段、空笔记等会返回明确错误而不写入。
- 存储保护：只有文件不存在才按初始空态启动。读到无法读取、无法解析或结构不兼容的文件时，已保存文件保持原样；插件进入明确的存储错误状态，面板显示具体原因并拒绝所有写入，修复或移走该文件后重试/重启即可，不会用空简报覆盖原数据。
- 系统提示词：段名 `personal-compass:brief`，顺序 150，字面量渲染，变化时带替换说明，插件卸载时带退休说明。它只作背景；不会覆盖当前用户消息或更高优先级指令。
- 删除数据：关闭或卸载插件不会删除简报。若要清空，可在面板中清空字段和笔记后保存；彻底删除请先停用插件并删除上述数据文件。测试时请先备份。
- 未保存草稿：编辑中的草稿（含未提交的笔记输入）保存在当前标签页的 `sessionStorage`，仅用于在面板切换或刷新后恢复。保存、明确放弃、确认重载或保存成功后会被清除；它不会被 Host 端工具读取，直到你保存。

### 与 DSH 的关系

- **不修改 DSH 源码或 profile 的手写配置**；安装由 DSH 的插件管理器完成，插件包以链接/包方式登记到当前 profile。
- Host 端通过 Cordis 的 `ctx.systemPrompt.section`、`ctx.tools.register`、`ctx.webServer.register` 注册能力，并在 `ctx.effect` 中持有生命周期。
- Client 端通过 `ctx.slots.inject` / `ctx.slots.register` 注册图标与页面；面板文案通过 `ctx.locale` 注册和绑定；组件本地样式随 React 卸载移除；不读取其他插件的 DOM/CSS。
- 代码不依赖 `@deepseek-ai/dsh-*` 的运行时模块；验证基于当前安装的 0.4.0-rc.1 契约。DSH 仍处预览期，升级后请先跑测试并在插件页确认状态。

### 验证状态

**已通过**

- `node --test`：13 个测试通过，覆盖初始状态、UI 保存、提示词生成/暂停、冲突检测、写入串行化、笔记身份保留、工具读写与错误分支、损坏文件保持原样并拒绝写入、数据路径、owner-only HTTP 路由、错误码，以及 prompt/tool/route 的注册与释放。
- 在当前 DSH **0.4.0-rc.1** 上通过插件管理器安装；`include:personal-compass` 进入 profile 并报告 `application: applied`。
- 实时 Client 插槽检查：`sidebar.panellist` 出现 `compass`（order 5），`main` 出现 key `compass`；注册文案为「个人简报 / Personal brief」，locale 资源中的插件标题为「个人指南针 / Personal Compass」。
- 实时工具集成：`personal_compass` 出现在当前会话的模型工具列表；一次真实 `read → update(focus + add note) → read → update(clear + remove note)` 闭环成功，随后清理为测试前内容。
- 未授权访问探测：无认证请求 `GET /api/personal-compass/state` 返回 401。

**未完成的可视化验证**

- 自动化桌面工具的屏幕访问授权请求超时，因此未能取得真实面板截图、点击流或浏览器 console 证据；因此**页面的实际渲染外观、键盘操作与窄屏布局尚未经目视确认**。这不是“已验证可用 UI”的声明。
- 非空简报在真实新会话中的模型侧提示词注入未单独做模型可见性实验；系统提示词段与工具注册由 DSH 契约支持，提示词文本生成与注册参数由单元测试/源码检查覆盖。可打开面板填写一句测试文本、新建会话并询问“你现在知道关于我的什么？”来人工确认。

如果你愿意协助完成视觉验收，最省事的方式是在 DSH 桌面打开「个人简报」并截一张图；任何 React 渲染或控制台错误也可以一并反馈。

### 开发

需要 Node.js 22+（本仓库在 Node 24 上测试）。

```powershell
node --check index.js
node --check client.js
node --test
npm pack --dry-run
```

仓库结构：

```text
index.js              Host 插件：存储、提示词段、工具、同源 API
client.js             Client 模块：侧栏图标与个人简报页面
cordis.patch.yml      注册 Bundle 的单个插件行
locale/               插件管理器的标题与描述（en / zh-CN）
icon.svg              原创指南针图标
test/                 Node 内置测试运行器的单元/契约测试
docs/research.md      2026 personal agent 调研与设计依据
```

### 已知限制与后续方向

- **全局可见范围**：启用后，简报会进入此 profile 中会话的系统提示词，并可能被其中的子代理看到，而不只限你主动打开的那一个对话。不要把它用于不可信的第三方任务；处理这类任务前请在本页暂停，或在不需要时卸载插件。
- **按 profile 全局**：目前一个 DSH profile 只有一份简报，不能按工作区切换。需要项目隔离时，可以等待后续加入作用域，或把项目约定写在项目说明中。
- **手动管理**：不会自动从聊天中提炼记忆；Agent 写入也只在明确请求时发生。这是为了透明和成本可控，不是遗漏。
- **SSR / 无界面组合**：Host 端 prompt 与工具可用，但若组合没有 `webServer`，当前 `inject` 声明会使插件不激活；只关心 prompt/tool 的部署可自行拆分。
- **预览与实际保存**：编辑期间预览由 Client 的同构渲染逻辑生成，文本与 Host 一致；保存后应以 Host 返回的 `prompt` 为准。若未来修改 Host 的渲染格式，需要同步更新两端。
- **缺少真实截图**：见上方验证边界。代码已做无障碍属性与响应式规则，但需要一次真实目视验收才能宣称视觉无问题。

### 许可证

[MIT](LICENSE) © 2026 un-chaos

### 致谢与独立声明

Personal Compass 是独立社区项目，不是 DeepSeek 官方产品。它不隶属于、也不代表 DeepSeek。DeepSeek、DeepSeek Harness 及相关名称仅用于说明兼容目标。
