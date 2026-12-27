import {mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {file, team} from './data.mjs';
import {previousSnapshot} from './archive.mjs';
import {currentReport, today} from '../site/calendar.mjs';

function html(route, title, members, version, snapshot) {
  const base = route ? '../'.repeat(route.split('/').length) : './';
  // Only this member's page gets the previous month. Escape script terminators
  // even though the element contains inert JSON, never executable JavaScript.
  const prior = snapshot ? '<script id="snapshot" type="application/json">' +
    JSON.stringify(snapshot).replaceAll('<','\\u003c') + '</script>' : '';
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
  <meta name="description" content="IntelliStream 团队成员的本周工作、每日记录和个人简历。">
  <link rel="icon" href="${base}static/mark.svg${version}" type="image/svg+xml">
  <script src="${base}static/theme.js${version}"></script>
  <link rel="stylesheet" href="${base}static/style.css${version}">
  <link rel="modulepreload" href="${base}static/data.mjs${version}">
  <link rel="modulepreload" href="${base}static/calendar.mjs${version}">
  <link rel="modulepreload" href="${base}static/views.mjs${version}">
  <link rel="modulepreload" href="${base}static/report.mjs${version}">
  <script type="module" src="${base}static/app.mjs${version}"></script>
</head>
<body data-route="${route}" data-base="${base}">
  ${prior}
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

// Pages and the lab CDN cache HTML and assets for different lengths of time.
// Keep the previous URLs usable while giving a new build a consistent cache key.
function writeAssets(members) {
  const data = 'export default ' + JSON.stringify(members) + ';\n';
  const digest = createHash('sha256').update(data);
  const assets = readdirSync(file('site')).sort().map(name => {
    const content = readFileSync(file('site',name));
    digest.update(name).update(content);
    return [name, content];
  });
  const version = '?v=' + digest.digest('hex').slice(0,12);
  mkdirSync(file('dist','static'),{recursive:true});
  for (const [name,content] of assets) {
    const output = name.endsWith('.mjs')
      ? content.toString().replace(/(\bfrom\s+['"]\.\/[\w.-]+\.mjs)(?=['"])/g,'$1' + version)
      : content;
    writeFileSync(file('dist','static',name),output);
  }
  writeFileSync(file('dist','static','data.mjs'),data);
  return version;
}

export function build(day = today()) {
  const raw=team(day);
  const snapshots=new Map(raw.map(m=>['members/'+m.login,previousSnapshot(m,day)]));
  const members = raw.map(m => ({...m, report: currentReport(m.report, day)}));
  const out = file('dist');
  rmSync(out, {recursive: true, force: true});
  const version = writeAssets(members);
  const routes = [['','团队概览'], ['resumes','简历状态'], ['guide','使用指南'],
    ...members.map(m => ['members/' + m.login, m.login + ' 的工作记录'])];
  for (const [route, title] of routes) {
    mkdirSync(file('dist', route), {recursive:true});
    writeFileSync(file('dist', route, 'index.html'), html(route, title, members, version, snapshots.get(route)));
  }
  writeFileSync(file('dist', '.nojekyll'), '');
  console.log('dist · ' + routes.length + ' 个页面 · ' + day);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) build();
