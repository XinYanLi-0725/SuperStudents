import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {read, write, validateProfile, validateReport} from '../scripts/data.mjs';
import {draft,save,identify} from '../scripts/report.mjs';
import {privacyReview} from '../scripts/privacy.mjs';
import {emptyReport} from '../site/calendar.mjs';

const day='2026-12-27', time = new Date(day+'T12:00:00Z');
const sample = () => ({
  month:'2026-12',
  monthly:{summary:'整理复现步骤。',items:[{text:'修改指南。',refs:['r1']}]},
  weeks:[{start:'2026-12-21', summary:'核对复现结果。',items:[{text:'核对版本和参数。',refs:['r1']}]}],
  evidence:{r1:{date:day,title:'Guide',url:'https://github.com/org/demo/commit/'+'a'.repeat(40)}}
});

function workspace(t,report) {
  const dir = mkdtempSync(join(tmpdir(),'superstudents-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const paths = Object.fromEntries(['draft','base','report'].map(k=>[k, join(dir,k+'.json')]));
  paths.archive=join(dir,'archive');
  write(paths.report,report);
  return paths;
}

test('automatic identification requires a real member, with explicit local login taking precedence', () => {
  const roster=['A-b','C3'];
  assert.equal(identify('',roster,()=>'',()=>'a-B'),'A-b');
  assert.equal(identify('',roster,()=> 'C3',()=>'A-b'),'C3');
  assert.equal(identify('',roster,k=> k==='user.name'?'C3':'',()=>''),'C3');
  assert.equal(identify('',roster,k=> k==='user.name'?'C3':'',()=>'unknown'),undefined);
  assert.equal(identify('../C3',roster,()=>'',()=>''),undefined);
});
test('report requires a short weekly sentence, dated evidence, unique valid keys and a monthly rollup', () => {
  validateReport(sample(),day);
  validateReport(emptyReport('2026-12'),day);
  for (const mutate of [
    r=>r.weeks.push(r.weeks[0]),
    r=>r.weeks[0].summary='第一句。第二句。',
    r=>r.weeks[0].summary='a'.repeat(53),
    r=>r.weeks[0].start='2026-12-22',
    r=>r.monthly=null,
    r=>r.monthly.items[0].refs.push('unknown'),
    r=>r.evidence.r1.date='2026-12-11',
    r=>r.evidence.r1.date='2026-11-30',
    r=>r.evidence.r1.date='2026-12-28',
    r=>r.evidence.r1.url='https://github.com.evil.test/org/demo/commit/'+'f'.repeat(40),
    r=>r.evidence.r1.url='javascript:alert(1)',
    r=>r.evidence.r1.url='https://github.com/org/demo/commit/123',
    r=>r.evidence.r2={...r.evidence.r1},
    r=>r.notes='not intended for publishing'
  ]) {
    const report=sample();
    mutate(report);
    assert.throws(()=>validateReport(report,day));
  }
});
test('profile accepts only an explicit public HTTPS target and owner/repository format', () => {
  const p={login:'member',id:1,resume:{repo:'org/cv',url:'https://example.org/cv',pushedAt:null}};
  validateProfile(p,'member');
  for (const url of ['javascript:alert(1)','https://pass:secret@example.com/', 'file:///cv',
    'https://localhost:9000/file','https://example.org/resume?access_token=sample',
    'https://lab.sage.org.ai/ResumeTemplate/', 'https://github.com/intellistream/ResumeTemplate']) {
    assert.throws(()=>validateProfile({...p,resume:{...p.resume,url}},'member'));
  }
  assert.throws(()=>validateProfile({...p,resume:{...p.resume,repo:'../secret'}},'member'));
});
test('draft is isolated and repeat save is idempotent',t=>{
  const p=workspace(t,emptyReport('2026-12'));
  draft('member',day,p);
  write(p.draft,sample());
  draft('member',day,p);
  assert.deepEqual(read(p.draft),sample());
  assert.deepEqual(read(p.report),emptyReport('2026-12'));
  assert.equal(save('member',time,p),true);
  assert.equal(read(p.report).updatedAt,time.toISOString());
  assert.equal(existsSync(p.draft),false);
  draft('member',day,p);
  assert.equal(save('member',new Date(+time+60000),p),false);
  assert.equal(read(p.report).updatedAt,time.toISOString());
});
test('conflict and dropped previous weeks retain local draft without clobbering source',t=>{
  const p=workspace(t,sample());
  draft('member',day,p);
  write(p.draft,emptyReport('2026-12'));
  assert.throws(()=>save('member',time,p),/保留/);
  const latest=sample(); latest.monthly.summary='新的进度。';
  write(p.report,latest);
  assert.throws(()=>save('member',time,p),/合并/);
  assert.deepEqual(read(p.report),latest);
  assert.ok(existsSync(p.draft));
});
test('on rollover, only a current-month draft may replace the old file',t=>{
  const p=workspace(t,sample());
  draft('member','2027-01-01',p);
  assert.deepEqual(read(p.draft),emptyReport('2027-01'));
  assert.throws(()=>save('member',time,p),/当月/);
  assert.equal(save('member',new Date('2026-12-31T16:00:05Z'),p),true);
  assert.deepEqual(read(join(p.archive,'2026-12','member','report.json')),sample());
  assert.deepEqual(read(p.report),emptyReport('2027-01'));
});

test('save rejects stripping the private label from a known restricted URL', t=>{
  const p=workspace(t,emptyReport('2026-12'));
  p.sources=p.draft+'.sources';
  draft('member',day,p);
  const report=sample();
  const restricted={...report.evidence.r1,private:true,title:'私有仓库记录'};
  write(p.sources,{sources:{r1:restricted},privateTitles:{r1:'local title'}});
  write(p.draft,report);
  assert.throws(()=>save('member',time,p),/私有链接标识/);
  report.evidence.r1=restricted;
  write(p.draft,report);
  assert.throws(()=>save('member',time,p),/逐项核对/);
  const {digest}=privacyReview(report,read(p.sources));
  assert.equal(save('member',time,p,digest),true);
  assert.ok(!JSON.stringify(read(p.report)).includes('local title'));
});
