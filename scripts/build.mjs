import {cpSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {file, team} from './data.mjs';
import {currentReport, today} from '../site/calendar.mjs';

function html(route, title, members) {
  const base = route ? '../'.repeat(route.split('/').length) : './';
  const links = members.map(m => '<a href="' + base + 'members/' + m.login + '/">' + m.login + '</a>').join(' · ');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' https://avatars.githubusercontent.com; base-uri 'none'; object-src 'none'; form-action 'none'">
  <meta name="referrer" content="no-referrer">
  <title>${title} · SuperStudents</title>
  <meta name="description" content="IntelliStream 团队的本周工作、当月进展、GitHub 提交和简历状态。">
  <link rel="icon" href="${base}static/mark.svg" type="image/svg+xml">
  <script src="${base}static/theme.js"></script>
  <link rel="stylesheet" href="${base}static/style.css">
  <link rel="modulepreload" href="${base}static/data.mjs">
  <link rel="modulepreload" href="${base}static/calendar.mjs">
  <link rel="modulepreload" href="${base}static/views.mjs">
  <script type="module" src="${base}static/app.mjs"></script>
</head>
<body data-route="${route}" data-base="${base}">
  <a class="skip-link" href="#main">跳到主要内容</a>
  <header id="header"></header>
  <main class="wrap" id="main">
    <h1>${title}</h1>
    <noscript>请启用 JavaScript 以查看实时周期和工作记录。</noscript>
    <p>${links}</p>
  </main>
  <footer class="wrap" id="footer"></footer>
</body>
</html>\n`;
}

export function build(day = today()) {
  const members = team(day).map(m => ({...m, report: currentReport(m.report, day)}));
  const out = file('dist');
  rmSync(out, {recursive: true, force: true});
  cpSync(file('site'), file('dist', 'static'), {recursive: true});
  writeFileSync(file('dist', 'static', 'data.mjs'), 'export default ' + JSON.stringify(members) + ';\n');
  const routes = [['','团队概览'], ['resumes','简历状态'], ['guide','使用指南'],
    ...members.map(m => ['members/' + m.login, m.login + ' 的工作记录'])];
  for (const [route, title] of routes) {
    mkdirSync(file('dist', route), {recursive:true});
    writeFileSync(file('dist', route, 'index.html'), html(route, title, members));
  }
  writeFileSync(file('dist', '.nojekyll'), '');
  console.log('dist · ' + routes.length + ' 个页面 · ' + day);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) build();
