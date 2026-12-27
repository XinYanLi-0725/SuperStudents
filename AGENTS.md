# SuperStudents

开始会话时先读 [AGENT.md](AGENT.md)，遵守其中的身份识别、私有贡献分析和逐次授权规则。每次推送、创建 PR 前都要向本人展示本次范围，取得明确同意。成员记录使用 [student-report](.agents/skills/student-report/SKILL.md)。

维护站点时修改 `site/` 和 `data/<GitHub 登录名>/` 下的源文件，不直接编辑生成目录 `dist/`。交付前运行 `node --test`、`node scripts/check.mjs`、`node scripts/build.mjs`。本地预览用 `node scripts/serve.mjs`。
