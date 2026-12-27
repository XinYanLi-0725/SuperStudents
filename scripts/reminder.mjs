import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {file, read, roster, loginRE} from './data.mjs';
import {gitSetting, identify} from './report.mjs';
import {monthOf, previousMonth, previousWeek, resumeState, today} from '../site/calendar.mjs';
import {weekLabel} from '../site/report.mjs';

function hasWeek(path, start) {
  if (!existsSync(path)) return false;
  const report=read(path);
  return report.month===monthOf(start) && Array.isArray(report.weeks) && report.weeks.some(w=>
    w.start===start && w.summary?.trim() && Array.isArray(w.items) && w.items.length &&
    w.items.every(item=>item.text?.trim()));
}

export function weeklyStatus(login, day=today(), root=file()) {
  if (!loginRE.test(login)) throw new Error('无效的提醒对象');
  const periods=previousWeek(day);
  const missing=periods.filter(({start})=>{
    const archive=join(root,'archive',monthOf(start),login);
    const candidates=[
      join(root,'data',login,'report.json'), join(archive,'report.json'),
      join(archive,start+'.json'), join(root,'.local',login+'.draft.json'),
      join(root,'.local',login+'.'+start+'.draft.json')
    ];
    return !candidates.some(path=>hasWeek(path,start));
  });
  const start=periods[0].start;
  const marker=join(root,'.local','reminders',login,start);
  return {login,start,end:periods.at(-1).end,missing,notified:existsSync(marker)};
}

// Local config only. Never call gh, fetch reports, or inspect a user's prompt.
export function localMember(config=gitSetting, members=roster()) {
  if (/^(?:false|off|no|0)$/i.test(config('superstudents.reminders',true))) return;
  return identify('',members,config,()=>'');
}

function claim(marker,day) {
  mkdirSync(dirname(marker),{recursive:true});
  // Parallel sessions and the two entry events share one exclusive claim.
  try { writeFileSync(marker,day+'\n',{flag:'wx'}); return true; }
  catch (error) { if(error.code==='EEXIST') return; throw error; }
}

export function claimReminder(login, day=today(), root=file()) {
  if (!login) return;
  const {missing,start,notified}=weeklyStatus(login,day,root);
  if (notified || !missing.length || !claim(join(root,'.local','reminders',login,start),day)) return;
  const dates=missing.map(weekLabel).join('、');
  return dates+' 的周报还没整理。可以说「用 $student-report 帮我整理上周的工作」。实验、读论文和讨论得出的结论也值得记下来。';
}

export function setupHint(root=file(),config=gitSetting,members=roster()) {
  if (/^(?:false|off|no|0)$/i.test(config('superstudents.reminders',true))) return;
  const configured=config('superstudents.login',true);
  if (configured && identify(configured,members)) return;
  if (!claim(join(root,'.local','setup-shown'),today())) return;
  return '第一次使用 SuperStudents？说「用 $student-setup 帮我配置」，或在项目根目录运行 node scripts/setup.mjs。只在本机设置身份和提醒，访客可以跳过。';
}

export function resumeStatus(login, day=today(), root=file(), config=gitSetting) {
  if (!loginRE.test(login)) throw new Error('无效的提醒对象');
  const profile=read(join(root,'data',login,'profile.json'));
  const previous=previousMonth(day);
  const last=join(root,'archive',previous,login,'report.json');
  const current=read(join(root,'data',login,'report.json'));
  const past=existsSync(last)?read(last):current.month===previous?current:null;
  const hasDraft=existsSync(join(root,'.local',login+'.resume.md'));
  const localRepo=config('superstudents.resumeRepo',true) || '';
  const linked=Boolean(profile.resume) || localRepo.toLowerCase().startsWith(login.toLowerCase()+'/');
  const overdue=resumeState(profile.resume,day)==='overdue';
  const notified=existsSync(join(root,'.local','resume-reminders',login,monthOf(day)));
  const action=!linked && !hasDraft ? 'start' : overdue ? 'overdue' : past?.monthly ? 'review' : null;
  return {action,hasDraft,linked,notified};
}

export function claimResumeReminder(login,day=today(),root=file(),config=gitSetting) {
  if (!login || /^(?:false|off|no|0)$/i.test(config('superstudents.resumeReminders',true))) return;
  const {action,notified}=resumeStatus(login,day,root,config);
  if (!action || notified || !claim(join(root,'.local','resume-reminders',login,monthOf(day)),day)) return;
  if (action==='start') return '想把做过的事写进第一份简历吗？可以说「用 $student-resume 从我的周报和月报生成本地初稿」。没有记录时，先聊一个你做过的项目。';
  const reason=action==='overdue'?'你的简历仓库超过半年没有更新了。':'上个月的工作已经可以回顾了。';
  return reason+'可以说「用 $student-resume 对照已有简历，列出值得补充的项目经历」。';
}

export function notify() {
  // Discard hook input without decoding, saving or passing it to a model.
  if (!process.stdin.isTTY) process.stdin.resume();
  try {
    const intro=setupHint();
    const login=gitSetting('superstudents.login',true) && localMember();
    const checks=/^(?:false|off|no|0)$/i.test(gitSetting('superstudents.weeklyReminders',true)) ?
      [claimResumeReminder] : [claimReminder,claimResumeReminder];
    const message=intro || checks.map(check=>{
      try { return check(login); } catch { return ''; }
    }).filter(Boolean).join('\n');
    if (message) console.log(JSON.stringify({systemMessage:message}));
  } catch {
    // Fail quietly on a missing checkout, incomplete draft, or read-only disk.
    // The interactive status command below still surfaces the error.
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const login=process.argv[2] ? identify(process.argv[2]) : localMember();
  if (login) console.log(JSON.stringify({...weeklyStatus(login),resume:resumeStatus(login)},null,2));
  else console.log('提醒已关闭或未匹配成员。请检查本仓库的 superstudents.login 和 superstudents.reminders。');
}
