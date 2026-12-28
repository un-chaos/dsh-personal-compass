# Personal Agent 调研：2026 年的产品化浪潮、DeepSeek 的位置，以及 Compass 的选择

> 调研截止：2026-12-28（PST）。所有链接均为当日访问。
>
> 方法：先查公司官方发布、帮助文档、官方 GitHub 与官方应用商店，再参考可靠媒体和项目自述。个人代理领域迭代很快，本文把“我方能直接打开并核对正文的官方来源”记为 **A**；把“官方搜索索引/标题摘要、项目自述或可靠媒体，但未见完整正文”记为 **B**。部分未直接核验的价格、覆盖地区与账号规则，请在购买或采用前复查原页面。

## 一句话结论

**“personal agent”已经不再是 2025 年那种“给聊天框加个定时器”的概念。** 到 2026 年底，海外五家主要平台都已推出或进入常驻个人代理产品化阶段：有独立云电脑或隔离执行环境、长期记忆、连接器、定时和事件触发，并开始处理审批、身份和用量计费。中国平台在 2026 下半年集中追赶，但真实可用性差异很大，邀请制、灰度和部分场景限制仍普遍存在。

**DeepSeek 官方确实还没有一款面向普通消费者的、独立的常驻 personal agent 产品**；公开动作集中在两处：一是增强模型本身的电脑操作（CUA）能力，二是开源并迭代通用 Agent Harness——DeepSeek Harness（DSH）。这不等于“没有动作”：DSH 已把会话、目标、调度、子代理、CUA、技能和插件这些个人代理所需原语放在一个本地可扩展的底座里。真正活跃的“个人 Agent 产品层”，目前主要由 DSH 社区插件补上。

## 1. 怎样才算 personal agent？

本文用六个维度区分“聊天助手”和“personal agent”：

1. **持续执行**：能否在用户离开对话、关闭 App 或合盖后继续工作；是否有云电脑、云手机、浏览器或隔离工作区。
2. **记忆**：是否跨会话保留用户偏好、事实、关系或工作上下文；是否可查看、修改、关闭。
3. **行动**：是否连接邮箱、日历、文档、聊天、购物或操作系统，并真正执行多步任务。
4. **主动性**：是否支持定时、事件触发、监测、轮询或由目标驱动的后续跟进。
5. **身份与治理**：是否有独立的代理身份、权限边界、外部动作审批、审计与撤销。
6. **入口与计费**：是独立 App、聊天产品里的一个模式，还是 IM/手机/桌面内的入口；订阅、配额或按量计费如何组织。

按这个口径，“能写一段报告”的对话模型不自动等于 personal agent；反过来，“有云电脑”也不等于能安全地长期代办。

## 2. 海外：从“能执行一次”到“可长期委托”

| 平台 | 代表产品与状态（截至调研日） | 关键能力 | 主要边界 |
|---|---|---|---|
| **OpenAI** | **dots**。2026-09-29 推出，12 月初扩大至更多计划与地区；另有 ChatGPT 中的定时任务与 Work。 | 每个 dot 有独立云电脑/浏览器、ChatGPT 记忆与自有记忆、应用连接器；可按日程或事件触发、主动检查信息和跟进；任务继续消耗 Work/Codex 额度。 | 年龄限制、分阶段开放；移动网页不可用；审批由自定义指令和工作区策略决定，并非每一步都默认弹窗。 |
| **Anthropic** | **Claude Cowork**，与 Chat 走向统一入口；面向付费计划，云端隔离环境是默认长任务路径。 | 云端并行子代理、定时任务离开设备也可运行；连接 Drive/Gmail/M365/Slack、本地文件夹和浏览器；Web/桌面/手机接续，并有 Auto / Manual / Skip 等审批取向。 | 付费计划；本地文件、浏览器和电脑操作需要桌面端在线；企业默认更保守；自动安全审查并非不会漏。 |
| **Google** | **Gemini Spark** 是 24/7 云端代理；2026-12-14 又面向部分个人账户推出新的 Gemini agent，把聊天、Tasks、Live 做成连续体验。 | 原生接 Workspace、记忆、日程/条件任务；后台网页任务跑在云端执行环境；可并行委派；部分市场支持代打电话和 Google Pay 结账。 | Spark 为付费线，覆盖国家有限；新 agent 首发地区、语言和账户类型有限，工作/学校/受监管账户不可用。 |
| **Microsoft** | **Copilot Cowork** 已 GA；更强的 **Autopilot**（原 Scout）在 Frontier 预览。 | Cowork 在 M365/Work IQ 上发信、排会、建文件、发 Teams；Autopilot 强调“每人一个”常驻代理：独立身份、邮箱、日历、记忆、云电脑与工作区，可周期或事件驱动地在 Teams 汇报/请求批准。 | 由企业租户和治理体系主导，个人版能力较少；最强形态尚未 GA；Cowork 按用量计费。 |
| **Meta** | **Muse**，2026-09-08 在美国上线并继续扩区；有独立安全虚拟机。 | 每人一台隔离 Linux 云电脑（浏览器、终端、文件系统）；App 关闭后仍按日程/事件推进，主动推送；跨会话记忆、Goals/Activity、连接器、并行子代理；外部动作经由认证与审批边界。 | 地区与账户分批开放；免费额度有限，付费档与具体可用功能随地区变化；提示注入仍是官方承认的开放风险。 |

**来源与核验**：OpenAI 的 [dots 发布文](https://openai.com/index/introducing-dots/)、[面向更多用户的公告](https://openai.com/index/bringing-dots-to-more-people-in-chatgpt/)与 [dot 帮助页](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)（A）；Anthropic 的 [Cowork 与 Chat 统一说明](https://claude.com/resources/articles/cowork-is-now-claude)、[多端与云运行帮助](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile)、[入门与审批说明](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork)（A）；Google 的 [Gemini release notes](https://gemini.google/release-notes/)、[新 Gemini agent 发布文](https://blog.google/innovation-and-ai/products/gemini-app/new-gemini-agent/)、[Spark 帮助](https://support.google.com/gemini/answer/17094507) 与 [agent 帮助](https://support.google.com/gemini/answer/19051148)（A，部分 VM 细节来自官方搜索索引摘要）；Microsoft 的 [Copilot Cowork 概览](https://learn.microsoft.com/en-us/copilot/cowork/)、[Autopilot 概览](https://learn.microsoft.com/en-us/copilot/autopilot/overview) 与 [2026-09-25 发布文](https://blogs.microsoft.com/blog/2026/09/25/introducing-the-new-copilot-with-home-code-and-autopilot/)（A，GA 博客标题另见 [Cowork GA](https://www.microsoft.com/en-us/copilot/blog/2026/06/16/copilot-cowork-is-now-generally-available/)）；Meta 的 [Muse 发布稿](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/)、[设计说明](https://muse.ai/blog/how-we-designed-muse) 与 [安全设计说明](https://muse.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse)（A，定价与国家数细节为 B）。

**海外横切面**：竞争重心已经从“模型会不会规划”转向**运行环境、连接器、身份与审批、跨端入口和计费**。消费级产品靠手机、搜索、社交分发；企业产品靠已有身份、权限和审计。与此同时，高后果动作仍需确认，自动审查不是免责保证，套餐和地区高度碎片化——“可信全托管”仍未到来。

## 3. 中国：2026 下半年集中上线，但成熟度分层明显

| 平台 | 产品与状态 | 值得关注的能力 | 边界与成熟度 |
|---|---|---|---|
| **阿里** | 千问 App 持续升级；**千问 Go!** 2026-10 起灰度体验，放在千问 App 内而非独立 App。 | 云端个人智能体：Android 云手机、Windows/Linux 云电脑，7×24 运行，关机/离线后任务仍可在云端继续；用户可接管、授权可撤销。 | 实测只适配部分 App，部分登录和支付要人工完成；抢票等场景不完整；分档付费信息主要来自实测/商店，不是统一官方价目页。 |
| **腾讯** | 微信内的 **小微** 灰度；**小元** 在 2026 年底仍处邀请/测试阶段；元宝派属于 AI 社交而非个人代理。 | 小微可在微信内读文件、设提醒、发消息、管朋友圈、调用小程序；默认不读私聊，发消息要确认，转账仍需密码。 | 能力边界主动收紧、跨出微信有限；小微仍在扩测；小元在调研日缺少完整官方功能与定价说明。 |
| **字节跳动** | **小豆** 2026-11 起邀请公测；**豆包手机助手** 走端侧 GUI 路线；豆包工作任务提供本地/云电脑双模式。 | 小豆强调主动服务、长期记忆、后台跟进和授权连接抖音、飞书、日历等；官方隐私政策说明云浏览器、设备权限和电话服务；支付/身份等高风险动作人工确认。 | 小豆仍为邀请制；手机助手依赖设备与第三方 App 配合；电话只覆盖特定生活服务场景。 |
| **蚂蚁** | **灵光 2.0**（2026-10-27）已较完整推向用户，定位通用个人助理。 | 独立云主机、跨会话记忆、长程任务调度、MCP 与支付宝/钉钉/飞书/滴滴等连接；APASS 托管授权凭证，智能体不直接接触密钥，授权可查可撤。 | 支付、发消息等高影响动作仍需人工确认；已有跨平台数据壁垒；免费入口的长期额度与商业化路径待观察。 |
| **百度** | **文心助手** 任务引擎 2.0（2026-08），10 月加入更长期的个人记忆与跟进；**搭子 DuMate** 走本地桌面/办公路线。 | 文心助手支持定时、条件触发与主动提醒；搭子强调本地运行、文件夹级权限、跨应用自动化与二次确认。 | 文心助手未见与千问 Go/小豆同级的云手机执行层；部分能力仍处活动/灰测阶段，计费与可用范围需复查。 |

**来源与核验**：阿里 [2026 三季报对千问 Go 的表述](https://home.alibabagroup.com/zh-CN/document-2060213191907999744)、[阿里云无影 Agent 官方页](https://www.aliyun.com/activity/wuying/agent)（A）与 [千问 Go 实测](https://www.163.com/dy/article/LAR0DTE7051180F7.html)（B，价格与体验细节）；腾讯 [光明网小微体验报道](https://m.gmw.cn/2026-06/23/content_1304506665.htm) 与 [界面新闻 2026-12-05 综述](https://m.jiemian.com/article/15411454.html)（B，非腾讯官方规格书）；字节 [小豆官方隐私政策](https://www.doubao.com/xiaodou/legal/xiaodou_privacy)、[科技日报发布报道](https://www.stdaily.com/web/gdxw/2026-11/24/content_618353.html) 与 [App Store](https://apps.apple.com/cn/app/id6815582077)（A/B）；蚂蚁 [灵光 App Store 页](https://apps.apple.com/cn/app/id6751496092) 与 [科技日报 2.0 报道](https://www.stdaily.com/web/gdxw/2026-10/27/content_603557.html)（A/B）；百度 [文心助手任务引擎 2.0 报道](https://www.stdaily.com/web/gdxw/2026-08/20/content_567190.html)、[个人助手升级报道](https://finance.sina.com.cn/tech/shenji/2026-11-23/doc-inizsuwn0714779.shtml) 与 [DuMate 官网](https://www.dumate.cn/)（A/B）。

**国内横切面**：云手机、云电脑是跨 App 代办的主路径；端侧 GUI 是另一条路线，但受系统与第三方 App 意愿约束。共同的安全动作是“支付/发消息/身份确认转人工、记忆和主动推送可关、授权可撤销”。主要差距不在演示视频，而在**覆盖机型、稳定性、长任务成功率、计费透明度与用户信任**。

## 4. DeepSeek 与 DSH：没有消费级独立代理，但底座动作很快

### 4.1 模型与消费端

- 2026-12-14 的 **DeepSeek-V4.1-Flash-1214** 官方说明称强化了电脑操作（CUA）能力，但明确要求通过一定的 Agent 框架、用户授权和明确指令才能后台读屏与操作；示例包括加购（付款待确认）、投简历、Blender/PS 操作和改 PPT，并列出对 DSH（≥0.3.0-rc2）、Codex、Claude Code、OpenCode 的支持。来源：[DeepSeek API 文档更新说明](https://api-docs.deepseek.com/zh-cn/news/news261214/)（A）。
- 12 月还有“大肥鱼”语音助手的公众实测，但功能更接近陪聊与轻量问答，不是跨应用常驻 personal agent。来源：[IT 之家实测](https://m.ithome.com/html/1043783.htm)（B）。
- 截至调研日，未在 DeepSeek 官方公开资料中找到独立常驻个人代理 App、云手机产品或独立的个人代理订阅。**这是“未检索到”的负向结论，不代表未来不会推出。**

### 4.2 DeepSeek Harness（DSH）

- 官方定位：基于 Cordis 的“一切皆插件”开源通用 Agent Harness，可桌面运行或启动为网页；官网将其标为预览版并列出办公、代码、调研、资料核验、后台任务与插件扩展等用途。来源：[DSH 官网](https://www.deepseek.com/harness/)、[官方仓库](https://github.com/deepseek-ai/deepseek-harness)（A）。
- 本机运行时版本为 **0.4.0-rc.1**；[官方 Releases API](https://api.github.com/repos/deepseek-ai/deepseek-harness/releases?per_page=6) 显示该版本于 2026-12-26 发布，新增会话全文搜索、辅助模型配置、工作区多本地目录，并改进 CUA 与 MCP 导入（A，版本以 GitHub API 与本机 inspect 交叉确认）。
- DSH 本身提供会话、持久日志、调度、目标、子代理、审批、工具注册、系统提示词段落与客户端插槽等原语。它已经有**构成 personal agent 的零件**，但没有把所有零件打包成一个默认的“个人生活代理”产品。
- 官方用户协议警告服务仍在测试、具实验性；Agent 可执行命令、加载第三方插件、访问网络/进程/凭据/文件，沙箱与审批不保证隔离，建议最小权限、一次性环境、备份和重大操作人工确认。来源：[DSH 用户协议](https://www.deepseek.com/harness/terms-of-use/)（A）。
- 官方插件市场的 Discover 依赖实验性 bundle，目录本身由第三方索引提供；索引的格式校验不等于官方安全审核或背书。来源：[插件市场官方指南](https://deepseek-harness.github.io/deepseek-harness/en/guide/plugin-market)（A）。

## 5. DSH 插件生态：个人 Agent 已经拥挤，入口不是护城河

调研发现的直接相关社区项目（均为项目自述或公开仓库，未逐一实机安装；星标与更新频率是易变数据，不据此排序）：

| 项目 | 与本主题的关系 | 已有能力（据项目资料） | 局限/提醒 |
|---|---|---|---|
| [StarsHarryZhu/dsh-assistant](https://github.com/StarsHarryZhu/dsh-assistant) | 最直接竞品：在左侧栏注册“助理”行，打开长期个人助理会话。 | Assistant + 后台 Worker，文件化日程/备忘/画像、心跳、安静时段、任务板、微信通道、导入导出，项目 README 明确写 MIT。 | README 限定 DSH Desktop 0.4.0.x；作者说明主要在 macOS 与模拟模型验证；功能面广，配置与理解成本也高。 |
| [Arrosam/dsh-fishball](https://github.com/Arrosam/dsh-fishball) | 侧栏 Fishball 入口的个人代理。 | 私有子 DSH 运行时、会话交接与收回、问题卡、任务板、提醒、Persona、MCP/OAuth；强调隔离与可审计权限。 | 调研材料指向 DSH 0.2.2/0.3.0 线，macOS/Linux 为主；对当前 0.4.x 的适配需复查。 |
| [chenkezhen480/dsh-world](https://github.com/chenkezhen480/dsh-world) | “World 控制台”侧栏入口的陪伴型 personal agent。 | 主动生活线、记忆、日记、人格、电脑/浏览器操作、QQ/微信群/Telegram 等。 | 更偏陪伴与人设，通用办公不是主轴；需 DSH Desktop；微信发送引擎为单独授权。 |
| [TNJ2026/dsh-plugin-agent-plus](https://github.com/TNJ2026/dsh-plugin-agent-plus) | 重型记忆与个人助理套件。 | Soul/User/Memory 个人上下文、记忆库与审批、后台提炼、Personal Assistant 预设、受管 Agent、看板、调度、代码模型桥接等。 | 不是单一职责小插件；文档与配置面很大；从 README 看以独立插件和预设而非仅一个轻量页面为中心。 |
| [Phant0Meow/dsh-meow-memory](https://github.com/Phant0Meow/dsh-meow-memory)、[kenz1117/dsh-engram](https://github.com/kenz1117/dsh-engram) | 专门做长期记忆的组件。 | SQLite、全文/向量检索、记忆整理、证据与来源审计等。 | 说明“有记忆库”本身已很难形成差异；适合按需组合，不适合作为轻量入口的全部卖点。 |

此外，开源个人代理如 [OpenClaw](https://github.com/openclaw/openclaw) 等也已有网关、多消息渠道、技能、记忆与自动化。**“左侧栏入口 + 长期记忆 + 提醒 + 子 Agent”已经是红海**，再做一个功能更少的同类产品没有明显价值。

## 6. 对 Compass 的设计启示

综合以上，本项目没有选择再做一个“全能个人助手”，而是聚焦一个被上述产品留出的窄缝：**一页由用户拥有、可审计、开销可预测的 personal brief，作为所有会话的共同背景。**

1. **不是记忆数据库，而是可读的个人简报。** 只保留称呼、背景、当前重点、协作方式、边界和少量笔记。每项都有上限，用户随时能一眼看完。
2. **不是隐藏的后台代理，而是可解释的提示词层。** 不新增模型调用、不做后台轮询、不把数据发给第三方；简报改变后，下一个模型步骤就会得到替换通知。
3. **面板与 Agent 共用同一个状态。** `personal_compass` 工具只在用户明确要求时读写；面板用 owner-only、同源、带冲突检测的 API 保存。校验、串行化、原子写入都在 Host 完成。
4. **复用 DSH 原语，不重复造底座。** 用官方 `sidebar.panellist` 和 `main` 槽位；不替换侧栏；不自己实现聊天循环、提醒或记忆检索。
5. **明确不做的事。** 不做主动提醒、云同步、语义记忆、微信/IM、跨设备身份、文件/浏览器操作。这些留给 DSH 的调度、子代理或更完整的社区方案；Compass 只负责“每个会话应该知道的那些稳定事实”。

**这个选择不是声称其他插件不重视隐私或不可靠**，而是承认能力、复杂度和风险之间的取舍：当全能型个人代理已经存在时，一个可随时打开、修改、暂停、关闭的薄层，本身就有价值。它也为后续扩展留出边界：按工作区作用域、导出/导入、上下文预算提示和审计历史，都可以在不引入后台模型调用的前提下继续做。

## 7. 主要来源汇总

- OpenAI：[Introducing dots](https://openai.com/index/introducing-dots/)；[Bringing dots to more people](https://openai.com/index/bringing-dots-to-more-people-in-chatgpt/)；[Get started with your dot](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot)。
- Anthropic：[Cowork is now Claude](https://claude.com/resources/articles/cowork-is-now-claude)；[Use Claude Cowork on web, desktop and mobile](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile)。
- Google：[Gemini release notes](https://gemini.google/release-notes/)；[New Gemini agent](https://blog.google/innovation-and-ai/products/gemini-app/new-gemini-agent/)；[Gemini Spark help](https://support.google.com/gemini/answer/17094507)。
- Microsoft：[Copilot Cowork overview](https://learn.microsoft.com/en-us/copilot/cowork/)；[Copilot Autopilot overview](https://learn.microsoft.com/en-us/copilot/autopilot/overview)。
- Meta：[Introducing Muse](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/)；[How we designed Muse](https://muse.ai/blog/how-we-designed-muse)；[Security and safety for Muse](https://muse.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse)。
- 国内平台：见第 3 节逐条链接（Alibaba、腾讯、字节、蚂蚁、百度的官方页面与媒体报道）。
- DeepSeek：[Harness 官网](https://www.deepseek.com/harness/)；[官方 GitHub](https://github.com/deepseek-ai/deepseek-harness)；[使用协议](https://www.deepseek.com/harness/terms-of-use/)；[模型更新说明](https://api-docs.deepseek.com/zh-cn/news/news261214/)；[插件市场指南](https://deepseek-harness.github.io/deepseek-harness/en/guide/plugin-market)。
- 社区：[dsh-assistant](https://github.com/StarsHarryZhu/dsh-assistant)；[dsh-fishball](https://github.com/Arrosam/dsh-fishball)；[dsh-world](https://github.com/chenkezhen480/dsh-world)；[dsh-plugin-agent-plus](https://github.com/TNJ2026/dsh-plugin-agent-plus)；[awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)；[dsh-market](https://github.com/dsh-market/dsh-market)。

> 说明：本报告是设计输入，不是投资建议或采购安全审查。对快速变化的第三方插件，安装前仍应检查其许可证、更新状态、权限与源代码。
