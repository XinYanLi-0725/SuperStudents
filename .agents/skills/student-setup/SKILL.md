---
name: student-setup
description: 首次拉取 SuperStudents、切换本人账号、修改本地周报和简历提醒或暂存个人简历地址时使用。仅做本地配置与核验，不读取贡献、不写报告或简历、不发布。访客、开发站点和只读浏览不触发。
---

# 帮同学认领自己的本地工作区

先读 [AGENT.md](../../../AGENT.md)。在仓库根目录运行 `node scripts/setup.mjs --status`。这个命令只读取名单和本地 Git 设置，无需 GitHub 登录或令牌。若没有 Git 或 Node.js 24，说明本机缺少哪项。提醒出现不代表同意任何配置。

1. 已配置时复用原设置。首次配置时，把 `members` 中的登录名列给本人选择。可把 `suggested` 当提示，不能据此直接绑定。用一句话问清是否保留每周补上周、每月回顾简历的提醒，个人简历仓库和公开网址可以暂时跳过。访客或不在名单的用户无需绑定，不替他人设置。
2. 让本人选定后，执行 `node scripts/setup.mjs --login LOGIN --weekly on --resume on`，两个提醒按选择分别改为 on 或 off。有个人简历仓库时可附加 `--repo LOGIN/REPO --url HTTPS地址`，网址可省略。清除本地关联用 `--repo none`。不会改动公开个人资料。只有本人明确要切换本地账号时才可加 `--switch`。不要更改全局 Git、作者姓名、凭据或远端。
3. 再读一次 `--status`，向本人简述实际生效的账号、两个提醒和简历仓库。提醒需本人信任项目并检查 Codex 的两个 Hook，可用 `/hooks` 核对。如需手工配置，可直接在终端运行 `node scripts/setup.mjs`。首次配置至此结束，不自动采集或生成任何报告和简历。
4. 还没有简历时，可以告知本人日后在 [ResumeTemplate](https://github.com/intellistream/ResumeTemplate) 用 `resume-setup` 建立自己的空白副本。本人另行要求公开个人简历关联时，先核对网址确实指向本人，再运行 `node scripts/refresh.mjs resume LOGIN --configured`。检查 `data/LOGIN/profile.json` 的差异，每次推送、开 PR 和合并均按 AGENT.md 单独取得授权。
