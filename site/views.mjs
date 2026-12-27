import {weekOf, weekdayIndex, monthOf, previousMonth, today, resumeState} from './calendar.mjs';
import {activityByDay, monthWeeks, dayLong, monthLong, weekLabel, asRepo, esc, isCommit, sourceLabel, reportItems} from './report.mjs';

export const repo = 'https://github.com/intellistream/SuperStudents';
const base = typeof document === 'undefined' ? './' : document.body.dataset.base;
const version = new URL(import.meta.url).search;
export const icon = (name, size = 18) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="${base}static/icons.svg${version}#${name}"/></svg>`;
const external = (url, label, cls = '', title = '') =>
  `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer"${title ? ' title="' + esc(title) + '"' : ''}>${label}</a>`;
const memberUrl = m => base + 'members/' + m.login + '/';
const dayShort = d => d.slice(5).replace('-', '.');
const github = m => external('https://github.com/' + m.login,
  icon('Github',16) + '<span><span class="sr">'+esc(m.login)+' 的</span>GitHub 主页</span>' +
  icon('ArrowUpRight',14), 'github-link');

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

export function overviewData(team, day) {
  const {start} = weekOf(day);
  return team.map(m => {
    const block = m.report.weeks.find(w => w.start === start);
    const repos = Object.values(m.report.evidence).filter(r=>r.date>=start && r.date<=day).map(asRepo);
    const keywords = [m.login, block?.summary, ...(block?.items.map(item=>item.text) ?? []), ...repos];
    return {m, block, keywords:keywords.join(' ').toLowerCase()};
  });
}

export function dateRange(day) {
  return day.slice(0,4)+'年'+weekLabel(weekOf(day));
}
export function overview(team, day) {
  return `<section class="banner" aria-labelledby="headline">
    <img class="flight" src="${base}static/flight.svg${version}" alt="">
    <h1 id="headline">本周工作</h1>
    <div class="hero-meta"><span>${icon('CalendarDays',17)}${dateRange(day)}</span>
      <span>${icon('UsersRound',17)}${team.length} 位成员</span></div>
  </section>
  <section class="directory" aria-label="成员动态">
    <div class="toolbar">
      <div class="month-key"><h2>${Number(day.slice(5,7))} 月活动</h2>
        <span><i class="marker"></i>点击绿色日期查看当天工作</span>
      </div>
      <div class="controls">
        <label class="search">${icon('Search',17)}<input id="search" type="search" autocomplete="off" aria-label="搜索成员或本周工作" placeholder="搜索成员或本周工作"><kbd>/</kbd></label>
        <label class="filter">${icon('SlidersHorizontal',16)}
          <select id="filter" aria-label="按本周更新状态筛选">
            <option value="all">全部成员</option><option value="ready">已更新</option><option value="waiting">待更新</option>
          </select>${icon('ChevronDown',14)}</label>
      </div>
    </div>
    <div class="panel list" id="list"></div><p class="sr" aria-live="polite" id="count"></p>
  </section>`;
}

const weekdays = [...'一二三四五六日'];
const weekLabels = '<div class="week-labels" aria-hidden="true">' +
  weekdays.map(label=>'<span>'+label+'</span>').join('') + '</div>';

function monthCalendar(weeks, day, m) {
  const activity = activityByDay(m.report,day);
  function cell(date, column) {
    if (!date) return '<span aria-hidden="true"></span>';
    const dateClass = date===day ? ' today' : date>day ? ' future' : '';
    const entry = activity.get(date);
    const text = '<span>'+Number(date.slice(-2))+'</span>';
    if (!entry) return `<span class="day${dateClass}" aria-hidden="true">${text}</span>`;
    const summary = entry.note || entry.links[0].title;
    const label = m.login+' · '+dayLong(date)+' 周'+weekdays[column]+' · '+summary;
    return `<button class="day recorded${dateClass}" data-date="${date}" data-login="${m.login}"
      aria-haspopup="dialog" aria-label="${esc(label)}" data-note="${esc(summary)}">${text}</button>`;
  }
  const lines = weeks.map(week=>'<div class="calendar-week">'+week.map(cell).join('')+'</div>');
  return `<div class="month-calendar" role="group" aria-label="${esc(m.login)} · ${monthLong(day)}每日记录">
    ${weekLabels}${lines.join('')}
  </div>`;
}

export function directory(team, day, {query='',filter='all'}={}) {
  const weeks = monthWeeks(monthOf(day));
  const rows = overviewData(team, day).filter(({block,keywords}) =>
    (filter === 'all' || (filter === 'ready') === Boolean(block)) &&
    keywords.includes(query.toLowerCase().trim().replace(/^@/,'')));
  const html = `<div class="row column-head" aria-hidden="true">
    <span>成员 <b>${rows.length}</b></span><span>本周进展</span>${weekLabels}
  </div>` + (rows.length ? rows.map(({m,block}) => {
    const summary = block ? esc(block.summary) : '<span class="waiting">本周暂无记录</span>';
    const warning = resumeState(m.resume,day)==='overdue' ? status(m,day) : '';
    return `<article class="row student">
      <div class="bio">
        <a class="student-link" href="${memberUrl(m)}" title="查看 ${esc(m.login)} 的周报和月报">
          ${avatar(m)}<span class="name"><strong>${esc(m.login)}</strong>${icon('ChevronRight',15)}</span>
        </a>
        ${github(m)}${warning}
      </div>
      <p class="topic">${summary}</p>
      ${monthCalendar(weeks,day,m)}
    </article>`;
  }).join('') : `<div class="empty-search">${icon('Search',26)}<strong>没有找到符合条件的成员</strong><button id="clear">清空筛选</button></div>`);
  return {html,count:rows.length};
}

function sourceTitle(link) {
  return asRepo(link) + ' · ' + link.date + ' · ' + sourceLabel(link) + ' · ' + link.title;
}
function sourceList(links) {
  const html=links.map(link=>{
    const symbol = isCommit(link) ? 'GitCommitHorizontal' : link.url.includes('/pull/') ? 'GitPullRequest' : 'CircleDot';
    const title = link.private ? '私有仓库记录 · 需访问权限' : link.title;
    const subtitle = dayShort(link.date)+' · '+asRepo(link)+' · '+sourceLabel(link);
    return external(link.url,icon(symbol,17)+'<span>'+esc(title)+'<small>'+esc(subtitle)+'</small></span>'+
      icon('ArrowUpRight',15),'source',sourceTitle(link));
  }).join('');
  return '<div class="sources">'+html+'</div>';
}

export function dayDetail(m, day, selected) {
  const entries=activityByDay(m.report,day);
  const entry=entries.get(selected);
  if (!entry) return '';
  const dates=[...entries.keys()], index=dates.indexOf(selected);
  const weekDay=weekdays[weekdayIndex(selected)];
  const move = (date,label,prev)=>`<button ${date ? 'data-move="'+date+'"' : 'disabled'}>
    ${prev ? icon('ArrowLeft',15) : ''}${label}${prev ? '' : icon('ArrowRight',15)}
  </button>`;
  return `<div class="dialog-head">${identity(m,true)}
      <button class="icon-btn close" data-close aria-label="关闭窗口">${icon('X',20)}</button></div>
    <div class="dialog-body">
      <h2 id="dialog-title">${dayLong(selected)} · 工作记录<span>周${weekDay}</span></h2>
      ${entry.note ? '<p class="day-note">'+esc(entry.note)+'</p>' : ''}
      ${entry.links.length ? sourceList(entry.links) : ''}
    </div><div class="dialog-bottom">
      ${move(dates[index-1],'上一条',true)}
      <a class="text-link" href="${memberUrl(m)}">个人页 ${icon('ArrowUpRight',14)}</a>
      ${move(dates[index+1],'下一条',false)}
    </div>`;
}

function workItems(block, report) {
  return '<ul class="work-items">' + reportItems(block,report).map(({text,links})=>{
    const label=esc(text);
    if (!links.length) return '<li><p>'+label+'</p></li>';
    if (links.length===1) {
      const single=links[0];
      const hint = single.private ? '<span class="locked">需权限</span>' : '';
      return '<li>'+external(single.url,label+' '+hint+icon('ArrowUpRight',15),'direct-work',sourceTitle(single))+'</li>';
    }
    return `<li><details class="work-links">
      <summary><span>${label}</span> <span class="link-total">${icon('Link2',15)}${links.length} 条链接 ${icon('ChevronDown',13)}</span></summary>
      ${sourceList(links)}
    </details></li>`;
  }).join('')+'</ul>';
}
function copyButton(key,compact=false) {
  const label=key==='month' ? '复制月报' : '复制周报';
  const accessible=compact ? '复制 '+weekLabel(weekOf(key))+' 周报' : label;
  return `<button class="copy-report${compact ? ' compact' : ''}" data-report="${key}"
    aria-label="${accessible}" title="${accessible}（含全部链接）">${icon('Copy',15)}<span>${label}</span></button>`;
}
function section(m, day, monthly, archived=false) {
  const week = weekOf(day), id = monthly ? 'month' : 'week';
  const block = monthly ? m.report.monthly : m.report.weeks.find(w => w.start === week.start);
  const label = archived ? '上月工作' : monthly ? '本月工作' : '本周工作';
  const period = monthly ? monthLong(m.report.month) : weekLabel(week);
  const empty = `<div class="blank">${icon('NotebookPen',20)}<p>${label}待更新</p><a href="${base}guide/">填写指南 ${icon('ArrowRight',14)}</a></div>`;
  return `<section class="panel report ${id}" id="${id}" aria-labelledby="${id}-title">
    <div class="section-top"><h2 id="${id}-title"><span class="tile">${icon(monthly?'CalendarRange':'CalendarCheck',19)}</span>${label}</h2>
      <span class="period">${period}</span>${block ? copyButton(monthly?'month':week.start) : ''}
    </div>
    ${block ? '<p class="lead">'+esc(block.summary)+'</p>'+workItems(block,m.report) : empty}
  </section>`;
}

function history(m,day,archived=false) {
  const weeks = m.report.weeks.filter(w=>w.start<weekOf(day).start).sort((a,b)=>b.start.localeCompare(a.start));
  const list = weeks.map(w=>`<div class="past-row"><details class="previous">
    <summary><span class="past-range">${dayShort(w.start)} – ${dayShort(weekOf(w.start).end)}</span>
      <span>${w.supplement?'补记 · ':''}${esc(w.summary)}</span>${icon('ChevronDown',18)}</summary>
    ${workItems(w,m.report)}</details>${copyButton(w.start,true)}</div>`).join('');
  return `<section class="panel archive" aria-labelledby="history-title">
    <div class="section-top"><h2 id="history-title"><span class="tile">${icon('History',19)}</span>${archived?'上月周报':'本月往期周报'}</h2>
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

function previousPage(m, day, unavailable) {
  const {report}=m;
  const entries=[...activityByDay(report,day).values()].reverse();
  if (unavailable || (!report.monthly && !report.weeks.length && !entries.length)) {
    const title=unavailable ? '这个月份不在最近两个月内' : monthLong(report.month)+'还没有工作记录';
    return `<section class="panel report empty-snapshot"><h2>${icon('History',20)}${title}</h2>
      <p>个人页可以翻看本月和上月。更早的记录保存在${external(repo+'/tree/main/archive','仓库归档 '+icon('ArrowUpRight',14),'text-link')}。</p></section>`;
  }
  const days=entries.map(({date,note,links})=>`<li><time datetime="${date}">${dayLong(date)}</time>
    <div>${note?'<p>'+esc(note)+'</p>':''}${links.length?`<details class="work-links"><summary>${links.length} 条链接 ${icon('ChevronDown',13)}</summary>${sourceList(links)}</details>`:''}</div></li>`).join('');
  return (report.monthly?section(m,day,true,true):'') +
    (report.weeks.length?history(m,day,true):'') +
    (days?`<section class="panel report"><h2><span class="tile">${icon('CalendarDays',19)}</span>每日记录</h2><ul class="snapshot-days">${days}</ul></section>`:'');
}

export function memberPage(m, day, view='current') {
  const hasResume = m.resume !== null;
  const previous=previousMonth(day);
  return `<div class="reading">
    <div class="member-tools">
      <a class="back" href="${base}">${icon('ArrowLeft',16)}团队概览</a>
      <div class="month-switch" role="group" aria-label="选择报告月份">
        <a href="${memberUrl(m)}" ${view==='current'?'aria-current="page"':''}>本月</a>
        <a href="${memberUrl(m)}?month=${previous}" ${view==='snapshot'?'aria-current="page"':''}>${icon('History',15)}上月快照<span> · ${Number(previous.slice(-2))} 月</span></a>
      </div>
    </div>
    <section class="panel profile">
      <div class="who">${avatar(m,true)}<div><h1>${esc(m.login)}</h1>${github(m)}</div></div>
      <div class="profile-cv">
        <div><strong>${icon('FileUser',18)}个人简历</strong>${status(m,day)}${resumeLink(m)}</div>
        ${hasResume ? '<div>'+external('https://github.com/'+m.resume.repo,esc(m.resume.repo)+icon('ArrowUpRight',13))+'</div><div>'+resumeDate(m,day)+'</div>' : ''}
      </div>
    </section>
    ${view==='current'?section(m,day,false)+section(m,day,true)+history(m,day):previousPage(m,day,view==='unavailable')}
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
    <div class="page-title"><h1>使用指南</h1><p>从这周解决的一个问题开始，和 Agent 一起整理周报、月报和简历里的项目经历。</p></div>
    <section class="panel">
      <h2>${icon('SquareTerminal',21)}首次使用</h2>
      <p>在安装了 Git 和 Node.js 24 的电脑上克隆仓库，用支持 AGENTS.md 的 AI 打开项目目录。</p>
      ${snippet('git clone '+repo+'.git\ncd SuperStudents\nnode scripts/report.mjs whoami')}
      <p>把下面的用户名换成你的 GitHub 登录名，方便 Agent 和每周提醒在本地认出你。设置只对当前仓库生效。</p>
      ${snippet('git config --local superstudents.login '+ login)}
    </section>
    <section class="panel" id="reminders">
      <h2>${icon('CalendarCheck',21)}周报和简历提醒</h2>
      <p>每周第一次在 SuperStudents 开始、恢复会话或继续发消息时，Codex 会在本地检查上周一到周日的记录。写过的周报和已有完整草稿会跳过。跨月时只提醒缺少的那几天。</p>
      <p>请先在上方设置本人的 GitHub 登录名。在 Codex 中信任这个项目，核对并允许仓库的两个 Hook。可以在 Codex CLI 输入 <code>/hooks</code> 查看。只打开其他项目不会触发提醒。</p>
      ${snippet('请用 $student-report 帮我整理上周的工作，保留我写过的内容。')}
      <p>简历每月最多提醒一次。第一次可以从已有记录起草，有了草稿或关联了简历，就在上月有成果或简历超过半年未更新时提醒回顾。周报写完也能收到简历提醒。</p>
      <p>每份仓库副本单独记录提醒状态。提醒只检查本地文件，不会自动查询 GitHub、上传简历或提交报告。</p>
      <details><summary>检查或关闭提醒</summary>
        <p>在仓库里运行下面的命令查看缺少的日期，不会消耗本周提醒。</p>
        ${snippet('node scripts/reminder.mjs')}
        <p>只关简历提醒用第一条，关闭全部提醒用第二条。恢复时把 false 换成 true。</p>
        ${snippet('git config --local superstudents.resumeReminders false')}
        ${snippet('git config --local superstudents.reminders false')}
      </details>
    </section>
    <section class="panel">
      <h2>${icon('NotebookPen',21)}更新工作记录</h2>
      <p>AI 会核对本人的公开和已授权私有贡献，整理每日记录、周报与月报。用本人账号登录 GitHub CLI 或在本机设置 GH_TOKEN，才能自动查询有权访问的私有仓库。也可以直接告诉 AI 要补充哪些工作。</p>
      <p>没有提交也能记。读过一篇论文、复现实验，或在讨论中推翻了一个假设，都可以告诉 Agent 具体日期、做法和结论。它会把你选中的文字写进日历、周报和月报。</p>
      ${snippet('请用 $student-report 整理我的周报和月报，附上对应的提交链接，再帮我提炼值得写进简历的项目经历。')}
      <p>发布前，在本地对照原文和拟公开的摘要。核对内部名称、数字和联系方式。私有链接仍需权限才能打开，网址会公开组织名、仓库名和提交标识。你可以逐条保留链接、只留概括、改写或不公开。每次推送和创建 PR 都需要你明确同意，后续追加也要重新确认。</p>
      <p>首页的月历每周一行，从周一排到周日。点绿色日期看当天记录，点姓名看周报和月报，姓名下方是同学的 GitHub 主页。复制报告时，折叠的链接也会一起复制。</p>
      ${external(repo+'/blob/main/AGENT.md','查看 AI 记录规则 '+icon('ArrowUpRight',15),'text-link')}
    </section>
    <section class="panel" id="archive">
      <h2>${icon('History',21)}翻阅往月记录</h2>
      <p>按北京时间，每周一开始新一周，每月 1 日切换月份。打开个人页，点「上月快照」就能查看上个月的月报、周报和每日记录，也可以复制报告。跨月补写的周报会标记为补记。更早的月份可以在仓库按月份和 GitHub 用户名查找。</p>
      <p>归档会长期公开，包含已发布的私有仓库链接。私有仓库的原始标题、个人草稿、提醒状态和简历素材都留在本地。</p>
      ${external(repo+'/tree/main/archive','打开工作归档 '+icon('ArrowUpRight',15),'text-link')}
    </section>
    <section class="panel" id="resume">
      <h2>${icon('FileUser',21)}把成果写进简历</h2>
      <p>保存报告后，Agent 可以从你做过的项目整理出第一份文字稿。用${external('https://github.com/intellistream/ResumeTemplate','课题组简历模板 '+icon('ArrowUpRight',14),'text-link')}排成一页中文 PDF。原始笔记和私有链接不会带入，已有简历会保留，新增成果由你决定怎么写。</p>
      ${snippet('请用 $student-resume 根据我已记录的工作生成一份本地简历初稿，给我看 PDF 和可以继续编辑的源码。')}
      <p>初稿只在本地保存。要在个人页展示简历，请先确认自己的公开简历和仓库，再让 Agent 关联它们。不要填写公共模板地址。省略网址时默认打开仓库首页。</p>
      ${snippet('node scripts/refresh.mjs resume '+login+' owner/repo https://example.org/cv')}
      <p>命令会核实公开仓库并写入个人资料。提交该文件后，网站每天核对仓库上次推送时间。超过六个自然月会标红，未关联的简历保留“待关联”。</p>
    </section>
  </div>`;
}
