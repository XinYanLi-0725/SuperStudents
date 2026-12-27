import {weekOf, elapsedWeeks, today, resumeState, shift} from './calendar.mjs';

export const repo = 'https://github.com/intellistream/SuperStudents';
const base = typeof document === 'undefined' ? './' : document.body.dataset.base;
const version = new URL(import.meta.url).search;
const symbols = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const esc = value => String(value).replace(/[&<>"']/g, ch => symbols[ch]);
export const icon = (name, size = 18) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="${base}static/icons.svg${version}#${name}"/></svg>`;
const external = (url, label, cls = '', title = '') =>
  `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer"${title ? ' title="' + esc(title) + '"' : ''}>${label}</a>`;
const memberUrl = m => base + 'members/' + m.login + '/';
const dayShort = d => d.slice(5).replace('-', '.');
const dayLong = d => Number(d.slice(5,7)) + '月' + Number(d.slice(-2)) + '日';
const monthLong = d => d.slice(0,4) + '年' + Number(d.slice(5,7)) + '月';
const weekLabel = w => w.start === w.end ? dayLong(w.start) : dayLong(w.start) + ' – ' + dayLong(w.end);
const asRepo = item => item.url.split('/').slice(3,5).join('/');
const isCommit = item => item.url.includes('/commit/');
const github = (m, label) => external('https://github.com/' + m.login,
  icon('Github',16) + label + icon('ArrowUpRight',14), 'github-link');

export function header(route, overdue) {
  const nav = (url, name, label) => {
    const active = route === url || (!url && route.startsWith('members/'));
    const badge = url === 'resumes' && overdue ? '<b class="alert-count">' + overdue + '</b>' : '';
    return `<a href="${base}${url ? url + '/' : ''}" ${active ? 'aria-current="page"' : ''}>
      ${icon(name,17)}${label}${badge}</a>`;
  };
  return `<div class="wrap nav-wrap">
    <a class="brand" href="${base}"><img src="${base}static/mark.svg${version}" width="36" height="36" alt="">SuperStudents</a>
    <nav aria-label="主导航">${nav('','LayoutDashboard','团队概览')}${nav('resumes','FileUser','简历状态')}${nav('guide','BookOpen','使用指南')}</nav>
    <div class="nav-tools">
      ${external(repo, icon('Github',20) + '<span>GitHub</span>' + icon('ArrowUpRight',14), 'repo-link','打开项目仓库')}
      <span class="divider"></span>
      <button id="theme" class="icon-btn" aria-label="切换深浅主题" title="切换深浅主题">${icon('Moon',19)}${icon('Sun',20)}</button>
    </div></div>`;
}

export function footer() {
  return `<span>IntelliStream <span class="dot-sep">·</span> SuperStudents</span>
    <span>按北京时间统计 <span class="dot-sep">·</span> ${external(repo + '/tree/main/data', '查看数据来源 ' + icon('ArrowUpRight',13))}</span>`;
}

function avatar(m, large = false) {
  const size = large ? 72 : 42;
  return `<span class="avatar ${large ? 'large' : ''}" aria-hidden="true">
    <span>${esc(m.login.slice(0,2).toUpperCase())}</span>
    <img alt="" width="${size}" height="${size}" src="https://avatars.githubusercontent.com/u/${m.id}?s=${size*2}&amp;v=4">
  </span>`;
}
function identity(m, link = false) {
  const inner = avatar(m) + '<strong>' + esc(m.login) + '</strong>';
  return link ? `<a class="identity" href="${memberUrl(m)}">${inner}</a>` : `<span class="identity">${inner}</span>`;
}

const resumeLabels = {missing: '待关联', fresh: '正常', overdue: '超过半年', unknown: '待核实'};
function status(m, day) {
  const state = resumeState(m.resume, day);
  const symbol = {missing:'Link2', fresh:'CircleCheck', overdue:'TriangleAlert', unknown:'CircleAlert'}[state];
  const date = m.resume?.pushedAt ? '上次推送 ' + today(m.resume.pushedAt) : resumeLabels[state];
  return `<span class="badge ${state}" title="${date}">${icon(symbol,14)}${resumeLabels[state]}</span>`;
}

export function overviewData(team, day, monthly = false) {
  const {start} = weekOf(day);
  return team.map(m => {
    const block = monthly ? m.report.monthly : m.report.weeks.find(w => w.start === start);
    const sources = Object.values(m.report.evidence).filter(r => r.date <= day && (monthly || r.date >= start));
    const commits = sources.filter(isCommit);
    const repos = [...new Set(sources.map(asRepo))];
    const previous = !monthly && !block && m.report.weeks.filter(w => w.start < start)
      .sort((a,b)=>b.start.localeCompare(a.start))[0];
    const keywords = [m.login, block?.summary, previous?.summary, ...(block?.items.map(item=>item.text) ?? []), ...repos];
    return {m, block, commits, repos, previous, keywords: keywords.join(' ').toLowerCase()};
  }).sort((a,b) => Number(!!b.block) - Number(!!a.block));
}

export function dateRange(day, mode) {
  const span = mode === 'month' ? {start: day.slice(0,8)+'01', end: day} : weekOf(day);
  return day.slice(0,4)+'年'+weekLabel(span);
}
function banner(team, day, mode) {
  const week = overviewData(team, day);
  const month = overviewData(team, day, true);
  const total = rows => new Set(rows.flatMap(row => row.commits.map(c=>c.url))).size;
  const stat = (symbol, title, value) => `<div class="stat"><div>${icon(symbol,16)}${title}</div><strong>${value}</strong></div>`;
  return `<section class="banner" aria-labelledby="headline">
    <img class="flight" src="${base}static/flight.svg${version}" alt="">
    <div class="hero-head"><h1 id="headline">团队概览</h1>
      <span class="range">${icon('CalendarDays',16)}<span id="date-range">${dateRange(day,mode)}</span></span>
    </div>
    <div class="metrics">
      ${stat('UsersRound','团队成员',team.length)}
      ${stat('CalendarCheck','本周更新',week.filter(v=>v.block).length)}
      ${stat('GitCommitHorizontal','本周提交',total(week))}
      ${stat('Layers','本月提交',total(month))}
    </div>
  </section>`;
}

export function overview(team, day, mode) {
  const tab = (id, label) => `<button data-mode="${id}" aria-pressed="${mode===id}">${label}</button>`;
  return banner(team, day, mode) + `<section class="directory" aria-label="成员动态">
    <div class="toolbar">
      <div class="tabs" role="group" aria-label="工作周期">${tab('week','本周工作')}${tab('month','本月工作')}</div>
      <div class="controls">
        <label class="search">${icon('Search',17)}<input id="search" type="search" autocomplete="off" aria-label="搜索成员或工作内容" placeholder="搜索成员或工作内容"><kbd>/</kbd></label>
        <label class="filter">${icon('SlidersHorizontal',16)}
          <select id="filter" aria-label="按更新状态筛选">
            <option value="all">全部成员</option><option value="ready">已更新</option><option value="waiting">待更新</option>
          </select>${icon('ChevronDown',14)}</label>
      </div>
    </div>
    <div class="panel list" id="list"></div><p class="sr" aria-live="polite" id="count"></p>
  </section>`;
}

function activity(commits, day, monthly) {
  const week = weekOf(day);
  const spans = monthly ? elapsedWeeks(day).reverse() : [];
  if (!monthly) for (let d=week.start; d<=week.end; d=shift(d,1)) spans.push({start:d, end:d});
  const blocks = spans.map(({start,end}) => {
    const count = commits.filter(c => c.date>=start && c.date<=end).length;
    const period = start===end ? dayLong(start) : dayLong(start)+' – '+dayLong(end);
    const level = count > 5 ? 4 : count > 2 ? 3 : count > 1 ? 2 : count;
    return `<i class="level-${level}${start > day ? ' future' : ''}" title="${period} · ${count} 次提交"></i>`;
  }).join('');
  return `<span class="activity"><span class="calendar-strip" aria-hidden="true">${blocks}</span>
    <b>${commits.length}</b><span class="sr"> 次提交</span></span>`;
}

export function directory(team, day, {mode, query, filter}) {
  const monthly = mode === 'month', when = monthly ? '本月' : '本周';
  const rows = overviewData(team, day, monthly).filter(({block,keywords}) =>
    (filter === 'all' || (filter === 'ready') === Boolean(block)) &&
    keywords.includes(query.toLowerCase().trim().replace(/^@/,'')));
  const html = `<div class="row column-head" aria-hidden="true">
    <span>成员 <b>${rows.length}</b></span><span>${when}工作</span>
    <span title="${monthly ? '每格表示一周' : '每格表示一天'}，颜色越深表示关联提交越多">关联提交</span><span>简历状态</span><span></span>
  </div>` + (rows.length ? rows.map(({m,block,commits,repos,previous}) => {
    const names = repos.map(r=>r.split('/')[1]);
    const meta = names.length ? `<span class="project" title="${esc(repos.join(' · '))}">${icon('FolderGit2',14)}
      <span>${esc(names[0])}</span>${names.length>1 ? ' +' + (names.length-1) : ''}</span>` : '';
    const latest = previous ? `<span class="last-week">${dayShort(previous.start)} – ${dayShort(weekOf(previous.start).end)} · ${esc(previous.summary)}</span>` : '';
    const summary = block ? '<span>' + esc(block.summary) + '</span>' + meta :
      `<span class="waiting">${icon('CircleDashed',15)}${when}待更新</span>${latest}`;
    return `<a class="row student" href="${memberUrl(m)}${monthly ? '#month' : ''}">
      ${identity(m)}<span class="topic">${summary}</span>
      ${activity(commits, day, monthly)}${status(m,day)}${icon('ChevronRight',18)}</a>`;
  }).join('') : `<div class="empty-search">${icon('Search',26)}<strong>没有找到符合条件的成员</strong><button id="clear">清空筛选</button></div>`);
  return {html, count:rows.length};
}

function evidenceLink(source) {
  const id = source.url.split('/').at(-1);
  const commit = isCommit(source), pr = source.url.includes('/pull/');
  const label = commit ? id.slice(0,7) : (pr ? 'PR #' : 'Issue #') + id;
  const title = asRepo(source) + ' · ' + source.date + ' · ' + source.title;
  return external(source.url, icon(commit ? 'GitCommitHorizontal' : pr ? 'GitPullRequest' : 'CircleDot',15) +
    esc(label) + '<span class="sr"> ' + esc(title) + '</span>', 'ref', title);
}
function refs(keys, report) {
  if (!keys.length) return '';
  const links = keys.map(key => evidenceLink(report.evidence[key]));
  const extra = links.length > 3 ? `<details class="more-refs"><summary>
    <span class="closed">+${links.length-2} 条</span><span class="opened">收起</span>${icon('ChevronDown',13)}</summary>
    <div class="refs">${links.slice(2).join('')}</div>
  </details>` : '';
  return '<div class="refs">' + (extra ? links.slice(0,2) : links).join('') + extra + '</div>';
}
function workItems(block, report) {
  return '<ul class="work-items">' + block.items.map(item =>
    `<li><p>${esc(item.text)}</p>${refs(item.refs,report)}</li>`).join('') + '</ul>';
}
function section(m, day, monthly) {
  const week = weekOf(day), id = monthly ? 'month' : 'week';
  const block = monthly ? m.report.monthly : m.report.weeks.find(w => w.start === week.start);
  const label = monthly ? '本月工作' : '本周工作';
  const period = monthly ? monthLong(day) : weekLabel(week);
  const count = Object.values(m.report.evidence).filter(r=>isCommit(r) && (monthly || r.date >= week.start)).length;
  const empty = `<div class="blank">${icon('NotebookPen',20)}<p>${label}待更新</p><a href="${base}guide/">填写指南 ${icon('ArrowRight',14)}</a></div>`;
  return `<section class="panel report ${id}" id="${id}" aria-labelledby="${id}-title">
    <div class="section-top"><h2 id="${id}-title"><span class="tile">${icon(monthly?'CalendarRange':'CalendarCheck',19)}</span>${label}</h2>
      <span class="period">${period}</span>${block ? '<span class="linked-count">'+icon('GitCommitHorizontal',17)+count+' 次提交</span>' : ''}
    </div>
    ${block ? '<p class="lead">'+esc(block.summary)+'</p>'+workItems(block,m.report) : empty}
  </section>`;
}

function history(m,day) {
  const weeks = m.report.weeks.filter(w=>w.start<weekOf(day).start).sort((a,b)=>b.start.localeCompare(a.start));
  const list = weeks.map(w=>`<details class="previous">
    <summary><span class="past-range">${dayShort(w.start)} – ${dayShort(weekOf(w.start).end)}</span>
      <span>${esc(w.summary)}</span>${icon('ChevronDown',18)}</summary>
    ${workItems(w,m.report)}</details>`).join('');
  return `<section class="panel archive" aria-labelledby="history-title">
    <div class="section-top"><h2 id="history-title"><span class="tile">${icon('History',19)}</span>本月往期周报</h2>
      ${weeks.length>1 ? '<button id="toggle-all">全部展开</button>' : ''}</div>
    ${list || '<p class="no-past">本月还没有往期周报。</p>'}
  </section>`;
}
function resumeLink(m) {
  if (!m.resume) return `<a class="text-link" href="${base}guide/?member=${m.login}#resume">关联简历 ${icon('ArrowRight',14)}</a>`;
  return external(m.resume.url, '查看简历 ' + icon('ArrowUpRight',15),'text-link');
}
function resumeDate(m,day) {
  const r=m.resume;
  if (!r) return '尚未关联仓库';
  const state = resumeState(r,day);
  const stamp = r.pushedAt ? today(r.pushedAt) : '';
  const text = stamp ? '上次推送 ' + stamp : '暂无推送日期';
  const warning = state === 'overdue' ? ' · 超过半年未更新' : '';
  return '<span class="stamp ' + state + '">' + text + warning +
    (r.unavailable ? ' · 暂时无法核实' : '') + '</span>';
}

export function memberPage(m, day) {
  const hasResume = m.resume !== null;
  return `<div class="reading">
    <a class="back" href="${base}">${icon('ArrowLeft',16)}团队概览</a>
    <section class="panel profile">
      <div class="who">${avatar(m,true)}<div><h1>${esc(m.login)}</h1>${github(m,'GitHub 主页')}</div></div>
      <div class="profile-cv">
        <div><strong>${icon('FileUser',18)}个人简历</strong>${status(m,day)}${resumeLink(m)}</div>
        ${hasResume ? '<div>'+external('https://github.com/'+m.resume.repo,esc(m.resume.repo)+icon('ArrowUpRight',13))+'</div><div>'+resumeDate(m,day)+'</div>' : ''}
      </div>
    </section>
    ${section(m, day, false)}${section(m, day, true)}${history(m,day)}
  </div>`;
}

export function resumes(team, day) {
  const rank = {overdue:0, unknown:1, missing:2, fresh:3};
  const sorted = [...team].sort((a,b)=>rank[resumeState(a.resume,day)]-rank[resumeState(b.resume,day)]);
  const rows = sorted.map(m=>{
    const r=m.resume;
    return `<div class="cv-row">
      ${identity(m,true)}
      <div class="cv-meta">${r ? external('https://github.com/'+r.repo, esc(r.repo) + icon('ArrowUpRight',14)) : ''}
        <div>${resumeDate(m,day)}</div></div>
      ${status(m,day)}${resumeLink(m)}</div>`;
  }).join('');
  return `<div class="page-title"><h1>简历状态</h1>
    <p>以简历仓库最后一次推送为准，超过六个自然月标红提醒。</p></div>
    <section class="panel cv-list" aria-label="个人简历">
      <div class="column-head cv-row"><span>成员</span><span>简历仓库与更新时间</span><span>状态</span><span>个人简历</span></div>
      ${rows}
    </section>`;
}


function snippet(code) {
  return `<div class="snippet"><pre><code>${esc(code)}</code></pre>
    <button data-copy aria-label="复制内容" title="复制">${icon('Copy',16)}</button></div>`;
}
export function guide(team, requested) {
  const login = team.find(m=>m.login === requested)?.login || '<GitHub登录名>';
  return `<div class="reading guide">
    <div class="page-title"><h1>使用指南</h1><p>每人维护自己的工作记录。合入 main 后，页面自动发布。</p></div>
    <section class="panel">
      <h2>${icon('SquareTerminal',21)}首次使用</h2>
      <p>在安装了 Git 和 Node.js 24 的电脑上克隆仓库，用支持 AGENTS.md 的 AI 打开项目目录。</p>
      ${snippet('git clone '+repo+'.git\ncd SuperStudents\nnode scripts/report.mjs whoami')}
      <p>如果未匹配到本人，把下面的用户名换成你的 GitHub 登录名。设置只对当前仓库生效。</p>
      ${snippet('git config --local superstudents.login '+ login)}
    </section>
    <section class="panel">
      <h2>${icon('NotebookPen',21)}更新工作记录</h2>
      <p>AI 会按仓库说明读取本月公开提交和 PR，生成周报与月报。普通 Git 拉取本身不会启动 AI。也可以直接在项目对话中发送下面的指令。</p>
      ${snippet('请用 $student-report 更新我的本周一句话、周报和月报，附上对应的提交链接。')}
      <p>可以补充已确认能公开的实验、调研和协作内容。核对个人报告后，通过分支和 PR 提交。请勿把未公开项目、个人联系方式或令牌写入报告。</p>
      <p>按北京时间每周一开始新一周，每月 1 日清空上月记录。月初的第一周从 1 日开始。本月此前的周报可在个人页底部展开。</p>
      ${external(repo+'/blob/main/AGENT.md','查看 AI 记录规则 '+icon('ArrowUpRight',15),'text-link')}
    </section>
    <section class="panel" id="resume">
      <h2>${icon('FileUser',21)}关联个人简历</h2>
      <p>把用户名、公开仓库和简历网址替换成自己的信息。省略网址时默认打开仓库首页。</p>
      ${snippet('node scripts/refresh.mjs resume '+login+' owner/repo https://example.org/cv')}
      <p>命令会核实公开仓库并写入个人资料。提交该文件后，网站每天核对仓库上次推送时间。超过六个自然月会标红，未关联的简历保留“待关联”。</p>
    </section>
  </div>`;
}
