import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {execFileSync,execSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {file,read,write,validateReport} from '../scripts/data.mjs';
import {emptyReport,previousWeek} from '../site/calendar.mjs';
import {archiveReport,checkArchive,checkRollover} from '../scripts/archive.mjs';
import {weeklyStatus,claimReminder,localMember} from '../scripts/reminder.mjs';

const day='2027-01-04', login='Student';
const block={summary:'验证修复。',items:[{text:'核对 <b>版本</b> 和 [实验](demo)。',refs:[]}]};
const sample=(start='2026-12-21')=>({
  ...emptyReport(start.slice(0,7)),monthly:block,weeks:[{start,...block}]
});
function scratch(t) {
  const root=mkdtempSync(join(tmpdir(),'superstudents check '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}
function checkout(t) {
  const root=scratch(t);
  for (const part of ['scripts','site','.codex/hooks.json','.gitignore','.gitattributes','archive/README.md']) {
    cpSync(file(part),join(root,part),{recursive:true});
  }
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  git('init','--quiet');
  git('config','--local','superstudents.login',login);
  write(join(root,'data',login,'profile.json'),{login,id:1,resume:null});
  const report=join(root,'data',login,'report.json');
  write(report,sample());
  git('add','--','data');
  const base=git('write-tree');
  const clock=join(root,'clock.mjs');
  writeFileSync(clock,"import {mock} from 'node:test';mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-04T04:00:00Z')});");
  const run=(...args)=>execFileSync(process.execPath,['--no-warnings','--import',pathToFileURL(clock).href,...args],
    {cwd:root,encoding:'utf8',stdio:'pipe'});
  return {root,report,base,git,run,archive:join(root,'archive')};
}

test('last week stays Monday through Sunday even on a Sunday, New Year or a leap day',()=>{
  const parts=[{start:'2026-12-28',end:'2026-12-31'},{start:'2027-01-01',end:'2027-01-03'}];
  assert.deepEqual(previousWeek(day),parts);
  assert.deepEqual(previousWeek('2027-01-10'),parts);
  assert.deepEqual(previousWeek('2027-01-01'),[{start:'2026-12-21',end:'2026-12-27'}]);
  assert.deepEqual(previousWeek('2024-03-04'),[
    {start:'2024-02-26',end:'2024-02-29'},{start:'2024-03-01',end:'2024-03-03'}]);
});

test('reminders use only a matched local identity and respect opt-out',()=>{
  const member=settings=>localMember(k=>settings[k]||'',[login]);
  assert.equal(member({'user.name':'student'}),login);
  assert.equal(member({'user.name':'other','superstudents.login':'STUDENT'}),login);
  assert.equal(member({'user.name':'Student','superstudents.login':'Other'}),undefined);
  assert.equal(member({'user.name':'Student','superstudents.reminders':'off'}),undefined);
  assert.equal(member({}),undefined);
  assert.equal(claimReminder(undefined),undefined);
});

test('only missing periods prompt, only once per member per week, and a complete draft counts',t=>{
  const root=scratch(t);
  const record=join(root,'data',login,'report.json');
  write(record,sample('2027-01-01'));
  assert.equal(weeklyStatus(login,day,root).notified,false);
  assert.equal(existsSync(join(root,'.local')),false);
  const message=claimReminder(login,day,root);
  assert.match(message,/12月28日.*12月31日/);
  assert.doesNotMatch(message,/1月1日/);
  assert.equal(claimReminder(login,'2027-01-10',root),undefined);
  assert.ok(claimReminder('Another',day,root));
  assert.ok(claimReminder(login,'2027-01-11',root));
  write(join(root,'.local',login+'.draft.json'),sample('2027-01-04'));
  assert.equal(weeklyStatus(login,'2027-01-11',root).missing.length,0);
  archiveReport(login,sample('2026-12-28'),day,join(root,'archive'));
  assert.equal(weeklyStatus(login,day,root).missing.length,0);
});

test('a reported week never prompts on a fresh checkout, including a prior month before refresh',t=>{
  const root=scratch(t);
  write(join(root,'data',login,'report.json'),sample());
  assert.equal(claimReminder(login,'2027-01-01',root),undefined);
  archiveReport(login,sample(),'2027-01-01',join(root,'archive'));
  write(join(root,'data',login,'report.json'),emptyReport('2027-01'));
  assert.equal(claimReminder(login,'2027-01-01',root),undefined);
  assert.equal(existsSync(join(root,'.local')),false);
});

test('an unfinished draft does not silence the reminder, and this week cannot stand in for last week',t=>{
  const root=scratch(t);
  write(join(root,'data',login,'report.json'),sample('2027-01-11'));
  const draft=sample('2027-01-04');
  draft.weeks[0].items=[{text:'',refs:[]}];
  write(join(root,'.local',login+'.draft.json'),draft);
  assert.match(claimReminder(login,'2027-01-11',root),/1月4日.*1月10日/);
});

test('real repository hook commands handle nested paths and share an exclusive local marker',t=>{
  const {root,git}=checkout(t);
  write(join(root,'data',login,'report.json'),emptyReport('2026-12'));
  const {SessionStart,UserPromptSubmit}=read(join(root,'.codex','hooks.json')).hooks;
  const match=new RegExp(SessionStart[0].matcher);
  assert.ok(match.test('startup') && match.test('resume') && !match.test('compact'));
  const invoke=event=>execSync(event[0].hooks[0].command,{
    input:'{"prompt":"private prompt text"}',cwd:join(root,'data',login),encoding:'utf8',stdio:'pipe'
  }).trim();
  const reply=JSON.parse(invoke(SessionStart));
  assert.deepEqual(Object.keys(reply),['systemMessage']);
  assert.match(reply.systemMessage,/\$student-report/);
  assert.ok(!reply.systemMessage.includes('private prompt'));
  assert.equal(invoke(UserPromptSubmit),'');
  const folder=join(root,'.local','reminders',login);
  assert.equal(readdirSync(folder).length,1);
  assert.match(readFileSync(join(folder,readdirSync(folder)[0]),'utf8'),/^\d{4}-\d\d-\d\d\n$/);
  assert.equal(git('ls-files','--others','--exclude-standard','.local'),'');
  git('config','--local','superstudents.reminders','false');
  assert.equal(invoke(UserPromptSubmit),'');
});

test('archives preserve evidence and escape untrusted prose without including private candidate titles',t=>{
  const root=scratch(t), report=sample();
  report.evidence.x={title:'私有仓库记录',url:'https://github.com/example/demo/pull/12',date:'2026-12-22',private:true};
  report.daily={'2026-12-22':'对照测试结果。'};
  report.weeks[0].items=[{text:'完成验证。',refs:['x']}];
  const dir=archiveReport(login,report,day,root);
  const md=readFileSync(join(dir,'README.md'),'utf8');
  assert.ok(md.includes('对照测试结果。') && md.includes(report.evidence.x.url) && md.includes('需权限'));
  assert.doesNotMatch(md,/<b>|\[实验\]\(demo\)/);
  assert.deepEqual(read(join(dir,'report.json')),report);
  assert.equal(archiveReport(login,report,day,root),dir);
  assert.throws(()=>archiveReport(login,sample(),day,root),/归档冲突/);
  assert.deepEqual(read(join(dir,'report.json')),report);
  assert.throws(()=>archiveReport(login,sample('2027-01-01'),day,root),/已结束/);
  assert.throws(()=>archiveReport('../bad',report,day,root),/成员/);
  checkArchive(day,root);
  write(join(dir,'draft.json'),{});
  assert.throws(()=>checkArchive(day,root),/非报告/);
});

test('refresh archives all members before rollover, a retry is safe, and Pages excludes snapshots',t=>{
  const {root,report,archive,base,run}=checkout(t);
  const old=read(report);
  write(join(root,'data','Student2','profile.json'),{login:'Student2',id:2,resume:null});
  write(join(root,'data','Student2','report.json'),sample('2026-12-28'));
  const collision=join(archive,'2026-12','Student2','report.json');
  write(collision,sample());
  assert.throws(()=>run('scripts/refresh.mjs'),/归档冲突/);
  assert.deepEqual(read(report),old);
  write(collision,sample('2026-12-28'));
  run('scripts/refresh.mjs');
  run('scripts/check.mjs','--base',base);
  assert.deepEqual(read(report),emptyReport('2027-01'));
  const archived=join(archive,'2026-12',login,'report.json');
  assert.deepEqual(read(archived),old);
  assert.equal(run('scripts/refresh.mjs'),'');
  run('scripts/build.mjs');
  assert.equal(existsSync(join(root,'dist','archive')),false);
  assert.doesNotMatch(readFileSync(join(root,'dist','static','data.mjs'),'utf8'),/验证修复|2026-12/);
  write(archived,sample('2026-12-14'));
  assert.throws(()=>checkRollover(base,[{login,report:read(report)}],day,archive,root),/完整归档/);
});

test('a missed archived week can be added without editing the original archive or active report',t=>{
  const {root,report,archive,run}=checkout(t);
  run('scripts/refresh.mjs');
  const past=join(archive,'2026-12',login,'report.json');
  const cli=cmd=>run('scripts/report.mjs',cmd,login,'--supplement','--offline');
  cli('draft');
  const draft=join(root,'.local',login+'.2026-12-28.draft.json');
  assert.deepEqual(read(draft),emptyReport('2026-12'));
  const extra={...sample('2026-12-28'),monthly:null};
  write(draft,{...extra,daily:{'2026-12-22':'不属于那周'}});
  assert.throws(()=>cli('save'),/指定周/);
  assert.ok(existsSync(draft));
  assert.throws(()=>validateReport(extra,day),/同步更新月报/);
  write(draft,extra);
  cli('save');
  assert.match(cli('review'),/验证修复/);
  assert.throws(()=>cli('draft'),/补记过了/);
  assert.deepEqual(read(past),sample());
  assert.deepEqual(read(report),emptyReport('2027-01'));
  assert.deepEqual(read(join(archive,'2026-12',login,'2026-12-28.json')),extra);
  assert.deepEqual(weeklyStatus(login,day,root).missing,[{start:'2027-01-01',end:'2027-01-03'}]);
  checkArchive(day,archive);
});
