import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {file, json, loginRE, read, roster, validateReport} from './data.mjs';
import {today} from '../site/calendar.mjs';
import {asRepo} from '../site/report.mjs';

// Read only this member's saved reports. No local prompts, notes, private
// titles, source caches or other members' files belong in a résumé.
function savedReports(login,root,day) {
  const active=read(join(root,'data',login,'report.json'));
  validateReport(active,day);
  const result=[active], archive=join(root,'archive');
  if (!existsSync(archive)) return result;
  for (const folder of readdirSync(archive,{withFileTypes:true})) {
    if (!folder.isDirectory() || !/^\d{4}-\d\d$/.test(folder.name)) continue;
    const dir=join(archive,folder.name,login);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir,{withFileTypes:true})) {
      if (!entry.isFile() || !/^(?:report|\d{4}-\d\d-\d\d)\.json$/.test(entry.name)) continue;
      if (entry.name==='report.json' && folder.name===active.month) continue;
      const report=read(join(dir,entry.name));
      validateReport(report,day,entry.name==='report.json'?'':entry.name.slice(0,10));
      if (report.month!==folder.name) throw new Error('归档月份与目录不一致');
      result.push(report);
    }
  }
  return result;
}

export function resumeData(login,reports) {
  if (!loginRE.test(login)) throw new Error('无效的简历账号');
  const groups=new Map();
  const sensitive=reports.flatMap(r=>Object.values(r.evidence).filter(e=>e.private)
    .flatMap(e=>asRepo(e).toLowerCase().split('/'))).filter(n=>n.length>2);
  let skipped=0;
  for (const report of [...reports].sort((a,b)=>b.month.localeCompare(a.month))) {
    const covered=new Set();
    const {month}=report;
    for (const block of [report.monthly,...report.weeks].filter(Boolean)) {
      for (const {text,refs} of block.items) {
        if (block.start && refs.length && refs.every(ref=>covered.has(ref))) continue;
        const sources=refs.map(ref=>report.evidence[ref]);
        if (sources.some(s=>s.private) || sensitive.some(n=>text.toLowerCase().includes(n))) {
          skipped++;
          continue;
        }
        if (!block.start) for (const ref of refs) covered.add(ref);
        const repos=[...new Set(sources.map(asRepo))];
        const key=repos.length===1?repos[0]:'研究与实践';
        const group=groups.get(key) || {title:key.split('/').at(-1),from:month,to:month,items:[]};
        group.from=month;
        groups.set(key,group);
        if (group.items.some(item=>item.text===text)) continue;
        const source=sources.find(s=>s.url.includes('/pull/')) || sources[0];
        group.items.push(source ? {text,link:source.url} : {text});
      }
    }
  }
  return {data:{version:1,login,projects:[...groups.values()]},skipped};
}

function markdown(data) {
  const clean=value=>value.replace(/[&<>!*_~\[\]\\`#|]/g,c=>'&#'+c.codePointAt(0)+';');
  const lines=['# '+data.login+' · 简历初稿','','[GitHub 主页](https://github.com/'+data.login+')',''];
  for (const project of data.projects) {
    const period=project.from===project.to?project.from:project.from+' 至 '+project.to;
    lines.push('## '+clean(project.title)+' · '+period,'');
    for (const {text,link} of project.items) lines.push('- '+clean(text)+(link?' [依据]('+link+')':''));
    lines.push('');
  }
  return lines.join('\n');
}

function createOnce(path,text) {
  try { writeFileSync(path,text,{flag:'wx',mode:0o600}); }
  catch (error) { if (error.code!=='EEXIST') throw error; }
}

export function prepareResume(login,root=file(),day=today()) {
  if (!loginRE.test(login)) throw new Error('无效的简历账号');
  const {data,skipped}=resumeData(login,savedReports(login,root,day));
  if (!data.projects.length) return {skipped,empty:true};
  const key=createHash('sha256').update(json(data)).digest('hex').slice(0,12);
  const folder=join(root,'.local','resumes',login);
  mkdirSync(folder,{recursive:true,mode:0o700});
  const source=join(folder,data.projects[0].to+'-'+key+'.json');
  const draft=join(root,'.local',login+'.resume.md');
  const existing=existsSync(draft);
  createOnce(source,json(data));
  createOnce(draft,markdown(data));
  return {source,draft,existing,skipped};
}

export function showResume(login) {
  const result=prepareResume(login);
  if (result.skipped) console.log('涉及私有项目的条目已跳过，请本人确认可复用的简历措辞。');
  if (result.empty) return console.log('还没有可直接写入简历的成果。请补充一个项目、本人做法和可验证的结果。');
  console.log(result.existing?'已保留现有简历草稿':'已生成本地简历初稿',result.draft);
  console.log('供 ResumeTemplate 选材的本地文件',result.source);
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const login=roster().find(s=>s.toLowerCase()===process.argv[2]?.toLowerCase());
  if (!login) throw new Error('请先确认本人身份，再运行 node scripts/resume.mjs 登录名');
  showResume(login);
}
