# SuperStudents

开始会话时读取根目录 [AGENT.md](AGENT.md)，按其中的身份识别和记录规则工作。进入成员的工作记录流程时自动使用 [student-report](.agents/skills/student-report/SKILL.md)。

维护网站时，源文件在 `site/`，数据在 `data/<GitHub 登录名>/`。不要直接修改生成目录 `dist/`。改动后运行 `node --test`、`node scripts/check.mjs` 和 `node scripts/build.mjs`。
