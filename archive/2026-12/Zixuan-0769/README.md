# Zixuan-0769 · 2026年12月

[完整记录](report.json)

## 月报

推进 Bio-vLLM 的异构模型接入、跨请求合批和结构编码优化，改进 Auto Research 工作台并完成 SuperBioAgent 的 macOS 适配。

- Bio-vLLM · 调度与工作流接入　梳理模型任务从请求入口到执行器的调用路径，编写接入手册，参与 8 个模型的调度接口或工作流适配。补齐并发与串行结果对照，验证排队中和运行中的请求取消后客户端仍可复用。
- Bio-vLLM · 跨请求合批　对比分割任务在不同输入宽度下的合批与拆批行为。在 MINT 表征任务中合并同宽输入，按请求拆分并返回结果。通过实际编码次数核对请求是否共享前向计算。同宽负载下吞吐量较逐请求 RPC 提升 72.7%，混宽负载下未观察到同样收益。
- Bio-vLLM · 结构编码优化　定位输入准备和聚合计算的瓶颈，采用并行预取和按行聚合。在单张 Ascend NPU 的固定合成负载下，IF1 和 DPLM-2 图调度路径的编码吞吐量分别达到各自基线的 2.61 倍和 1.90 倍，尾延迟均下降。
- Bio-vLLM · 运行时稳定性　调整缓存清理逻辑，在写入方切换后只清理原写入方的暂存文件。修复回放初始化失败时异常栈持有对象未释放的问题。两项修复均已合并。
- vLLM 双卡调度评测（个人实践）　回放不同到达节奏的混合负载，观察预填充调度对吞吐量和首个词元延迟的影响。延长放行间隔曾降低高负载下的尾延迟，提高每卡并发上限后该收益未能复现。
- Auto Research 工作台　让研究工作台在切换项目和会话时保留草稿、技能与引用。按项目调整提问示例，优化确认卡定位，并在研究材料就绪时刷新报告列表。
- Auto Research 任务恢复　取消回执丢失时主动核实任务状态，区分用量限制和流式限速，保留检索摘录说明。修复会话回放、报告目录定位与流式回答排版。
- Auto Research 证据检索　从 ACL Graph 的分题导航原型出发，重组六个问题的机制图，关联参考论文、工程改动和待研究问题，支持读者逐条回查依据。
- 为 SuperBioAgent 接入 Apple Silicon 构建、安装包校验和下载入口，隔离钥匙串测试，验证重启后凭据仍可读取。

## 周报 · 12月1日 – 12月6日

补齐 Bio-vLLM 并发与取消测试，另在个人 vLLM 评测中比较长短请求调度表现。

- Bio-vLLM · 回归验证　整理模型任务的固定测试用例、输出对照和未覆盖场景。复用同一客户端发送并发请求，核对结果与串行执行一致，并验证请求在排队或执行中取消后仍能提交新任务。
- 把 ACL Graph 导引拆成章节，加入时间线开关和分题导航。围绕六个问题试做机制图和材料检索，方便读者从具体问题查找依据。
- vLLM 个人评测　对比长短请求集中到达与分批到达时的调度表现。分批到达时，优先处理短请求能缩短其等待时间，但长请求等待更久，整体吞吐量也有所下降。
- vLLM 个人评测　对照单卡、多副本和张量并行的推理表现，发现并发量超过单个服务的运行上限后，多副本的吞吐优势才在这组负载中出现。

## 周报 · 12月7日 – 12月13日

编写 Bio-vLLM 模型接入手册，修复研究工作台切换会话时的草稿丢失问题。

- Bio-vLLM · 接入手册　逐项梳理模型任务的请求入口、调度、计算和结果返回路径，区分直接 RPC、调度器执行和两种路径均可用的任务，整理接入清单。
- 调整技能选择器和输入框，处理输入法确认、关闭菜单和发送前清理筛选词等交互。
- 按项目和会话保留草稿、所选技能与引用，验证切换会话或移动项目后仍能引用正确的同名报告。
- 让新请求和确认卡出现在可视区域，按可引用的报告调整首页示例，并在研究材料就绪时自动刷新列表。
- 提交取消回执丢失后的状态核验逻辑，区分并发限制、每日额度和流式限速。重新打开会话时，保留仅返回检索摘录的说明。
- 提交会话回放、报告目录定位与回答排版修复，覆盖中断草稿和历史消息。
- vLLM 双卡评测（个人实践）　按相同的请求到达顺序回放混合负载。延长预填充放行间隔后，高负载下首个词元的尾延迟下降，较低负载下则略有上升。

## 周报 · 12月14日 – 12月20日

推进 Bio-vLLM 多模型接入，验证同轮调度的请求能否共享前向计算。

- Bio-vLLM · 模型接入　分批适配模型的调度和工作流接口，逐项对照正确性、取消行为和吞吐量。单独记录功能验证通过但吞吐量回退的任务。
- Bio-vLLM · 合批验证　对比不同输入宽度下的合批与拆批行为。用 MINT 的实际编码次数区分同轮调度与共享前向计算，同宽请求合批后吞吐量提高，混宽请求未获得同样收益。
- 在 ACL Graph 六个问题的机制图中，逐条关联论文、工程改动及待研究的问题。修复窄屏下的卡片宽度、空栏和定位问题，同步页面快照。
- 修复会话回放过期后草稿丢失的问题，统一流式回答、普通回答和未完成草稿的排版。在浏览器和桌面端验证报告目录能否跳到目标段落。
- 合入任务取消、限流提示和检索摘录说明的修复。取消结果不明确时，工作台会查询原任务，若任务仍在运行则恢复事件订阅。
- vLLM 个人评测　分别调整单卡并发上限和预填充放行间隔。提高并发上限后，原先高负载下的尾延迟改善未能复现。另在单卡上复查前缀复用对首个词元延迟的影响。

## 周报 · 12月21日 – 12月27日

优化 Bio-vLLM 结构编码并修复资源回收问题，完成 SuperBioAgent 桌面端适配。

- Bio-vLLM · 结构编码　分段测量输入准备、进程通信、设备计算和结果回传。针对 IF1 与 DPLM-2，使用并行预取和按行聚合，完成图调度与 RPC 路径的端到端对照。固定合成负载下图调度路径的吞吐量提高、尾延迟下降，默认执行路径保持不变。
- Bio-vLLM · 接口与资源管理　梳理工作流编排、请求入口和模型执行的接口依赖。修复缓存写入方切换时的文件清理问题，以及回放初始化失败时的对象释放问题。
- 为 SuperBioAgent 接入 Apple Silicon 安装包的自动构建与校验，在下载页增加与 Windows 并列的 macOS 入口。核对源码启动和安装包启动两种方式。
- 隔离测试环境中的钥匙串访问，验证应用重启后能否读取凭据。将 macOS 打包限定在桌面发布流程，日常检查保持原有流程。

## 周报 · 12月28日 – 12月31日

复核 Bio-vLLM 结构编码优化结果，核对 vLLM 双卡调度实验的延迟和吞吐量。

- Bio-vLLM · 结果复核　核对 IF1 和 DPLM-2 各自的性能基线，确认端到端计时包含输入准备和结果回传，区分实验路径的优化效果与默认执行路径的表现。
- vLLM 双卡评测（个人实践）　从请求时间戳重新计算首个词元的尾延迟和吞吐量，复查不同并发上限下的调度收益。
- 梳理科研工具的验收分工，将研究内容、引用出处和演示文稿排版列为待人工核对项。

## 每日记录与链接

- **12月1日** Bio-vLLM：归档模型任务的验收记录，整理对应文档。另在个人 vLLM 评测中回放长短请求混合负载，比较不同调度策略对等待时间和吞吐量的影响。
  - [私有仓库 · 需权限 · PR &#35;96](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/96)
  - [私有仓库 · 需权限 · 6d7986e](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/6d7986e64c9ecbc7af306cfd301c6505d59048d9)
- **12月2日** 分别改变请求的调度优先级和样本完成顺序，排查长度估计偏差对等待时间的影响。
- **12月3日** Bio-vLLM：补齐固定用例回放与运行中取消验证，确认取消后客户端可复用。调整 ACL Graph 导引的章节层级和时间线开关，试做分题导航。另在个人 vLLM 评测中比较单卡、多副本和张量并行的吞吐量。
  - [intellistream/auto-research-report-website · e45749f](https://github.com/intellistream/auto-research-report-website/commit/e45749f4c7d85f40d933609a688d03aa0ff11356)
  - [intellistream/auto-research-report-website · c0fbe17](https://github.com/intellistream/auto-research-report-website/commit/c0fbe1706ff918357f3ce106333f273cdfc83e83)
  - [intellistream/auto-research-report-website · PR &#35;147](https://github.com/intellistream/auto-research-report-website/pull/147)
  - [intellistream/auto-research-report-website · PR &#35;149](https://github.com/intellistream/auto-research-report-website/pull/149)
  - [私有仓库 · 需权限 · PR &#35;101](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/101)
- **12月4日** 按技术机制和实验依据重新组织 ACL Graph 专题的六个问题。
  - [intellistream/auto-research-report-website · 2cb66e9](https://github.com/intellistream/auto-research-report-website/commit/2cb66e9fb8acb5d3aad0085e24086da58ec02863)
  - [intellistream/auto-research-report-website · PR &#35;161](https://github.com/intellistream/auto-research-report-website/pull/161)
- **12月6日** Bio-vLLM：整理各项任务的固定用例、结果对照与文档入口，注明已验证和仍未覆盖的场景。
  - [私有仓库 · 需权限 · PR &#35;109](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/109)
- **12月7日** 调整技能选择器和输入框，修复研究确认卡的滚动定位。准备研究工作台演示。
  - [intellistream/auto-research-report-website · 8a9f74b](https://github.com/intellistream/auto-research-report-website/commit/8a9f74b1cd48357e6641d75437948615cf151855)
  - [intellistream/auto-research-report-website · fa732c4](https://github.com/intellistream/auto-research-report-website/commit/fa732c46ad78589e7d2dfa6de98ca63011fb35a4)
  - [intellistream/auto-research-report-website · 06eb80c](https://github.com/intellistream/auto-research-report-website/commit/06eb80c469c2330eeeb3b12a096a2fa3b9aa74c1)
  - [intellistream/auto-research-report-website · PR &#35;192](https://github.com/intellistream/auto-research-report-website/pull/192)
  - [intellistream/auto-research-report-website · PR &#35;193](https://github.com/intellistream/auto-research-report-website/pull/193)
  - [intellistream/auto-research-report-website · PR &#35;188](https://github.com/intellistream/auto-research-report-website/pull/188)
  - [intellistream/auto-research-report-website · a0a66a2](https://github.com/intellistream/auto-research-report-website/commit/a0a66a282f3603bdcfe21bb508ebdf9bffa8bf1f)
  - [intellistream/auto-research-report-website · a4c54d5](https://github.com/intellistream/auto-research-report-website/commit/a4c54d5d2e3fd3b80a0847d0a7de8d2bfa4ab178)
  - [intellistream/auto-research-report-website · e6a1eac](https://github.com/intellistream/auto-research-report-website/commit/e6a1eacdb0610fc160966f3caeed97d14a49d1bd)
  - [intellistream/auto-research-report-website · 79573d9](https://github.com/intellistream/auto-research-report-website/commit/79573d96930e1a83454a5c51f5f5b3c6fb059501)
- **12月8日** 切换会话时保留草稿、技能和引用，优化研究请求定位及示例。验证同名报告的引用能否正确恢复。
  - [intellistream/auto-research-report-website · ff10d73](https://github.com/intellistream/auto-research-report-website/commit/ff10d73186c0bc2a4f89b65af81e15baeaba1012)
  - [intellistream/auto-research-report-website · 97bfc87](https://github.com/intellistream/auto-research-report-website/commit/97bfc87e4c7f2866240424866af0eebdc00e1837)
  - [intellistream/auto-research-report-website · fda46b9](https://github.com/intellistream/auto-research-report-website/commit/fda46b95efe65de9da16ca15d56bcf8813b91146)
  - [intellistream/auto-research-report-website · PR &#35;224](https://github.com/intellistream/auto-research-report-website/pull/224)
  - [intellistream/auto-research-report-website · PR &#35;226](https://github.com/intellistream/auto-research-report-website/pull/226)
  - [intellistream/auto-research-report-website · PR &#35;225](https://github.com/intellistream/auto-research-report-website/pull/225)
  - [intellistream/auto-research-report-website · 0799ef5](https://github.com/intellistream/auto-research-report-website/commit/0799ef5e305151c6b9d901cbdf5d824611de3794)
  - [intellistream/auto-research-report-website · 55ff9f9](https://github.com/intellistream/auto-research-report-website/commit/55ff9f9ecfe6662ba3cea4575be932ff892ae5b9)
  - [intellistream/auto-research-report-website · bf6efc9](https://github.com/intellistream/auto-research-report-website/commit/bf6efc9ef811b4057c12e592936a9055ac2a79f5)
  - [intellistream/auto-research-report-website · 62e5e9b](https://github.com/intellistream/auto-research-report-website/commit/62e5e9b4339eb09331ca1d44fa07f059e04ab845)
  - [intellistream/auto-research-report-website · eac0966](https://github.com/intellistream/auto-research-report-website/commit/eac09665ba73749ef2a5c1c4b5b99c6cca4753d7)
- **12月9日** 让研究材料就绪后自动同步到项目报告列表。提交取消状态核验、限流提示与检索摘录说明的改动。
  - [intellistream/auto-research-report-website · 7115581](https://github.com/intellistream/auto-research-report-website/commit/7115581035e09df857616f54d2c85cd8666e8156)
  - [intellistream/auto-research-report-website · 5879d01](https://github.com/intellistream/auto-research-report-website/commit/5879d016286cdf5830e03ea27ff0512fd075febc)
  - [intellistream/auto-research-report-website · PR &#35;252](https://github.com/intellistream/auto-research-report-website/pull/252)
  - [intellistream/auto-research-report-website · PR &#35;251](https://github.com/intellistream/auto-research-report-website/pull/251)
  - [intellistream/auto-research-report-website · PR &#35;253](https://github.com/intellistream/auto-research-report-website/pull/253)
  - [intellistream/auto-research-report-website · PR &#35;258](https://github.com/intellistream/auto-research-report-website/pull/258)
  - [intellistream/auto-research-report-website · c8ff397](https://github.com/intellistream/auto-research-report-website/commit/c8ff397cdf2e8a4e100c6b916688b15f7c0bb9ca)
  - [intellistream/auto-research-report-website · 9312404](https://github.com/intellistream/auto-research-report-website/commit/9312404c141317d181572fd7d75b28b04aeb071d)
  - [intellistream/auto-research-report-website · 6c07512](https://github.com/intellistream/auto-research-report-website/commit/6c075121e559a0c42ee04d4ba33b69eaeeda898e)
- **12月10日** 核对仅返回检索摘录时的完成状态和恢复草稿的时机，复查测试与构建结果。
  - [intellistream/auto-research-report-website · d05887e](https://github.com/intellistream/auto-research-report-website/commit/d05887e36786732491695189674e43957aa08f05)
- **12月11日** 整理 ACL Graph 专题的阅读反馈，梳理从机制图定位论文、代码和待研究问题的路径。
- **12月13日** Bio-vLLM：梳理模型任务的调度入口和调用路径，编写接入手册。另完成 vLLM 双卡预填充调度对照，提交工作台的会话回放、目录定位和回答排版修复。
  - [intellistream/auto-research-report-website · PR &#35;311](https://github.com/intellistream/auto-research-report-website/pull/311)
  - [intellistream/auto-research-report-website · PR &#35;310](https://github.com/intellistream/auto-research-report-website/pull/310)
  - [intellistream/auto-research-report-website · PR &#35;309](https://github.com/intellistream/auto-research-report-website/pull/309)
  - [intellistream/auto-research-report-website · fb5ec16](https://github.com/intellistream/auto-research-report-website/commit/fb5ec16b4d0c46fb19314087c8add107fbe1113b)
  - [intellistream/auto-research-report-website · 07daa4f](https://github.com/intellistream/auto-research-report-website/commit/07daa4f28768feae7be76ec196256362a017ea53)
  - [intellistream/auto-research-report-website · e19d11c](https://github.com/intellistream/auto-research-report-website/commit/e19d11c852bd1202bc858233d9b1e9f3e350fabd)
  - [私有仓库 · 需权限 · 062ec35](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/062ec3531d215baececf051bf86ef2fa73194087)
  - [私有仓库 · 需权限 · PR &#35;121](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/121)
  - [私有仓库 · 需权限 · 1be2691](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/1be26912263efd6a3cf93eb191981b5ced0af945)
- **12月14日** 修复报告目录定位和任务取消反馈，改进草稿恢复、限流提示及回答排版。复查不同批次的初始速度差异，改用同批次结果比较调度策略。
  - [intellistream/auto-research-report-website · 7831558](https://github.com/intellistream/auto-research-report-website/commit/783155851ba9536baf3db0253361a064780fd17e)
  - [intellistream/auto-research-report-website · 504fce3](https://github.com/intellistream/auto-research-report-website/commit/504fce322345b6b92a63fa3c01e86c8b258dac4a)
  - [intellistream/auto-research-report-website · b1f0765](https://github.com/intellistream/auto-research-report-website/commit/b1f076532886cc85fd1e47b5b2608be50a39b0b7)
  - [intellistream/auto-research-report-website · 5313a80](https://github.com/intellistream/auto-research-report-website/commit/5313a80cc75cd8f3a261d5f039869d5eb452e3a2)
  - [intellistream/auto-research-report-website · 656d978](https://github.com/intellistream/auto-research-report-website/commit/656d978d3abaa40079ace5f5ea9d3b5f86d801ba)
  - [intellistream/auto-research-report-website · 609375d](https://github.com/intellistream/auto-research-report-website/commit/609375df213447b3ec9e4fff55582055af9be4c1)
- **12月15日** Bio-vLLM：对比分割任务在不同输入宽度下的合批与拆批行为，更新模型接入手册。调整 ACL Graph 专题的卡片宽度和空栏布局，提交按机制关联研究问题的改动。
  - [intellistream/auto-research-report-website · e09e68d](https://github.com/intellistream/auto-research-report-website/commit/e09e68ddd48cdc21d46a64c5088bfb20504dedff)
  - [intellistream/auto-research-report-website · PR &#35;343](https://github.com/intellistream/auto-research-report-website/pull/343)
  - [intellistream/auto-research-report-website · PR &#35;339](https://github.com/intellistream/auto-research-report-website/pull/339)
  - [intellistream/auto-research-report-website · 6817644](https://github.com/intellistream/auto-research-report-website/commit/6817644fd12ad17920fed1c30173645803ae760a)
  - [intellistream/auto-research-report-website · 13ed4e2](https://github.com/intellistream/auto-research-report-website/commit/13ed4e2427220847823c3fa1dee91dd57bb1ab45)
  - [intellistream/auto-research-report-website · b68ffb4](https://github.com/intellistream/auto-research-report-website/commit/b68ffb42e101326d9985261937a79f76416c377b)
  - [私有仓库 · 需权限 · efd287f](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/efd287f03a656fe0c5e643dfea989a678fd295fd)
  - [私有仓库 · 需权限 · 51e0ee5](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/51e0ee50b284fc5be6027fae00f779fd69031780)
  - [私有仓库 · 需权限 · PR &#35;125](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/125)
  - [私有仓库 · 需权限 · PR &#35;128](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/128)
  - [私有仓库 · 需权限 · PR &#35;129](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/129)
  - [私有仓库 · 需权限 · PR &#35;130](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/130)
  - [私有仓库 · 需权限 · 6b22e5b](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/6b22e5bdd104f2e0f4be32bedf49dc3b89173b3e)
  - [私有仓库 · 需权限 · 4d73cb2](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/4d73cb27a1b237b8a5d14383745d84b3a1ef5a28)
  - [私有仓库 · 需权限 · a6d2bd1](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/a6d2bd1cfb11bbe9467a66425a63201ecd780f21)
  - [私有仓库 · 需权限 · 8f962ac](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/8f962ac329f68d2c18f7a40d41c3551308630a95)
- **12月16日** Bio-vLLM：核验 MINT 同宽与混宽输入的实际编码次数，汇总首批模型的正确性和吞吐量，单列性能回退的场景。在 ACL Graph 专题中逐项关联技术机制、已有工作、研究机会和证据。
  - [intellistream/auto-research-report-website · 9fcde29](https://github.com/intellistream/auto-research-report-website/commit/9fcde29f8e4cc4937c72972aa5b69a1932a57692)
  - [intellistream/auto-research-report-website · 09b5745](https://github.com/intellistream/auto-research-report-website/commit/09b57454770a755ffa7b50ad0240875a19603f2b)
  - [intellistream/auto-research-report-website · 1a37b3a](https://github.com/intellistream/auto-research-report-website/commit/1a37b3a1f04fe231e975dc3238184995ee8ba0fa)
  - [私有仓库 · 需权限 · PR &#35;131](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/131)
  - [私有仓库 · 需权限 · PR &#35;132](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/132)
  - [私有仓库 · 需权限 · 21a32eb](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/21a32ebb97ed4b46523eb5f76c0164e1ed59de39)
  - [私有仓库 · 需权限 · 3c03fee](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/3c03feef1381b3b990d5aafce377a600c4332bdd)
  - [私有仓库 · 需权限 · d6b41c3](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/d6b41c3e1e56ebf5047f95263d38ed2aba9cf413)
  - [私有仓库 · 需权限 · bd62fa5](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/bd62fa55c8669b6a3c3697453c441182d8c0a229)
- **12月17日** Bio-vLLM：为后续模型适配调度与工作流接口，逐项核对请求能否共享计算，并区分按宽度拆批和逐请求执行的情况。
  - [私有仓库 · 需权限 · a20ca50](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/a20ca50e16e59e9e1af67f2132a8861850cd41fc)
  - [私有仓库 · 需权限 · e2b6630](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/e2b66300d9b797dfe9ae07e6f5f64d9df06bd2f5)
  - [私有仓库 · 需权限 · 457af8e](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/457af8ea49f68b81451155c441c34622620dd666)
  - [私有仓库 · 需权限 · f138a2a](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/f138a2aa87beeadcc35b71767613e0e8ed49eeb5)
  - [私有仓库 · 需权限 · 68a71e4](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/68a71e46c1fa55f03365c650849f01113451e5c8)
  - [私有仓库 · 需权限 · 1bcb842](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/1bcb8428adde1a644952310819dcf57958d72594)
  - [私有仓库 · 需权限 · PR &#35;134](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/134)
  - [私有仓库 · 需权限 · PR &#35;135](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/135)
  - [私有仓库 · 需权限 · PR &#35;136](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/136)
- **12月18日** Bio-vLLM：检查进程隔离和客户端串行提交对跨请求合批的限制。另在 vLLM 双卡评测中分别调整并发上限和预填充放行间隔。
- **12月19日** 对比单卡推理中前缀复用前后的首个词元延迟。
- **12月21日** Bio-vLLM：分段测量结构编码的输入准备与设备计算耗时，对比并行预取、按行聚合和临时对象回收对尾延迟的影响。
- **12月22日** Bio-vLLM：完成 IF1 和 DPLM-2 在图调度与 RPC 路径下的端到端对照，复核吞吐量和响应延迟，归档性能记录。
  - [私有仓库 · 需权限 · PR &#35;142](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/142)
  - [私有仓库 · 需权限 · 30cc3f6](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/30cc3f63965c12614214090d1d3825f1652143fe)
- **12月23日** Bio-vLLM：检查模型实现、推理入口与工作流之间的依赖关系，整理需要保留的接口。
- **12月24日** Bio-vLLM：整理架构讨论，梳理工作流编排、模型执行和局部性能优化各自的职责。
- **12月25日** 为 SuperBioAgent 增加 macOS arm64 构建和下载，验证应用重启后的凭据读取。
  - [intellistream/SuperBioAgent · 42d12b1](https://github.com/intellistream/SuperBioAgent/commit/42d12b149def6567e243f42884de90312603e7e6)
  - [intellistream/SuperBioAgent · 34f549a](https://github.com/intellistream/SuperBioAgent/commit/34f549aa6680e75d1198c9585f8eae2e63e744c6)
  - [intellistream/SuperBioAgent · PR &#35;1](https://github.com/intellistream/SuperBioAgent/pull/1)
  - [intellistream/SuperBioAgent · 8dfbbde](https://github.com/intellistream/SuperBioAgent/commit/8dfbbde31f4a18a3d8e0e64b473c25a17d194cf9)
  - [intellistream/SuperBioAgent · af83c8d](https://github.com/intellistream/SuperBioAgent/commit/af83c8d12e1f12ee7651c7c819d048cee7a31207)
- **12月26日** Bio-vLLM：修复缓存暂存文件清理和回放初始化失败时的对象释放问题，核对两项改动的合并结果。另复核 SuperBioAgent 的构建流程与正式发布附件。
  - [私有仓库 · 需权限 · PR &#35;376](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/376)
  - [私有仓库 · 需权限 · PR &#35;381](https://github.com/vLLM-HUST/scientist-lightweight-vllm/pull/381)
  - [私有仓库 · 需权限 · 1c3b409](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/1c3b40933c01714e87130e6031a209d6bfaa9d1d)
  - [私有仓库 · 需权限 · df6a8ec](https://github.com/vLLM-HUST/scientist-lightweight-vllm/commit/df6a8ec72bbe8cbbfc66532ef64ca7d8ec6dee34)
- **12月30日** 梳理科研工具的人工验收项，明确研究内容、引用和演示文稿排版的检查范围。
- **12月31日** Bio-vLLM：复核结构编码实验的对照基线和端到端计时范围。另从请求时间戳复算 vLLM 双卡实验的首个词元延迟和吞吐量。
