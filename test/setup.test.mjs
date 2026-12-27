import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,execSync} from 'node:child_process';
import {cpSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {file,read,write} from '../scripts/data.mjs';
import {emptyReport} from '../site/calendar.mjs';
import {planSetup} from '../scripts/setup.mjs';

const first={members:['Student','Other'],weekly:true,resume:true,login:null,personal:null};

test('configuration requires a roster identity and a safe personal target, with independent reminder options',()=>{
  const settings=planSetup({login:'student',weekly:'off',repo:'Student/cv'},first);
  assert.deepEqual(settings,{login:'Student',weekly:false,resume:true,
    personal:{repo:'Student/cv',url:'https://github.com/Student/cv'}});
  for (const args of [{login:'Visitor'},{repo:'Other/cv'},{repo:'intellistream/ResumeTemplate'},
    {url:'https://example.org/'},{weekly:'perhaps'},{repo:'Student/cv',url:'https://example.org/?token=demo'}]) {
    assert.throws(()=>planSetup({login:'Student',...args},first));
  }
  const existing={...first,...settings};
  assert.throws(()=>planSetup({login:'Other'},existing),/切换/);
  assert.equal(planSetup({login:'Other',switch:true},existing).personal,null);
  assert.equal(planSetup({repo:'none'},existing).personal,null);
  assert.deepEqual(planSetup({resume:'off'},existing),{...settings,resume:false});
});

test('a fresh clone gets one setup hint, persists only local config and respects separate opt-outs',t=>{
  const root=mkdtempSync(join(tmpdir(),'student setup '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for (const name of ['site','scripts','.gitignore','.codex/hooks.json']) cpSync(file(name),join(root,name),{recursive:true});
  const run=(program,args)=>execFileSync(program,args,{cwd:root,encoding:'utf8',stdio:'pipe'}).trim();
  const git=(...args)=>run('git',args);
  git('init','--quiet');
  git('config','--local','user.name','Student');
  for (const [index,login] of first.members.entries()) {
    write(join(root,'data',login,'profile.json'),{login,id:index+1,resume:null});
    write(join(root,'data',login,'report.json'),emptyReport('2026-01'));
  }
  git('add','--','.');
  const tree=git('write-tree');
  const setup=(...args)=>run(process.execPath,['scripts/setup.mjs',...args]);
  const status=()=>JSON.parse(setup('--status'));
  const hook=read(join(root,'.codex','hooks.json')).hooks.SessionStart[0].hooks[0].command;
  const notify=()=>execSync(hook,{cwd:join(root,'scripts'),encoding:'utf8',input:'{"prompt":"ignored"}',stdio:'pipe'}).trim();
  assert.equal(status().configured,false);
  assert.equal(status().suggested,'Student');
  assert.ok(!existsSync(join(root,'.local')));
  assert.match(notify(),/\$student-setup/);
  assert.equal(notify(),'');
  assert.throws(()=>setup('--login','Visitor'));
  assert.equal(status().configured,false);
  setup('--login','Student','--weekly','off','--resume','on');
  const message=notify();
  assert.match(message,/\$student-resume/);
  assert.doesNotMatch(message,/student-report|ignored/);
  assert.equal(notify(),'');
  setup('--weekly','on','--resume','off','--repo','Student/cv');
  assert.equal(status().personal.repo,'Student/cv');
  assert.match(notify(),/\$student-report/);
  assert.equal(notify(),'');
  assert.throws(()=>setup('--login','Other'));
  setup('--login','Other','--switch','--weekly','off');
  assert.equal(status().personal,null);
  assert.equal(notify(),'');
  assert.equal(git('config','--local','user.name'),'Student');
  assert.equal(git('diff','--name-only'),'');
  assert.equal(git('write-tree'),tree);
  assert.equal(git('ls-files','--others','--exclude-standard'),'');
  assert.equal(existsSync(join(root,'.local','Student.resume.md')),false);
});
