import assert from 'node:assert/strict';
import test from 'node:test';
import {activityByDay, monthDays, monthWeeks, reportClipboard} from '../site/report.mjs';
import {dayDetail, directory, memberPage} from '../site/views.mjs';
import {validateReport} from '../scripts/data.mjs';
import {emptyReport, weekOf} from '../site/calendar.mjs';

const sample = () => {
  const a={date:'2026-12-14',url:'https://github.com/org/demo/commit/'+'a'.repeat(40),title:'first'};
  const b={date:'2026-12-22',url:'https://github.com/org/demo/commit/'+'b'.repeat(40),title:'second'};
  const c={date:'2026-12-23',url:'https://github.com/org/restricted/pull/32',title:'私有仓库记录',private:true};
  const report={
    month:'2026-12',
    monthly:{summary:'完成任务。',items:[{text:'提交变更。',refs:['b']}]},
    weeks:[
      {start:'2026-12-21',summary:'验证修复。',items:[
        {text:'执行 <script> & 测试。',refs:['b','c']},{text:'核对变更。',refs:['b']}]},
      {start:'2026-12-14',summary:'修复问题。',items:[{text:'提交修复。',refs:['a']}]}
    ],
    daily:{'2026-12-22':'第二次修改。','2026-12-24':'与团队核对需求。'},
    evidence:{a,b,c}
  };
  return {login:'Student',id:1,resume:null,report};
};
const day='2026-12-27';

test('each month has exactly one cell per civil day including leap years',()=>{
  for(const [month,count] of [['2023-02',28],['2024-02',29],['2026-04',30],['2026-12',31],['2100-02',28]]) {
    const dates=monthDays(month);
    assert.equal(dates.length,count);
    assert.equal(dates.at(-1),month+'-'+count);
    assert.equal(dates[0],month+'-01');
    const team=[{...sample(), report:emptyReport(month)}];
    const html=directory(team,month+'-05').html;
    assert.equal(html.match(/class="day[ "]/g).length,count);
    assert.equal(html.match(/class="day future"/g).length,count-5);
  }
});

test('the calendar keeps a row per Monday–Sunday week, including short first and last weeks',()=>{
  for (const [month,n,firstColumn,lastColumn] of [
    ['2027-02',4,0,6], ['2028-02',5,1,1], ['2026-12',5,1,3],
    ['2026-11',6,6,0], ['2027-05',6,5,0]
  ]) {
    const weeks=monthWeeks(month);
    assert.equal(weeks.length,n);
    assert.equal(weeks[0].findIndex(Boolean),firstColumn);
    assert.equal(weeks.at(-1).findLastIndex(Boolean),lastColumn);
    assert.equal(weeks.flat().filter(Boolean).length,monthDays(month).length);
    const team=[{...sample(), report:emptyReport(month)}];
    const html=directory(team,month+'-05').html;
    assert.equal(html.match(/class="calendar-week"/g).length,n);
  }
});

test('every calendar date aligns with its actual weekday and report period over a full leap cycle',()=>{
  for (let year=2024;year<=2051;year++) {
    for (let i=1;i<=12;i++) {
      const month=year+'-'+String(i).padStart(2,'0');
      const weeks=monthWeeks(month);
      assert.deepEqual(weeks.flat().filter(Boolean),monthDays(month));
      for (const week of weeks) {
        assert.equal(week.length,7);
        const days=week.filter(Boolean);
        assert.deepEqual(weekOf(days[0]),{start:days[0],end:days.at(-1)});
        week.forEach((date,index)=>{
          if(date) assert.equal(new Date(date+'T00:00:00Z').getUTCDay(),(index+1)%7);
        });
      }
    }
  }
});

test('day view separates dates, supports dated notes without commits, and filters out future work',()=>{
  const m=sample();
  validateReport(m.report,day);
  assert.deepEqual([...activityByDay(m.report,day).keys()],['2026-12-14','2026-12-22','2026-12-23','2026-12-24']);
  assert.equal(activityByDay(m.report,'2026-12-22').size,2);
  const html=dayDetail(m,day,'2026-12-22');
  assert.ok(html.includes('第二次修改。'));
  assert.ok(html.includes(m.report.evidence.b.url));
  assert.ok(!html.includes(m.report.evidence.c.url));
  assert.ok(dayDetail(m,day,'2026-12-24').includes('与团队核对需求。'));
  assert.equal(dayDetail(m,day,'2026-12-25'),'');
  assert.ok(dayDetail(m,day,'2026-12-23').includes('需访问权限'));
});

test('copy contains full, unique URLs in text and rich content even for collapsed and monthly-only views',()=>{
  const m=sample(), {a,b,c}=m.report.evidence;
  for(const [key,expected] of [['month',[a,b,c]],['2026-12-21',[b,c]],['2026-12-14',[a]]]){
    const clip=reportClipboard(m,key);
    assert.equal(clip.count,expected.length);
    for(const source of [a,b,c]){
      const copies=Number(expected.includes(source));
      assert.equal(clip.text.split(source.url).length-1,copies);
      assert.equal(clip.html.split('href="'+source.url+'"').length-1,copies);
      assert.equal(clip.html.split('>'+source.url+'</a>').length-1,copies);
    }
  }
  assert.ok(!reportClipboard(m,'2026-12-21').html.includes('<script>'));
  assert.ok(reportClipboard(m,'2026-12-21').html.includes('&lt;script&gt; &amp;'));
  assert.ok(reportClipboard(m,'2026-12-21').text.includes('需权限'));
  assert.equal(reportClipboard(m,'2026-12-01'),null);
  const page=memberPage(m,day);
  assert.match(page,/class="work-links"/);
  assert.match(page,/class="direct-work"/);
  assert.equal(page.match(/data-report=/g).length,3);
});

test('monthly cleanup and validation do not admit stale dates or raw private titles',()=>{
  for(const date of ['2026-11-30','2026-12-28','2026-12-99','2026-12-01T12:00:00']){
    const m=sample();
    m.report.daily[date]='错误日期';
    assert.throws(()=>validateReport(m.report,day));
  }
  const m=sample();
  m.report.evidence.c.title='sensitive original';
  assert.throws(()=>validateReport(m.report,day), /统一标题/);
});
