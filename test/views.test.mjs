import test from 'node:test';
import assert from 'node:assert/strict';
import {memberPage, overviewData, directory, resumes, dateRange} from '../site/views.mjs';
import {emptyReport, currentReport} from '../site/calendar.mjs';

const report = emptyReport('2026-12');
const block = {summary:'核实进展。',items:[{text:'核对提交记录。',refs:['abc']}]};
report.weeks=[{start:'2026-12-07',...block},{start:'2026-12-21',...block},{start:'2026-12-14',...block}];
report.monthly=block;
report.evidence={abc:{date:'2026-12-26',title:'<img src=x>',url:'https://github.com/org/repo/commit/'+'a'.repeat(40)}};
const m={login:'Student',id:1,resume:null,report};
const day='2026-12-27';
test('the overview labels the selected period and clips a cross-month week',()=>{
  assert.equal(dateRange(day,'week'),'2026年12月21日 – 12月27日');
  assert.equal(dateRange(day,'month'),'2026年12月1日 – 12月27日');
  assert.equal(dateRange('2026-12-31','week'),'2026年12月28日 – 12月31日');
  assert.equal(dateRange('2027-01-01','month'),'2027年1月1日');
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
test('switching to Monday removes last week from active counts, while keeping it in the archive',()=>{
  assert.equal(overviewData([m],day)[0].commits.length,1);
  const monday='2026-12-28';
  const [row]=overviewData([m],monday);
  assert.ok(!row.block);
  assert.equal(row.commits.length,0);
  assert.equal(row.previous.start,'2026-12-21');
  assert.equal(overviewData([m],monday,true)[0].commits.length,1);
  const jan='2027-01-01';
  const clean={...m,report:currentReport(report,jan)};
  assert.ok(!memberPage(clean,jan).includes(block.summary));
  assert.equal(overviewData([clean],jan,true)[0].commits.length,0);
});
test('search and status filters are scoped to the selected period',()=>{
  const waiting={...m,login:'Other',report:emptyReport('2026-12')};
  const find=(query,filter='all')=>directory([m,waiting],day,{mode:'week',query,filter}).count;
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
