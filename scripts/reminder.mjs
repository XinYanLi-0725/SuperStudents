import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {file, read, roster, loginRE} from './data.mjs';
import {gitSetting, identify} from './report.mjs';
import {monthOf, previousWeek, today} from '../site/calendar.mjs';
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

export function claimReminder(login, day=today(), root=file()) {
  if (!login) return;
  const {missing,start,notified}=weeklyStatus(login,day,root);
  if (notified || !missing.length) return;
  const directory=join(root,'.local','reminders',login);
  mkdirSync(directory,{recursive:true});
  // Parallel sessions and the two entry events share one exclusive claim.
  try { writeFileSync(join(directory,start),day+'\n',{flag:'wx'}); }
  catch (error) { if(error.code==='EEXIST') return; throw error; }
  const dates=missing.map(weekLabel).join('、');
  return '上周有哪些事值得记下来？'+dates+' 的周报还没整理。可以说「用 $student-report 帮我整理上周的工作」。';
}

export function notify() {
  // Discard hook input without decoding, saving or passing it to a model.
  if (!process.stdin.isTTY) process.stdin.resume();
  try {
    const message=claimReminder(localMember());
    if (message) console.log(JSON.stringify({systemMessage:message}));
  } catch {
    // Fail quietly on a missing checkout, incomplete draft, or read-only disk.
    // The interactive status command below still surfaces the error.
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const login=process.argv[2] ? identify(process.argv[2]) : localMember();
  if (login) console.log(JSON.stringify(weeklyStatus(login),null,2));
  else console.log('提醒已关闭或未匹配成员。请检查本仓库的 superstudents.login 和 superstudents.reminders。');
}
