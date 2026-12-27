import test from 'node:test';
import assert from 'node:assert/strict';
import {memberPage, overviewData, overview, directory, resumes, dateRange, dayDetail} from '../site/views.mjs';
import {emptyReport, currentReport} from '../site/calendar.mjs';

const report = emptyReport('2026-12');
const block = {summary:'核实进展。',items:[{text:'核对提交记录。',refs:['abc']}]};
report.weeks=[{start:'2026-12-07',...block},{start:'2026-12-21',...block},{start:'2026-12-14',...block}];
report.monthly=block;
report.evidence={abc:{date:'2026-12-26',title:'<img src=x>',url:'https://github.com/org/repo/commit/'+'a'.repeat(40)}};
const m={login:'Student',id:1,resume:null,report};
const day='2026-12-27';
test('the overview shows only the current week and clips a cross-month week',()=>{
  assert.equal(dateRange(day),'2026年12月21日 – 12月27日');
  assert.equal(dateRange('2026-12-31'),'2026年12月28日 – 12月31日');
  assert.equal(dateRange('2027-01-01'),'2027年1月1日 – 1月3日');
  const member={...m,report:{...report,monthly:{...block,summary:'仅在月报中显示'}}};
  const html=overview([member],day)+directory([member],day,{mode:'month'}).html;
  assert.doesNotMatch(html,/本月工作|本月提交|仅在月报中显示|data-mode|次提交/);
  assert.ok(html.includes(block.summary));
  assert.equal(directory([member],day,{query:'仅在月报中显示'}).count,0);
  assert.equal((html.match(/class="calendar-week"/g)||[]).length,5);
});
test('member name opens the team report and the separate profile link goes to that member on GitHub',()=>{
  const second={...m,login:'Student-two',id:2};
  const result=directory([m,second],day);
  const rows=result.html.split('<article class="row student">').slice(1);
  assert.equal(rows.length,2);
  for (const [index,login] of ['Student','Student-two'].entries()) {
    const row=rows[index];
    const offsets=[`href="./members/${login}/"`, '<strong>'+login+'</strong>', '</a>',
      `href="https://github.com/${login}"`, 'class="topic"', block.summary, 'class="month-calendar"'].map(s=>row.indexOf(s));
    assert.ok(offsets.every((n,i)=>n>=0 && (!i || n>offsets[i-1])));
    const profile=row.match(/<a [^>]*class="github-link"[^>]*>/)?.[0];
    assert.ok(profile?.includes('target="_blank"') && profile.includes('rel="noopener noreferrer"'));
    assert.match(row,/aria-label="[^"]*12月26日 周六/);
  }
});
test('current week precedes month, followed by collapsed previous weeks, newest first',()=>{
  const html=memberPage(m,day);
  const offsets=['id="week"','id="month"','id="history-title"','12.14','12.07'].map(s=>html.indexOf(s));
  assert.ok(offsets.every((n,i)=>n>=0 && (!i || n>offsets[i-1])));
  assert.equal(html.match(/<details class="previous">/g).length,2);
  assert.ok(html.includes(report.evidence.abc.url));
  assert.ok(!html.includes('<img src=x>'));
  assert.ok(html.includes('&lt;img src=x&gt;'));
});
test('Monday clears the weekly sentence but retains day details and copyable prior reports',()=>{
  assert.ok(overviewData([m],day)[0].block);
  const monday='2026-12-28';
  const [row]=overviewData([m],monday);
  assert.ok(!row.block);
  assert.ok(!directory([m],monday).html.includes(block.summary));
  assert.ok(directory([m],monday).html.includes('data-date="2026-12-26"'));
  assert.ok(dayDetail(m,monday,'2026-12-26').includes(report.evidence.abc.url));
  assert.ok(memberPage(m,monday).includes('data-report="2026-12-21"'));
  const jan='2027-01-01';
  const clean={...m,report:currentReport(report,jan)};
  assert.ok(!memberPage(clean,jan).includes(block.summary));
  assert.equal(dayDetail(clean,jan,'2026-12-26'),'');
  assert.ok(!directory([clean],jan).html.includes('data-date='));
});
test('search and status filters are scoped to the selected period',()=>{
  const waiting={...m,login:'Other',report:emptyReport('2026-12')};
  const find=(query,filter='all')=>directory([m,waiting],day,{query,filter}).count;
  assert.equal(find('@STUDENT'),1);
  assert.equal(find('核对'),1);
  assert.equal(find('org/repo'),1);
  assert.equal(find('','waiting'),1);
  assert.equal(find('other','ready'),0);
  assert.equal(find('no search results'),0);
});
test('same résumé warning and public link appear on all relevant pages',()=>{
  const linked={...m,resume:{repo:'org/resume',url:'https://example.org/cv',pushedAt:'2026-06-26T02:03:00Z'}};
  for(const html of [memberPage(linked,day),resumes([linked],day)]){
    assert.ok(html.includes('https://example.org/cv'));
    assert.ok(html.includes('https://github.com/org/resume'));
    assert.ok(html.includes('2026-06-26'));
    assert.ok(html.includes('超过半年未更新'));
  }
  assert.ok(directory([linked],day,{mode:'week',query:'',filter:'all'}).html.includes('badge overdue'));
  assert.ok(!memberPage(m,day).includes('超过半年'));
});
