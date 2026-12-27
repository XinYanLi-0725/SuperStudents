import {execFileSync} from 'node:child_process';
import {existsSync, unlinkSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {today, monthOf, weekOf, previousWeek, currentReport, emptyReport} from '../site/calendar.mjs';
import {file, read, write, roster, validateReport} from './data.mjs';
import {authenticatedLogin, collect, ghUser} from './github.mjs';
import {archiveReport} from './archive.mjs';
import {addNotes} from './notes.mjs';
import {showResume} from './resume.mjs';
import {omitLink,privacyReview,privacyHTML} from './privacy.mjs';

export function gitSetting(key, local = false) {
  try {
    return execFileSync('git', ['config', ...(local ? ['--local'] : []), '--get', key], {
      cwd: file(), encoding: 'utf8', stdio: ['ignore','pipe','ignore']
    }).trim();
  } catch { return ''; }
}

export function identify(explicit, members = roster(), config = gitSetting, githubLogin = ghUser) {
  const match = name => members.find(login => login.toLowerCase() === name.toLowerCase());
  if (explicit) return match(explicit);
  const chosen = config('superstudents.login', true);
  if (chosen) return match(chosen);
  const account = githubLogin();
  if (account) return match(account);
  return match(config('user.name'));
}
const fingerprint = report => createHash('sha256').update(JSON.stringify(report)).digest('hex');
function paths(login, supplement='') {
  const stem=login+(supplement?'.'+supplement:'');
  return {
    report: supplement ? file('archive',monthOf(supplement),login,supplement+'.json') : file('data', login, 'report.json'),
    archive: file('archive'),
    draft: file('.local', stem + '.draft.json'),
    base: file('.local', stem + '.base.json'),
    review: file('.local', stem + '.privacy.html'),
    notes: file('.local', stem + '.'+monthOf(supplement || today())+'.notes.json'),
    sources: file('.local', stem + '.sources.json')
  };
}

export function draft(login, day = today(), files = paths(login)) {
  const old = read(files.report), month = monthOf(day);
  if (month < old.month) throw new Error('本机日期早于报告月份，请检查系统时间');
  const base = {month, hash: fingerprint(old)};
  if (existsSync(files.draft)) {
    if (!existsSync(files.base) || !isDeepStrictEqual(read(files.base), base)) {
      throw new Error('有尚未合并的旧草稿，请对照最新报告保留有效修改，移走旧草稿后重试');
    }
    return files.draft;
  }
  write(files.base, base);
  write(files.draft, currentReport(old, day));
  return files.draft;
}

export function save(login, instant = new Date(), files = paths(login), reviewed='') {
  const day = today(instant), month = monthOf(day);
  const base = read(files.base), old = read(files.report), next = read(files.draft);
  if (next.month !== month || base.month !== month) throw new Error('仅能保存当月草稿');
  if (base.hash !== fingerprint(old)) throw new Error('报告已有更新，先合并本地草稿');
  if (old.month === month && old.weeks.some(w => !next.weeks?.some(n => w.start === n.start))) {
    throw new Error('请保留本月已有的周报');
  }
  if (old.month === month && old.monthly && !next.monthly) throw new Error('不能清空当月已有月报');
  checkPrivateSources(next,files,reviewed);
  const {updatedAt: ignoredOld, ...previous} = old;
  delete next.updatedAt;
  const changed = !isDeepStrictEqual(previous, next);
  if (changed && next.monthly) next.updatedAt = instant.toISOString();
  validateReport(next, day);
  if (old.month !== month) archiveReport(login,old,day,files.archive);
  if (changed) write(files.report, next);
  unlinkSync(files.draft);
  unlinkSync(files.base);
  return changed;
}

const optional=(path,fallback)=>path && existsSync(path) ? read(path) : fallback;
function reviewDraft(next,files) {
  const candidates=optional(files.sources,{sources:{}});
  const previous=optional(files.report,{evidence:{}});
  const known=[...Object.values(candidates.sources),...Object.values(previous.evidence)];
  const restricted = new Set(known.filter(s=>s.private).map(s=>s.url.toLowerCase()));
  for (const source of Object.values(next.evidence)) {
    if (!source.private && restricted.has(source.url.toLowerCase())) {
      throw new Error('请保留私有链接标识和统一标题，确认公开范围后再提交');
    }
  }
  return privacyReview(next,candidates,optional(files.notes,[]));
}

function checkPrivateSources(next,files,reviewed) {
  const review=reviewDraft(next,files);
  if (review.errors) throw new Error('有 '+review.errors+' 处内容未通过隐私检查，请运行 privacy 并改写');
  if (review.comparisons.length && reviewed!==review.digest) {
    throw new Error('草稿含私有链接或本地笔记，请运行 privacy，逐项核对本版内容后再保存');
  }
}

function supplementTarget(login, day) {
  const period=previousWeek(day).find(part=>monthOf(part.start)<monthOf(day));
  if (!period) throw new Error('上周都在当月，请更新正常周报');
  const {start}=period;
  const originals=[paths(login).report,file('archive',monthOf(start),login,'report.json')];
  for (const path of originals) {
    if (existsSync(path) && read(path).weeks.some(week=>week.start===start)) {
      throw new Error('该周已有记录，无需补记');
    }
  }
  return period;
}

function draftSupplement(files,start) {
  if (existsSync(files.report)) throw new Error('这周已经补记过了');
  if (!existsSync(files.draft)) write(files.draft,emptyReport(monthOf(start)));
  return files.draft;
}

function saveSupplement(login, files, day, start, reviewed) {
  const report=read(files.draft);
  validateReport(report,day,start);
  checkPrivateSources(report,files,reviewed);
  archiveReport(login,report,day,files.archive,start);
  unlinkSync(files.draft);
  return true;
}

async function main() {
  const [, , command = 'whoami', ...args] = process.argv;
  const supplied = args.find(arg => !arg.startsWith('--'));
  const login = identify(supplied);
  if (!login) {
    if (command === 'whoami') {
      console.log('未匹配成员。本人可运行 git config --local superstudents.login <GitHub登录名>');
      return;
    }
    throw new Error('未找到对应成员，请指定 GitHub 登录名');
  }
  const day = today();
  const period=args.includes('--supplement') ? supplementTarget(login,day) : null;
  const files = paths(login,period?.start);
  const option=name=>args.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
  if (command === 'whoami') {
    console.log(login);
  } else if (command === 'draft') {
    const path = period ? draftSupplement(files,period.start) : draft(login,day,files);
    console.log(login, day, period || weekOf(day), '草稿', path);
    console.log('还有哪些实验、阅读或讨论没有提交记录？请补充日期、做法和结论。可选笔记',files.notes);
    if (existsSync(files.sources) && read(files.sources).month!==read(path).month) unlinkSync(files.sources);
    if (!args.includes('--offline')) {
      const publicOnly=args.includes('--public-only');
      const account=publicOnly ? '' : await authenticatedLogin();
      const data = await collect(login, period?.end || day, undefined, read(path).evidence, account, period?.start);
      // A second, public-only collection must not drop the privacy context of
      // links already in the draft. Keep just those local classifications.
      const before=optional(files.sources,{sources:{}});
      const urls=new Set(Object.values(read(path).evidence).map(e=>e.url.toLowerCase()));
      for (const [id,entry] of Object.entries(before.sources)) {
        if (!entry.private || !urls.has(entry.url.toLowerCase()) || data.sources[id]) continue;
        data.sources[id]=entry;
        if (before.privateTitles?.[id]) data.privateTitles[id]=before.privateTitles[id];
      }
      write(files.sources, data);
      console.log('本地候选材料', files.sources, '尚未引用', data.unrecorded.length, '条');
      if (data.includePrivate) console.log('已尝试查询本人的私有贡献，仅保存在本地，公开链接前须逐次确认。');
      else if (!publicOnly) console.warn('未匹配本人的 GitHub 登录，本次只查询公开贡献。请本人检查 gh 或 GH_TOKEN。');
      for (const note of data.warnings) console.warn(note);
    }
  } else if (command==='notes') {
    const report=read(files.draft);
    if (!existsSync(files.notes)) write(files.notes,[]);
    const next=addNotes(report,read(files.notes),day,period?.start);
    if (!isDeepStrictEqual(report,next)) write(files.draft,next);
    console.log('只合并已填公开文字的笔记。请核对每日记录与周月概述。',files.notes);
  } else if (command==='omit') {
    write(files.draft,omitLink(read(files.draft),option('ref')));
    console.log('已从草稿移除该链接，相关文字仍保留。请核对并重新运行 privacy。');
  } else if (command==='privacy') {
    const review=reviewDraft(read(files.draft),files);
    writeFileSync(files.review,privacyHTML(login,review),{mode:0o600});
    console.log('仅限本机核对，勿转发',files.review);
    console.log('需修改',review.errors,'项，请核实',review.warnings,'项，私有链接',review.privateCount,'条');
    if (review.errors) process.exitCode=1;
    else if (review.comparisons.length) console.log('本人逐项确认后，本地 save 可加 --reviewed='+review.digest+'。这不授权推送或开 PR。');
  } else if (command === 'save') {
    const reviewed=option('reviewed');
    const changed = period ? saveSupplement(login,files,day,period.start,reviewed) : save(login,new Date(),files,reviewed);
    console.log(login, changed ? '已保存到 ' + files.report : '没有内容变化');
    if (changed && args.includes('--draft-resume')) {
      try { showResume(login); }
      catch { console.warn('报告已保存，简历素材生成失败，请单独运行 node scripts/resume.mjs '+login+' 排查。'); }
    }
  } else if (command === 'review') {
    const report=read(files.report);
    validateReport(report,day,period?.start);
    console.log('本地核对 · 待公开的报告内容和链接');
    console.log(login,report.month,report.monthly?.summary || (period?'归档补记':'无月报'));
    for (const item of report.monthly?.items || []) console.log('-',item.text);
    for (const block of report.weeks) {
      console.log(block.start,block.summary);
      for (const item of block.items) console.log('-',item.text);
    }
    for (const [date,text] of Object.entries(report.daily || {})) console.log(date,text);
    for (const entry of Object.values(report.evidence)) {
      console.log(entry.private?'[私有链接]':'[链接]',entry.date,entry.url);
    }
    console.log('每次推送和创建 PR 前，都要请本人明确同意本次具体内容。');
  } else {
    throw new Error('用法 node scripts/report.mjs whoami | draft | notes | privacy | omit | save | review [登录名]，归档补记另加 --supplement');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
