import test from 'node:test';
import assert from 'node:assert/strict';
import {addNotes} from '../scripts/notes.mjs';
import {privacyReview,privacyHTML,omitLink} from '../scripts/privacy.mjs';
import {validateReport,validateProfile} from '../scripts/data.mjs';
import {emptyReport} from '../site/calendar.mjs';
import {activityByDay,reportClipboard} from '../site/report.mjs';
import {resumeData} from '../scripts/resume.mjs';

const day='2027-01-10',note={date:'2027-01-08',kind:'实验',raw:'<b>本地讨论</b>',text:'复现实验，对照了两种采样策略。'};
const simple=()=>addNotes(emptyReport('2027-01'),[note],day);
const restricted={date:note.date,title:'私有仓库记录',private:true,url:'https://github.com/group/example/pull/58'};
const sources={sources:{origin:restricted},privateTitles:{origin:'内部代号 Alpha <img src=x>'}};
function linked() {
  const report=simple();
  report.evidence.ref=restricted;
  for (const block of [report.monthly,report.weeks[0]]) block.items[0].refs=['ref'];
  return report;
}

test('a confirmed non-code result reaches its day, week and month without raw notes or fake links',()=>{
  const report=simple();
  assert.deepEqual(addNotes(report,[note,{...note,text:''}],day),report);
  assert.doesNotMatch(JSON.stringify(report),/本地讨论/);
  validateReport(report,day);
  assert.equal(activityByDay(report,day).get(note.date).note,'实验 · '+note.text);
  for (const key of ['month','2027-01-04']) {
    const clip=reportClipboard({login:'Student',report},key);
    assert.equal(clip.count,0);
    assert.ok(clip.text.includes(note.text));
  }
  const next=addNotes(report,[{...note,date:'2027-01-02',kind:'阅读',text:'整理文献。'}],day);
  assert.equal(next.weeks.length,2);
  assert.equal(next.monthly.items.length,2);
  assert.equal(next.monthly.summary,report.monthly.summary);
  assert.throws(()=>addNotes(report,[{...note,date:'2027-01-11'}],day),/范围/);
  assert.throws(()=>addNotes(report,[{...note,text:'太'.repeat(170)}],day),/精简/);
  assert.equal(report.monthly.items.length,1);
});

test('non-code supplements stay inside the archived week and never manufacture a monthly report',()=>{
  const testNote={...note,date:'2026-12-31'};
  const report=addNotes(emptyReport('2026-12'),[testNote],day,'2026-12-28');
  validateReport(report,day,'2026-12-28');
  assert.equal(report.monthly,null);
  assert.throws(()=>addNotes(report,[{...testNote,date:'2026-12-24'}],day,'2026-12-28'),/范围/);
});

test('local preview pairs private titles by URL, flags concerns, escapes markup, and binds approval to exact content',()=>{
  const report=linked();
  report.monthly.summary='在 Example 复算了 30 组结果。';
  const review=privacyReview(report,sources,[note]);
  assert.equal(review.privateCount,1);
  assert.equal(review.errors,0);
  assert.ok(review.warnings>0);
  const html=privacyHTML('Student',review);
  assert.match(html,/内部代号 Alpha &lt;img src=x&gt;/);
  assert.match(html,/&lt;b&gt;本地讨论/);
  assert.match(html,/组织或项目名/);
  assert.match(html,/核对数字/);
  assert.doesNotMatch(html,/<img|<script|<iframe|href=/);
  assert.doesNotMatch(JSON.stringify(report),/内部代号 Alpha/);
  report.monthly.summary='改写。';
  assert.notEqual(privacyReview(report,sources,[note]).digest,review.digest);
  report.monthly.summary=sources.privateTitles.origin;
  assert.ok(privacyReview(report,sources).errors>0);
});

test('omitting a private link strips all references while keeping the contribution for review',()=>{
  const draft=linked();
  const report=omitLink(draft,'ref');
  assert.deepEqual(report,simple());
  assert.equal(privacyReview(report,sources).privateCount,0);
  assert.throws(()=>omitLink(report,'ref'),/编号/);
  validateReport(report,day);
});

test('résumé handoff groups projects, deduplicates months and excludes private and mixed sources',()=>{
  const report=linked();
  const publicSource={title:'未使用的原文',date:note.date,url:'https://github.com/lab/demo/pull/2'};
  report.evidence.pub=publicSource;
  report.monthly.items.push({text:'混合内容',refs:['ref','pub']},{text:'公开成果',refs:['pub']});
  const earlier=addNotes(emptyReport('2026-12'),[{...note,date:'2026-12-22',text:'实验对照。'}],day);
  const result=resumeData('Student',[earlier,report,earlier]);
  assert.ok(result.skipped>0);
  assert.deepEqual(result.data.projects[0],{title:'demo',from:'2027-01',to:'2027-01',items:[{text:'公开成果',link:publicSource.url}]});
  assert.equal(result.data.projects[1].items.length,1);
  assert.doesNotMatch(JSON.stringify(result),/group|example|混合内容|未使用|本地讨论|私有/);
  assert.deepEqual(resumeData('Student',[emptyReport('2027-01')]).data.projects,[]);
  assert.throws(()=>resumeData('../../x',[]),/无效/);
});

test('high-risk values cannot enter reports or archives even if edited by hand, and errors are redacted',()=>{
  const risks=['a'+'@test.invalid','ghp_'+'a'.repeat(28),'api_key='+'example','10.5.8.1',
    'https://demo.invalid/a?key=123','138'+'12345678','127.0.0.1','C:\\Users\\Me\\private'];
  for (const value of risks) {
    const report=linked();
    report.daily[note.date]='进度 '+value;
    assert.throws(()=>validateReport(report,day),err=>err.message.includes('隐私') && !err.message.includes(value));
    const review=privacyReview(report,sources,[{...note,raw:value}]);
    assert.ok(review.errors);
    assert.ok(!privacyHTML('Student',review).includes(value));
  }
  assert.throws(()=>validateProfile({login:'X',id:1,resume:{repo:'IntelliStream/ResumeTemplate'}},'X'),/公共模板/);
});
