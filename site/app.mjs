import raw from './data.mjs';
import {currentReport, memberPeriod, today, resumeState} from './calendar.mjs';
import {dayLong, reportClipboard} from './report.mjs';
import {header, footer, overview, directory, memberPage, resumes, guide, icon, dayDetail} from './views.mjs';

const {route} = document.body.dataset;
const select = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const main = select('main');
let day = '';
const dialog = document.createElement('dialog');
dialog.setAttribute('aria-labelledby','dialog-title');
const hint = document.createElement('div');
hint.className='day-hint';
hint.setAttribute('aria-hidden','true');
hint.hidden=true;
const toast = document.createElement('div');
toast.className='toast';
toast.setAttribute('role','status');
document.body.append(dialog,hint,toast);
dialog.addEventListener('click',e=>{
  if (e.target.closest('[data-close]')) dialog.close();
  if (e.target!==dialog) return;
  const rect=dialog.getBoundingClientRect();
  if (e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) dialog.close();
});
dialog.addEventListener('close',()=>{
  dialog.replaceChildren();
  hint.hidden=true;
});

function showHint(button) {
  if (dialog.open || !matchMedia('(hover:hover)').matches) return;
  const title = document.createElement('strong');
  title.textContent=dayLong(button.dataset.date)+' · '+button.dataset.login;
  hint.replaceChildren(title,button.dataset.note);
  hint.hidden=false;
  const rect=button.getBoundingClientRect(), tip=hint.getBoundingClientRect();
  hint.style.left=Math.max(8,Math.min(innerWidth-tip.width-8,rect.left+(rect.width-tip.width)/2))+'px';
  hint.style.top=(rect.top>tip.height+15 ? rect.top-tip.height-6 : rect.bottom+6)+'px';
}

function initDirectory(team) {
  const search = select('#search'), filter = select('#filter'), list=select('#list');
  const url = new URL(location.href);
  const params = url.searchParams;
  params.delete('period');
  search.value=params.get('q') ?? '';
  filter.value=['ready','waiting'].includes(params.get('status')) ? params.get('status') : 'all';
  function update() {
    hint.hidden=true;
    const query=search.value;
    const {html,count} = directory(team, day, {query,filter:filter.value});
    list.innerHTML=html;
    select('#count').textContent='找到 '+count+' 位成员';
    query ? params.set('q',query) : params.delete('q');
    filter.value!=='all' ? params.set('status',filter.value) : params.delete('status');
    if (location.href!==url.href) history.replaceState(null,'',url);
  }
  function showDay(member,date) {
    const html=dayDetail(member,day,date);
    if (!html) return;
    hint.hidden=true;
    dialog.className='activity-dialog';
    dialog.innerHTML=html;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[data-close]').focus({preventScroll:true});
    for (const move of dialog.querySelectorAll('[data-move]')) {
      move.onclick=()=>showDay(member,move.dataset.move);
    }
    dialog.onkeydown=e=>{
      if (e.key==='ArrowLeft') dialog.querySelector('.dialog-bottom button:first-child')?.click();
      if (e.key==='ArrowRight') dialog.querySelector('.dialog-bottom button:last-child')?.click();
    };
  }
  list.addEventListener('click',e=>{
    if (e.target.closest('#clear')) {
      search.value=''; filter.value='all'; update(); search.focus();
      return;
    }
    const button=e.target.closest('[data-date]');
    if (button) showDay(team.find(m=>m.login===button.dataset.login),button.dataset.date);
  });
  for (const event of ['mouseover','focusin']) list.addEventListener(event,e=>{
    const button=e.target.closest('[data-date]');
    if (button) showHint(button);
  });
  for (const event of ['mouseout','focusout']) list.addEventListener(event,()=>{ hint.hidden=true; });
  search.addEventListener('input',update);
  filter.addEventListener('change',update);
  update();
}

function initHistory() {
  const button=select('#toggle-all');
  if (!button) return;
  const weeks=all('.previous');
  const expanded=()=>weeks.every(w=>w.open);
  button.addEventListener('click',()=>{
    const open=!expanded();
    for (const week of weeks) week.open=open;
  });
  for (const week of weeks) week.addEventListener('toggle',()=>{
    button.textContent=expanded() ? '全部收起' : '全部展开';
  });
}

let toastTimer;
function announce(text) {
  clearTimeout(toastTimer);
  toast.textContent=text;
  toastTimer=setTimeout(()=>{toast.textContent='';},2200);
}

async function copyContent(content) {
  if (content.html && navigator.clipboard?.write && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain':new Blob([content.text],{type:'text/plain'}),
        'text/html':new Blob([content.html],{type:'text/html'})
      })]);
      return true;
    } catch { /* Some applications support only the text format. */ }
  }
  try {
    await navigator.clipboard.writeText(content.text);
    return true;
  } catch {
    dialog.className='manual-copy';
    dialog.onkeydown=null;
    dialog.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">请手动复制</h2>
      <button class="close icon-btn" data-close aria-label="关闭窗口">${icon('X',20)}</button></div>
      <p>浏览器限制了自动复制，已为你选中完整内容。</p><textarea readonly aria-label="待复制内容"></textarea>`;
    const input=dialog.querySelector('textarea');
    input.value=content.text;
    dialog.showModal();
    input.focus();
    input.select();
    return false;
  }
}
function initCopy(member) {
  for (const button of all('[data-copy],[data-report]')) {
    const original=button.innerHTML, label=button.getAttribute('aria-label');
    let timer;
    button.addEventListener('click',async()=>{
      const key=button.dataset.report;
      const data=key ? reportClipboard(member,key) : {text:button.parentElement.querySelector('code').textContent};
      if (!data || !await copyContent(data)) return;
      clearTimeout(timer);
      button.innerHTML=icon('Check',15)+(key ? '<span>已复制</span>' : '');
      button.setAttribute('aria-label', '已复制');
      announce(key ? (key==='month' ? '月报' : '周报')+'已复制，含 '+data.count+' 条链接' : '已复制');
      timer=setTimeout(()=>{
        button.innerHTML=original;
        button.setAttribute('aria-label',label);
      },1900);
    });
  }
}

function render() {
  day=today();
  if (dialog.open) dialog.close();
  hint.hidden=true;
  const team=raw.map(m=>({...m,report:currentReport(m.report,day)}));
  select('#header').innerHTML=header(route,team.filter(m=>resumeState(m.resume,day)==='overdue').length);
  select('#footer').innerHTML=footer();
  select('#theme').addEventListener('click',()=>{
    const html=document.documentElement;
    html.dataset.theme=html.dataset.theme==='dark' ? 'light' : 'dark';
    try { localStorage.setItem('superstudents-theme',html.dataset.theme); } catch { /* session only */ }
  });
  if (route.startsWith('members/')) {
    const source=raw.find(m=>m.login===route.split('/')[1]);
    const snapshot=JSON.parse(select('#snapshot')?.textContent || 'null');
    const {report,view}=memberPeriod(source.report,snapshot,day,new URLSearchParams(location.search).get('month'));
    const member={...source,report};
    main.innerHTML=memberPage(member,day,view);
    initHistory();
    initCopy(member);
  } else if (route==='resumes') {
    main.innerHTML=resumes(team,day);
  } else if (route==='guide') {
    main.innerHTML=guide(team,new URLSearchParams(location.search).get('member'));
    initCopy();
  } else {
    main.innerHTML=overview(team,day);
    initDirectory(team);
  }
}
document.addEventListener('error',e=>{
  if (e.target instanceof HTMLImageElement && e.target.closest('.avatar')) e.target.remove();
},true);
document.addEventListener('keydown',e=>{
  if (dialog.open) return;
  if (e.key==='/' && !route && !(e.altKey||e.ctrlKey||e.metaKey) && !e.target.matches('input,select,textarea')) {
    e.preventDefault();select('#search').focus();
  }
  if (e.key==='Escape') {
    hint.hidden=true;
    if(e.target.matches('#search') && !e.target.value) e.target.blur();
  }
});
for(const event of ['resize','scroll']) window.addEventListener(event,()=>{hint.hidden=true;},{passive:true});
render();
if (['#month','#resume','#week','#setup','#reminders','#archive'].includes(location.hash)) {
  requestAnimationFrame(()=>select(location.hash)?.scrollIntoView());
}
function checkDate() { if (today()!==day) render(); }
window.addEventListener('pageshow',checkDate);
document.addEventListener('visibilitychange',checkDate);
setInterval(checkDate,30000);
