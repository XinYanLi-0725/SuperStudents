# SuperStudents

[打开团队概览](https://lab.sage.org.ai/SuperStudents/) · [简历状态](https://lab.sage.org.ai/SuperStudents/resumes/) · [填写指南](https://lab.sage.org.ai/SuperStudents/guide/) · [AI 记录规则](AGENT.md)

IntelliStream 团队的公开工作记录。首页默认显示每位成员本周在做什么，可以按成员名、项目或工作内容搜索。点击成员可查看本周、本月以及本月往期周报，每个工作条目可直接跳转到对应的 commit 或 PR。

## 成员第一次使用

准备 Git 和 Node.js 24，无需安装项目依赖。

```sh
git clone https://github.com/intellistream/SuperStudents.git
cd SuperStudents
node scripts/report.mjs whoami
```

如果没有匹配到自己，将 `LOGIN` 换成 GitHub 登录名，在该仓库内设置一次。

```sh
git config --local superstudents.login LOGIN
```

在支持仓库指令的 AI 客户端中打开项目。Codex 通过 [AGENTS.md](AGENTS.md) 读取 [AGENT.md](AGENT.md)，Claude Code 通过 [CLAUDE.md](CLAUDE.md) 读取相同规则。仓库内置 [student-report](.agents/skills/student-report/SKILL.md)，不用全局安装。Git 的 clone 和 pull 本身不会启动模型。需要手动触发时可直接发送下面这句话。

> 请用 $student-report 更新我的本周一句话、周报和月报，附上对应的提交链接。

也可补充已经确认能公开的测试、文档、讨论和实验进展。核对个人报告后再提交分支并发起 PR。没有上游写权限时，从个人 fork 提交 PR。合入 `main` 后，GitHub Actions 自动更新站点。

## 记录和核对

```sh
node scripts/report.mjs draft LOGIN
# 检查 .local/LOGIN.sources.json，编辑 .local/LOGIN.draft.json
node scripts/report.mjs save LOGIN
node scripts/check.mjs
git diff -- data/LOGIN/report.json
```

- 脚本先检查本仓库配置，再检查已登录的 GitHub CLI，最后尝试 Git 用户名。命令行的 `LOGIN` 仅可指定已登记的成员。新增成员时在 `data/登录名/` 建立独立的 `profile.json` 和 `report.json`，可参考现有目录。
- 搜集范围是本人本月的公开提交及本人发起、当月更新的公开 PR。还会检查未合入的 PR 分支。按作者日期分周，排除合并提交和本站记录，提交按 SHA 去重。GitHub 搜索可能有延迟或上限，工作概述需核对。站点统计报告中关联的提交，PR 不重复计数。明细中的方格在周视图代表一天，在月视图代表一周。
- 公共 API 限流时可以使用已登录的 `gh` 或本地配置的只读 `GH_TOKEN`。也可以用 `node scripts/report.mjs draft LOGIN --offline`，根据本人确认的公开材料更新。不要提交密钥、私有仓库信息、原始对话或不宜公开的联系方式。
- 草稿和候选数据存于被 Git 忽略的 `.local/`。二次生成保留未提交草稿。如果源文件已变化，先将草稿复制到安全位置，重新生成草稿并合并有效条目。检查通过后数据写入 `data/LOGIN/report.json`。没有内容变更时不会刷新报告时间。
- `weeks` 每周一条，`start` 是该周在本月的首日。`monthly` 按成果归纳本月至今的内容。二者都包含 `summary` 和 `items`，每项用 `refs` 指向同文件 `evidence` 中的编号。本人说明的非代码工作可以没有链接，缺乏依据时保持待更新。示例见 [Skill](.agents/skills/student-report/SKILL.md)。

## 关联简历

将下列参数换成本人的登录名、公开简历仓库和展示网址。最后一项可省略，默认打开仓库首页。

```sh
node scripts/refresh.mjs resume LOGIN owner/repo https://example.org/cv
```

核对并提交 `data/LOGIN/profile.json`。未关联时保留 `"resume": null`。站点依据仓库的 `pushed_at` 计算更新时间。按北京时间比较日历日期，超过六个自然月标红。遇到短月取月末，例如 8 月 31 日推送的简历，次年 2 月末仍正常，3 月 1 日开始提醒。读取失败时保留已知时间并注明暂时无法核实。

## 时间与发布

- 按北京时间统计，周一开始新一周。月初从 1 日重新计数，月末的周报截止到当月最后一天。同月内此前的周报保留在个人页下方，默认收起。
- 浏览器按日期切换，跨月后立即隐藏旧内容。主分支更新、手动发布及每天北京时间 00:17 的 [Pages 工作流](.github/workflows/pages.yml) 会核对简历，并清空上一月工作数据。GitHub 定时任务可能延迟，必要时可从 Actions 运行 Publish SuperStudents。
- 清空范围是当前分支的数据文件和新发布的网页，既有 Git 历史仍可追溯。未处理的本地草稿不会被远程任务删除。
- `pull_request` 只运行校验与测试。正式发布仅在上游 `main` 执行。Pages 使用 GitHub Actions 构建方式。写回日期和月初清理需要工作流能向 `main` 推送数据变更。

## 本地开发

```sh
node scripts/serve.mjs
# 浏览器打开 http://127.0.0.1:4173/SuperStudents/
```

开发服务器监听 `site/` 和 `data/`。发布前运行以下检查。

```sh
node --test
node scripts/check.mjs
node scripts/build.mjs
```

构建产物在 `dist/`，只有静态页面、前端资源和当月数据。图标与字体许可见 [NOTICE](site/NOTICE.txt)。
