import {monthEnd, weekOf, weekdayIndex} from './calendar.mjs';

const symbols = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const esc = value => String(value).replace(/[&<>"']/g, ch => symbols[ch]);
export const dayLong = d => Number(d.slice(5,7)) + '月' + Number(d.slice(-2)) + '日';
export const monthLong = d => d.slice(0,4) + '年' + Number(d.slice(5,7)) + '月';
export const weekLabel = w => w.start === w.end ? dayLong(w.start) : dayLong(w.start) + ' – ' + dayLong(w.end);
export const asRepo = item => item.url.split('/').slice(3,5).join('/');
export const isCommit = item => item.url.includes('/commit/');
export function sourceLabel(source) {
  const id = source.url.split('/').at(-1);
  return isCommit(source) ? id.slice(0,7) : (source.url.includes('/pull/') ? 'PR #' : 'Issue #') + id;
}

export function monthDays(month) {
  const last = Number(monthEnd(month).slice(-2));
  return Array.from({length: last}, (_,i)=>month + '-' + String(i+1).padStart(2,'0'));
}

// Place the first of the month under its own weekday, with no adjacent-month data.
export function monthWeeks(month) {
  const dates = monthDays(month);
  const offset = weekdayIndex(dates[0]);
  return Array.from({length:Math.ceil((offset + dates.length)/7)}, (_,week) =>
    Array.from({length:7}, (_,column) => dates[week*7 + column - offset] ?? null));
}

// A weekly description can span several days. Only use explicitly dated
// records and links for a day's detail, never an entire week's summary.
export function activityByDay(report, day) {
  const days = new Map();
  for (const date of monthDays(report.month)) {
    if (date > day) break;
    const note = report.daily?.[date];
    if (note) days.set(date, {date, note, links:[]});
  }
  for (const source of Object.values(report.evidence)) {
    const date = source.date;
    if (date > day || !date.startsWith(report.month + '-')) continue;
    if (!days.has(date)) days.set(date, {date, note:'', links:[]});
    days.get(date).links.push(source);
  }
  return new Map([...days].sort(([a],[b])=>a.localeCompare(b)));
}

// Include every link in the period even if a monthly summary used only
// representative examples. Preserve the author's grouping where available.
export function reportItems(block, report) {
  const items = block.items.map(item => ({
    text:item.text, links:item.refs.map(key=>report.evidence[key])
  }));
  const covered = new Set(items.flatMap(item=>item.links.map(link=>link.url)));
  const extras = Object.values(report.evidence).filter(source=>
    (!block.start || weekOf(source.date).start === block.start) && !covered.has(source.url));
  if (extras.length) items.push({text:'其他相关记录', links:extras.sort((a,b)=>a.date.localeCompare(b.date))});
  return items;
}

// Both clipboard formats include full URLs and work independently of which
// details elements happen to be expanded on screen.
export function reportClipboard(member, key) {
  const report=member.report, monthly=key==='month';
  const block=monthly ? report.monthly : report.weeks.find(w=>w.start===key);
  if (!block) return null;
  const range=monthly ? monthLong(report.month) : key.slice(0,4)+'年'+weekLabel(weekOf(key));
  const title = member.login + ' · ' + (monthly ? '月报' : '周报') + '（' + range + '）';
  const plain = [title, block.summary];
  const html = ['<h2>'+esc(title)+'</h2>', '<p>'+esc(block.summary)+'</p>', '<ol>'];
  const used = new Set();
  for (const [i,item] of reportItems(block, report).entries()) {
    plain.push('', (i+1) + '. ' + item.text);
    html.push('<li>' + esc(item.text));
    const links = item.links.filter(link=>!used.has(link.url));
    if (links.length) html.push('<ul>');
    for (const {url,private:restricted} of links) {
      used.add(url);
      const prefix = restricted ? '需权限 · ' : '';
      plain.push('   ' + prefix + url);
      html.push('<li>'+prefix+'<a href="'+esc(url)+'">'+esc(url)+'</a></li>');
    }
    if (links.length) html.push('</ul>');
    html.push('</li>');
  }
  html.push('</ol>');
  return {text:plain.join('\n'), html:html.join(''), count:used.size};
}
