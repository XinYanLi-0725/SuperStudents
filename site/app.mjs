import raw from './data.mjs';
import {currentReport, today, resumeState} from './calendar.mjs';
import {header, footer, overview, directory, memberPage, resumes, guide, icon, dateRange} from './views.mjs';

const {route} = document.body.dataset;
const select = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const main = select('main');
let day = '';
const state = {mode: 'week', query: '', filter: 'all'};
function readParams() {
  const params = new URLSearchParams(location.search);
  state.mode = params.get('period') === 'month' ? 'month' : 'week';
  state.query = params.get('q') ?? '';
  state.filter = ['ready','waiting'].includes(params.get('status')) ? params.get('status') : 'all';
}
function updateParams() {
  const url = new URL(location.href);
  const params = url.searchParams;
  state.mode === 'month' ? params.set('period','month') : params.delete('period');
  state.query ? params.set('q',state.query) : params.delete('q');
  state.filter !== 'all' ? params.set('status',state.filter) : params.delete('status');
  history.replaceState(null,'',url);
}
function initDirectory(team) {
  const search = select('#search'), filter = select('#filter');
  const buttons = all('[data-mode]');
  function update() {
    const {html,count} = directory(team, day, state);
    select('#list').innerHTML = html;
    select('#date-range').textContent = dateRange(day, state.mode);
    select('#count').textContent = '找到 ' + count + ' 位成员';
    for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.mode === state.mode);
    search.value = state.query;
    filter.value = state.filter;
    select('#clear')?.addEventListener('click',()=>{
      state.query = ''; state.filter = 'all'; update(); search.focus();
    });
    updateParams();
  }
  for (const button of buttons) button.addEventListener('click',()=>{
    state.mode=button.dataset.mode; update();
  });
  search.addEventListener('input', e=>{ state.query=e.target.value; update(); });
  filter.addEventListener('change', e=>{ state.filter=e.target.value; update(); });
  update();
}
function initHistory() {
  const button = select('#toggle-all');
  if (!button) return;
  const weeks = all('.previous');
  const expanded = () => weeks.every(w=>w.open);
  button.addEventListener('click', () => {
    const open = !expanded();
    for (const week of weeks) week.open = open;
  });
  for (const week of weeks) week.addEventListener('toggle', () => {
    button.textContent = expanded() ? '全部收起' : '全部展开';
  });
}
function initCopy() {
  for (const button of all('[data-copy]')) button.addEventListener('click', async () => {
    const code = button.parentElement.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.innerHTML = icon('Check',16);
      button.setAttribute('aria-label','已复制');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = '请手动复制';
    }
    setTimeout(()=> {
      button.innerHTML = icon('Copy',16);
      button.setAttribute('aria-label','复制内容');
    },1800);
  });
}

function render() {
  day = today();
  const team = raw.map(m => ({...m, report:currentReport(m.report, day)}));
  select('#header').innerHTML = header(route,team.filter(m=>resumeState(m.resume,day)==='overdue').length);
  select('#footer').innerHTML = footer();
  select('#theme').addEventListener('click',()=>{
    const html = document.documentElement;
    const dark = html.dataset.theme === 'dark';
    html.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('superstudents-theme',html.dataset.theme); } catch { /* session only */ }
  });
  if (route.startsWith('members/')) {
    const member = team.find(m=>m.login===route.split('/')[1]);
    main.innerHTML = memberPage(member,day);
    initHistory();
  } else if (route === 'resumes') {
    main.innerHTML = resumes(team,day);
  } else if (route === 'guide') {
    main.innerHTML = guide(team,new URLSearchParams(location.search).get('member'));
    initCopy();
  } else {
    readParams();
    main.innerHTML = overview(team,day,state.mode);
    initDirectory(team);
  }
}
document.addEventListener('error',e=>{
  if (e.target instanceof HTMLImageElement && e.target.closest('.avatar')) e.target.remove();
},true);
document.addEventListener('keydown', e=>{
  if (e.key==='/' && !route && !(e.altKey || e.ctrlKey || e.metaKey) && !e.target.matches('input,select,textarea')) {
    e.preventDefault(); select('#search').focus();
  }
  if (e.key==='Escape' && e.target.matches('#search') && !e.target.value) e.target.blur();
});
render();
if (['#month','#resume','#week'].includes(location.hash)) {
  requestAnimationFrame(()=>select(location.hash)?.scrollIntoView());
}
function checkDate() { if (today()!==day) render(); }
window.addEventListener('pageshow', checkDate);
document.addEventListener('visibilitychange', checkDate);
setInterval(checkDate, 30000);
