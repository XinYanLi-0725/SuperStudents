import {execFileSync} from 'node:child_process';
import {lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {file, json, loginRE, read, validateReport} from './data.mjs';
import {monthOf, weekOf} from '../site/calendar.mjs';
import {activityByDay, dayLong, monthLong, weekLabel, asRepo, sourceLabel} from '../site/report.mjs';

// GitHub renders each member's README. Keep the original structured record
// alongside it, and never interpret untrusted report text as Markdown or HTML.
const plain = text => text.replace(/[&<>!*_~\[\]\\`#|]/g, c=>'&#'+c.codePointAt(0)+';');
function markdown(login, report, day, supplement) {
  const title=login+' · '+monthLong(report.month)+(supplement?' · 周报补记':'');
  const lines = ['# '+title, '', '[完整记录]('+(supplement||'report')+'.json)', ''];
  function section(heading, block) {
    lines.push('## '+heading, '', plain(block.summary), '');
    for (const item of block.items) lines.push('- '+plain(item.text));
    lines.push('');
  }
  if (report.monthly) section('月报',report.monthly);
  for (const week of [...report.weeks].sort((a,b)=>a.start.localeCompare(b.start))) {
    section('周报 · '+weekLabel(weekOf(week.start)),week);
  }
  const days=activityByDay(report,day);
  if (days.size) lines.push('## 每日记录与链接','');
  for (const {date,note,links} of days.values()) {
    lines.push('- **'+dayLong(date)+'** '+plain(note || '相关记录'));
    for (const link of links) {
      const label = link.private ? '私有仓库 · 需权限' : asRepo(link);
      lines.push('  - ['+plain(label+' · '+sourceLabel(link))+']('+link.url+')');
    }
  }
  if (!days.size && !report.weeks.length && !report.monthly) lines.push('本月没有工作记录。');
  return lines.join('\n').trimEnd()+'\n';
}

function snapshot(login, report, day, root, supplement='') {
  if (!loginRE.test(login)) throw new Error('归档成员无效');
  validateReport(report,day,supplement);
  if (report.month>=monthOf(day)) throw new Error('仅归档已结束的月份');
  const dir=join(root,report.month,login);
  return {dir, entries:[
    [join(dir,(supplement||'report')+'.json'),json(report)],
    [join(dir,(supplement||'README')+'.md'),markdown(login,report,day,supplement)]
  ]};
}

// A retry can finish a partially written pair, but never replace a different
// snapshot. Any conflict leaves the active report or the local draft intact.
export function archiveReport(login, report, day, root=file('archive'), supplement='') {
  const {dir,entries}=snapshot(login,report,day,root,supplement);
  for (const part of [root,join(root,report.month),dir]) {
    mkdirSync(part,{recursive:true});
    if (!lstatSync(part).isDirectory()) throw new Error('归档路径不是普通目录');
  }
  for (const [path,content] of entries) {
    try { writeFileSync(path,content,{flag:'wx'}); }
    catch (error) {
      if (error.code!=='EEXIST') throw error;
      if (!lstatSync(path).isFile() || readFileSync(path,'utf8')!==content) {
        throw new Error('归档冲突，原记录已保留，请先核对 '+path);
      }
    }
  }
  return dir;
}

export function checkArchive(day, root=file('archive')) {
  for (const month of readdirSync(root,{withFileTypes:true})) {
    if (month.name==='README.md' && month.isFile()) continue;
    if (!month.isDirectory() || !/^\d{4}-\d{2}$/.test(month.name)) throw new Error('归档应按月份存放');
    const monthDir=join(root,month.name);
    for (const member of readdirSync(monthDir,{withFileTypes:true})) {
      if (!member.isDirectory() || !loginRE.test(member.name)) throw new Error('归档应按成员存放');
      const dir=join(monthDir,member.name);
      const files=readdirSync(dir,{withFileTypes:true});
      for (const item of files) {
        if (!item.isFile() || !/^(?:report\.json|README\.md|\d{4}-\d{2}-\d{2}\.(?:md|json))$/.test(item.name)) {
          throw new Error('归档中存在非报告文件 '+item.name);
        }
        const stem=item.name.split('.')[0];
        const source=join(dir,(stem==='README'?'report':stem)+'.json');
        if (!lstatSync(source,{throwIfNoEntry:false})?.isFile()) throw new Error('缺少归档原始记录 '+source);
        if (!item.name.endsWith('.json')) continue;
        const report=read(source);
        const extra=stem==='report'?'':stem;
        validateReport(report,day,extra);
        if (report.month!==month.name || report.month>=monthOf(day)) throw new Error('归档月份错误 '+source);
        if (!lstatSync(join(dir,(extra||'README')+'.md'),{throwIfNoEntry:false})?.isFile()) {
          throw new Error('缺少归档 Markdown '+source);
        }
      }
    }
  }
}

// Check the version on the target branch, even if a contributor edited JSON
// by hand instead of using the normal refresh or save command.
export function checkRollover(base, members, day, root=file('archive'), cwd=file()) {
  if (base!=='HEAD' && !/^[a-f0-9]{40}$/.test(base)) throw new Error('无效的归档对照版本');
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024});
  const tracked=new Set(git('ls-tree','-r','--name-only',base,'--','data').trim().split('\n'));
  for (const {login,report} of members) {
    const source='data/'+login+'/report.json';
    if (!tracked.has(source)) continue;
    const before=JSON.parse(git('show',base+':'+source).replace(/^\uFEFF/,''));
    if (before.month===report.month) continue;
    if (before.month>report.month) throw new Error(login+' 报告月份不能回退');
    const {entries}=snapshot(login,before,day,root);
    for (const [path,content] of entries) {
      if (!lstatSync(path,{throwIfNoEntry:false})?.isFile() || readFileSync(path,'utf8')!==content) {
        throw new Error(login+' 切月前需完整归档 '+before.month+' 的报告，缺失或不匹配 '+path);
      }
    }
  }
}
