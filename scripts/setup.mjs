import {execFileSync} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {file,roster,validateResume} from './data.mjs';
import {gitSetting,identify} from './report.mjs';

const enabled=value=>!/^(?:off|no|false|0)$/i.test(value);
const setting=name=>gitSetting('superstudents.'+name,true);

export function setupStatus() {
  const members=roster();
  const login=identify(setting('login')||'-',members);
  const suggested=identify(gitSetting('user.name')||'-',members);
  const active=enabled(setting('reminders'));
  const repo=setting('resumeRepo'),url=setting('resumeUrl');
  return {configured:Boolean(login),login:login||null,suggested:suggested||null,members,
    weekly:active && enabled(setting('weeklyReminders')),
    resume:active && enabled(setting('resumeReminders')),
    personal:login && repo && repo.split('/')[0].toLowerCase()===login.toLowerCase()?{repo,url}:null};
}

function choice(value,fallback) {
  if (value===undefined) return fallback;
  if (value==='on' || value==='off') return value==='on';
  throw new Error('提醒选项请填 on 或 off');
}

export function planSetup(args,current) {
  const login=identify(args.login||current.login||'-',current.members);
  if (!login) throw new Error('请选择名单中的本人 GitHub 登录名。访客可以跳过配置。');
  const switching=current.login && current.login!==login;
  if (switching && !args.switch) throw new Error('此副本已绑定其他成员。确认切换账号后才能使用 --switch。');
  const weekly=choice(args.weekly,current.weekly),resume=choice(args.resume,current.resume);
  const old=switching?null:current.personal;
  const repo=args.repo==='none'?'':(args.repo??old?.repo??'');
  if (args.url && !repo) throw new Error('简历网址需要同时指定本人的仓库');
  let personal=null;
  if (repo) {
    if (repo.split('/')[0].toLowerCase()!==login.toLowerCase()) throw new Error('请使用本人名下的简历仓库，暂时没有可跳过');
    const url=args.url || (old?.repo===repo?old.url:'') || 'https://github.com/'+repo;
    validateResume({repo,url,pushedAt:null});
    personal={repo,url};
  }
  return {login,weekly,resume,personal};
}

function saveSettings(plan) {
  // Validate all choices before changing this clone's Git config. Never change
  // Git authorship, global preferences, tracked profiles or any remote.
  const {login,weekly,resume,personal}=plan;
  const settings={weeklyReminders:weekly,resumeReminders:resume,reminders:weekly||resume,
    resumeRepo:personal?.repo||'',resumeUrl:personal?.url||'',login};
  for (const [key,value] of Object.entries(settings)) {
    if (setting(key)===String(value)) continue;
    execFileSync('git',['config','--local','--replace-all','superstudents.'+key,String(value)],
      {cwd:file(),stdio:'pipe'});
  }
}

async function prompt(current) {
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try {
    console.log('只在本仓库配置本人身份和提醒。不会联网、生成简历或提交文件。');
    console.log(current.members.map((name,i)=>(i+1)+'. '+name).join('   '));
    const answer=(await rl.question('选择自己的编号或 GitHub 登录名，直接回车退出：')).trim();
    if (!answer) return;
    const login=current.members[Number(answer)-1]||answer;
    const confirm=async(label,previous)=>{
      const value=(await rl.question(label+(previous?' [Y/n] ':' [y/N] '))).trim();
      if (!value) return previous;
      if (/^(?:y|yes|是)$/i.test(value)) return true;
      if (/^(?:n|no|否)$/i.test(value)) return false;
      throw new Error('请输入 y 或 n');
    };
    const weekly=await confirm('每周首次使用时提醒我补上周缺项？',current.weekly);
    const resume=await confirm('每月最多提醒一次回顾简历？',current.resume);
    const repo=(await rl.question('个人简历仓库 owner/repo，可跳过，填 none 取消本地关联：')).trim();
    const url=repo && repo!=='none'?(await rl.question('个人简历 HTTPS 网址，可跳过：')).trim():'';
    const plan=planSetup({login,weekly:weekly?'on':'off',resume:resume?'on':'off',
      repo:repo||undefined,url,switch:true},current);
    console.log('本地账号',plan.login,'· 周报提醒',weekly?'开':'关','· 简历提醒',resume?'开':'关','· 简历仓库',plan.personal?.repo||'待关联');
    if (plan.personal) console.log(plan.personal.url);
    if (current.login && current.login!==plan.login) console.log('当前副本会从 '+current.login+' 切换到 '+plan.login+'，原有草稿会保留。');
    if (await confirm('确认保存到这个仓库的本地配置？',false)) return plan;
  } finally { rl.close(); }
}

async function main() {
  const {values}=parseArgs({options:{status:{type:'boolean'},switch:{type:'boolean'},
    login:{type:'string'},weekly:{type:'string'},resume:{type:'string'},repo:{type:'string'},url:{type:'string'}}});
  const current=setupStatus(),hasArgs=Object.keys(values).length>0;
  if (values.status || (!hasArgs && !process.stdin.isTTY)) return console.log(JSON.stringify(current,null,2));
  const plan=hasArgs?planSetup(values,current):await prompt(current);
  if (!plan) return console.log('已退出，设置保持不变。');
  saveSettings(plan);
  console.log('已完成本地配置。',plan.login,'· 周报提醒',plan.weekly?'开':'关','· 简历提醒',plan.resume?'开':'关');
  console.log(plan.personal?'个人简历地址只保存在本机。':'暂未设置本地简历地址，可随时补充。');
  console.log('请在 Codex 中信任项目并核对 Hook。可以随时运行 node scripts/setup.mjs 修改。');
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main().catch(error=>{console.error(error.message);process.exitCode=1;});
}
