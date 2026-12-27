import {pathToFileURL} from 'node:url';
import {file, read, team, write, validateProfile} from './data.mjs';
import {today, monthOf, currentReport} from '../site/calendar.mjs';
import {github} from './github.mjs';
import {archiveReport} from './archive.mjs';
import {setupStatus} from './setup.mjs';

export async function updateResume(resume, request = github) {
  if (!resume) return null;
  const {repo, url} = resume;
  try {
    const data = await request('/repos/' + repo);
    if (data.private !== false || data.full_name?.toLowerCase() !== repo.toLowerCase() ||
        !data.pushed_at || !Number.isFinite(Date.parse(data.pushed_at))) {
      throw new Error('仓库不可公开读取，或尚无推送时间');
    }
    return {repo, url, pushedAt: new Date(data.pushed_at).toISOString()};
  } catch (error) {
    console.warn(repo, '未能核实简历更新时间', error.message);
    return {...resume, unavailable: true};
  }
}

export async function refresh(day = today()) {
  const members=team(day);
  // Finish all snapshots before clearing even one member's active record.
  for (const {login,report} of members) {
    if (report.month!==monthOf(day)) archiveReport(login,report,day);
  }
  for (const {login, report, resume, id} of members) {
    const current = currentReport(report, day);
    if (current !== report) {
      write(file('data', login, 'report.json'), current);
      console.log(login, report.month, '已归档，进入', current.month);
    }
    if (!resume) continue;
    const profile = {login, id, resume: await updateResume(resume)};
    validateProfile(profile, login);
    if (JSON.stringify(resume) !== JSON.stringify(profile.resume)) {
      write(file('data', login, 'profile.json'), profile);
      console.log(login, '已更新简历状态');
    }
  }
}

async function main() {
  const [command,login,repository,address]=process.argv.slice(2);
  let repo=repository,link=address;
  if (!command) return refresh();
  if (command==='resume' && repo==='--configured') {
    const local=setupStatus();
    if (!local.personal || login!==local.login) throw new Error('请先为本人配置个人简历仓库。');
    ({repo,url:link}=local.personal);
  }
  if (command !== 'resume' || !repo || !team().some(m => m.login === login)) {
    throw new Error('使用 node scripts/refresh.mjs resume <登录名> <owner/repo> [简历网址]');
  }
  const path = file('data', login, 'profile.json'), profile = read(path);
  profile.resume = {repo, url: link || 'https://github.com/' + repo, pushedAt: null};
  validateProfile(profile, login);
  profile.resume = await updateResume(profile.resume);
  if (profile.resume.unavailable) throw new Error('未保存，请确认简历仓库公开可用');
  validateProfile(profile, login);
  write(path, profile);
  console.log(login, '已关联简历', profile.resume.pushedAt);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
