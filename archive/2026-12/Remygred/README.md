# Remygred · 2026年12月

[完整记录](report.json)

## 月报

统一 Bio-vLLM 离线与 HTTP 评测，补充分层回归、整组按时交付统计和文本嵌入验证，核对跨版本复算结果。

- 统一跨版本离线评测入口，加入稳定性校准、规模分析和独立复算。
- 增加 HTTP 服务评测与分层回归，在候选版本报告里区分合入和发布条件。
- 提交多任务评测方案，用同一组负载比较生成和向量服务，分析每个请求的开销。
- 按单项质量和整组交付期限核算结果，支持文本嵌入请求的回放与独立复核。用两版 Python 验证完整包和客户端包均能重建相同的 1,071 份输出。
- 扩展推理任务的回归测试，补充向量和多阶段输出检查，完成单卡验证。
- 统一回归测试各环节使用的代码版本，增加请求级调度计时，减少冗余张量操作并改进结果的跨进程传输。
- 为旧测试迁移补充自动检查，避免用例未被收集却误判为通过。

## 周报 · 12月1日 – 12月6日

梳理推理任务的测试覆盖，补齐向量输出的一致性检查。

- 梳理已有推理任务的测试覆盖，补齐遗漏的输出检查和多种输入条件下的回归用例。
- 为两类向量输出补充一致性检查，完成单卡验证。

## 周报 · 12月7日 – 12月13日

为多阶段推理补充回归测试，完成单卡验证。

- 把两类多阶段推理任务纳入统一测试，分别检查各阶段输出，完成单卡验证并合入。

## 周报 · 12月14日 – 12月20日

统一离线评测入口，接入 HTTP 服务测试和分层回归。

- 支持跨版本配对实验和独立复算，增加稳定性校准与不同数据规模的对照。
- 把 HTTP 服务评测和分层回归结果汇入候选版本报告。
- 修复回归测试中执行、校验和报告可能使用不同代码版本的问题，去掉计算过程中一次多余的张量拼接和拆分。
- 增加可选的请求级调度时间记录，便于区分排队等待和实际执行耗时。

## 周报 · 12月21日 – 12月27日

为 Bio-vLLM 补充多任务回归测试，分析请求耗时。

- 固定跨版本对照实验的样本，支持成对回放。把候选版本的合入条件和发布条件分开判断。
- 为持续回归测试加入执行日历、任务中断恢复和成本核对，补充单设备测量精度检查。
- 用相同的突发流量和恢复时段测试生成与向量接口，排除负载无效的对照结果。
- 分开测量原生调用、HTTP 和限流的开销，补充超时检查及回放验证，提交 PR &#35;877。
- 将单设备推理的逐词元结果打包后跨进程传输，保留控制请求和文件输出原有的传输格式。

## 周报 · 12月28日 – 12月31日

为 Bio-vLLM 增加按时交付核算和文本嵌入评测，验证跨版本复算结果一致。

- 分别统计单项结果是否合格、整组是否按时交齐。保留超时和未完成的请求，避免只统计成功响应而高估交付率。
- 为文本嵌入接口实现并发受限的客户端，记录请求的等待、发送和返回时间，独立回放超时、重试和取消过程，核对向量质量。
- 在 Python 3.10 和 3.12 下分别离线复算完整包和客户端包，四次重建的 1,071 份输出逐字节一致。PR &#35;910 的 6 项检查均已通过，尚未合并。
- 复查旧测试迁移后仍需覆盖的行为，在 CPU 持续集成中核对原始测试记录，并检查应运行的用例是否全部被收集。相关改动已合并。

## 每日记录与链接

- **12月2日** 核对已有推理任务的测试覆盖，补充不同输入条件下的输出检查。
- **12月3日** 补齐两类向量输出的一致性检查，完成单卡验证。
- **12月9日** 将两类多阶段推理任务接入统一测试，完成单卡验证并合入。
- **12月14日** 让离线评测使用指定的代码版本，支持选择测试集、从中断处续跑并核对结果。修复回归测试执行、验证和报告所用代码版本不一致的问题。
  - [vLLM-HUST/llm-workloads-and-benchmarks · 90e069e](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/90e069eabf792259c1a2ebd7d6a11641a322a355)
  - [vLLM-HUST/llm-workloads-and-benchmarks · c9389dc](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/c9389dc92384f7fc4ec1cada0eb5ac361323b5a0)
- **12月15日** 提交跨版本对比方案，固定两组实验的输入和运行环境，独立复算时延与输出质量。去掉一次多余的张量拼接和拆分。
  - [vLLM-HUST/llm-workloads-and-benchmarks · PR &#35;821](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/pull/821)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 7177cfe](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/7177cfec25051abf1d68b7e58968271c7fc661ed)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 59c6c0f](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/59c6c0f8627301d45163a89cd8e503f04bc42bd9)
  - [vLLM-HUST/llm-workloads-and-benchmarks · f8cee41](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/f8cee41b318bfc6e131a3240176ffe7c1347bd9d)
- **12月17日** 统一离线评测入口，加入跨版本配对实验、稳定性校准和独立复算。
  - [vLLM-HUST/llm-workloads-and-benchmarks · de3fb63](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/de3fb63fab01a4ad70f56be18839c8a386074d80)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 2de7472](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/2de7472125c41fb84af512ec110a6322f6003372)
  - [vLLM-HUST/llm-workloads-and-benchmarks · PR &#35;822](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/pull/822)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 14c78df](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/14c78dfa859a1060df5a58a06aebdb0d72cb6c54)
  - [vLLM-HUST/llm-workloads-and-benchmarks · b59e49f](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/b59e49f5dfa37934281b4dcb4fd875ceebdf1d5f)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 692a2bf](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/692a2bf8bdd94ef9285841e8e8b714ff76f38b8c)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 312c45c](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/312c45c5a88cd6330d106491fdb1b8c79c6116fe)
  - [vLLM-HUST/llm-workloads-and-benchmarks · dd0d179](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/dd0d17984023bab7443219ec8cfde8eba702d2e7)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 188759e](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/188759ef6d03a940bc993c3c1ea8a3624bc5a061)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 2a0251c](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/2a0251c057c8b80ed2e40ababcd2e0c546bed1a1)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 7388e12](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/7388e125d30927f77545454160ed8bb456243643)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 7ce4515](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/7ce451533b086c0e75a76882ccd5d62b20f2abfc)
- **12月18日** 提交 HTTP 服务评测、分层回归和候选版本报告的集成方案。增加可选的请求级调度时间记录。
  - [vLLM-HUST/llm-workloads-and-benchmarks · PR &#35;830](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/pull/830)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 1e8104b](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/1e8104b83d03b82844cfe38a2be38bd7c0358080)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 95ebc05](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/95ebc058d13bea98614bd493e81bcb3658990f63)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 50ceaef](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/50ceaef957e2521a039c6a543d7749e1bff5526a)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 3ad1b75](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/3ad1b75dd22569f1938b0f065b79b3dca666245d)
  - [vLLM-HUST/llm-workloads-and-benchmarks · bcfd6f6](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/bcfd6f66c3287c81198ff09002d900ea9f68da3f)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 123c908](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/123c908c9c2c7acf88e5b2be571462e83df8ad57)
  - [vLLM-HUST/llm-workloads-and-benchmarks · b2ad301](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/b2ad301f53656e8395afad00a9d408db268d81ca)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 61b81ff](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/61b81ff7b44325b8577f27705f0837ea7c1f9e2b)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 8c330bc](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/8c330bc7e252f1eff725e663eb53940fe5e19b8e)
- **12月20日** 将 HTTP 服务评测和分层回归整合进候选版本报告。
  - [vLLM-HUST/llm-workloads-and-benchmarks · 7ffedbc](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/7ffedbc13f5794357031945fd544b168eee249cf)
- **12月22日** 固定跨版本实验的样本并支持成对回放，分别判断候选版本能否合入和发布。调整推理结果的跨进程传输方式，保留控制请求和文件输出的原有格式。
  - [vLLM-HUST/llm-workloads-and-benchmarks · 34f9c7d](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/34f9c7d0c53c140a5ade678a0234487c98714657)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 1055c20](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/1055c200c9d60a685346aa0dc68a297ed7e80d16)
  - [vLLM-HUST/llm-workloads-and-benchmarks · e7ea15c](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/e7ea15cb5c83206489b293b49e374b633c7df955)
  - [vLLM-HUST/llm-workloads-and-benchmarks · fcd230b](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/fcd230b5a76963f93dff901085b4c96991235fba)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 7ea7d55](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/7ea7d556db893add5e6f5b59295efa40fcbb0fb8)
  - [vLLM-HUST/llm-workloads-and-benchmarks · a379b2e](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/a379b2ed69b28bcddc42b8a1ce18241df204da5d)
  - [vLLM-HUST/llm-workloads-and-benchmarks · PR &#35;864](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/pull/864)
- **12月23日** 提交 Bio-vLLM 多任务评测方案，补充持续回归、混合负载验证和请求耗时分析。
  - [vLLM-HUST/llm-workloads-and-benchmarks · 60372b6](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/60372b6a9e3fc84c40fe2c1157dac6b177ea2793)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 378b327](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/378b3274eea05db956412c4dd7b900d406b58eb0)
  - [vLLM-HUST/llm-workloads-and-benchmarks · ebc8ca4](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/ebc8ca495ffcb63f48bd2cf4f638b8129d3e1b84)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 3df02d0](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/3df02d0f93e723fd46f0bc73961d67cb98c043ee)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 6241b1a](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/6241b1a57cf9a9ec9cecdb41c637a1cde91bcaa8)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 7e6aa3e](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/7e6aa3eb0b07c6b6579e3017b60381891952f109)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 892685f](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/892685f680060f4527615c1f06f0d338b715d083)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 6052ae4](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/6052ae4cc81ad065d9ade9af0a44e151565fc8b5)
  - [vLLM-HUST/llm-workloads-and-benchmarks · bba27f6](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/bba27f6c666cde53c07faf599e86961948155593)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 8aefc74](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/8aefc745e7547d56fe86441c545a3dcc09b75213)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 19c47b1](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/19c47b1217de6c8ee63a7decb11b6de9050e5bd6)
  - [vLLM-HUST/llm-workloads-and-benchmarks · a359069](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/a359069f226ec5be62d2b3d0460736b0cc39a81c)
  - [vLLM-HUST/llm-workloads-and-benchmarks · PR &#35;877](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/pull/877)
  - [vLLM-HUST/llm-workloads-and-benchmarks · b93db9d](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/b93db9dab2c5f5d7bd11014b88e5ae3d6e0d6ac3)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 6143cb0](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/6143cb03dbc6d673974cc550a26e0ca52b0774c1)
  - [vLLM-HUST/llm-workloads-and-benchmarks · ebc72a4](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/ebc72a43b97a872cf174ef92e6d584895b5f628f)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 9937ef8](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/9937ef879fdf4f17eee1c5af67627d1262e5f46a)
  - [vLLM-HUST/llm-workloads-and-benchmarks · ed5e36f](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/ed5e36f9e4cc23d789183d6d472031cc2e1e0c1e)
  - [vLLM-HUST/llm-workloads-and-benchmarks · abf471e](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/abf471e658b9726070eae19debd5261ed423f1a6)
  - [vLLM-HUST/llm-workloads-and-benchmarks · af682ab](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/af682ab31e71b5a03519ec5e927f35365ffbfb6a)
- **12月30日** 提交 Bio-vLLM 离线交付核算和文本嵌入评测，核对超时、重试与向量质量。两版 Python 下四次离线复算的输出逐字节一致。核对迁移前后的测试范围，将用例收集检查接入 CPU 持续集成。
  - [vLLM-HUST/llm-workloads-and-benchmarks · PR &#35;910](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/pull/910)
  - [vLLM-HUST/llm-workloads-and-benchmarks · b367ca5](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/b367ca51269ec410793c645eba6f31f7c2f19eba)
  - [vLLM-HUST/llm-workloads-and-benchmarks · ddb4fba](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/ddb4fba40cb0da05d1c751ccf2b1d7adaf79fef4)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 22f973d](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/22f973d8e81b212ebd01f2d5d74d76c4d3666e29)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 715d041](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/715d0410dab37ca3d8283f0c86cc61300e918704)
  - [vLLM-HUST/llm-workloads-and-benchmarks · 68c5ca4](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/68c5ca46f77eed4de98147c248978ae6e21870c7)
  - [vLLM-HUST/llm-workloads-and-benchmarks · d5890bf](https://github.com/vLLM-HUST/llm-workloads-and-benchmarks/commit/d5890bf08a1689e46b4e40aebb31359c69f09ff6)
