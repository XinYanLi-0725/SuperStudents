import {execFileSync} from 'node:child_process';
import {existsSync, unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {today, monthOf, weekOf, currentReport} from '../site/calendar.mjs';
import {file, read, write, roster, validateReport} from './data.mjs';
import {collect, ghUser} from './github.mjs';

function gitSetting(key, local = false) {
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
function paths(login) {
  return {
    report: file('data', login, 'report.json'),
    draft: file('.local', login + '.draft.json'),
    base: file('.local', login + '.base.json'),
    sources: file('.local', login + '.sources.json')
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

export function save(login, instant = new Date(), files = paths(login)) {
  const day = today(instant), month = monthOf(day);
  const base = read(files.base), old = read(files.report), next = read(files.draft);
  if (next.month !== month || base.month !== month) throw new Error('仅能保存当月草稿');
  if (base.hash !== fingerprint(old)) throw new Error('报告已有更新，先合并本地草稿');
  if (old.month === month && old.weeks.some(w => !next.weeks?.some(n => w.start === n.start))) {
    throw new Error('请保留本月已有的周报');
  }
  if (old.month === month && old.monthly && !next.monthly) throw new Error('不能清空当月已有月报');
  const {updatedAt: ignoredOld, ...previous} = old;
  delete next.updatedAt;
  const changed = !isDeepStrictEqual(previous, next);
  if (changed && next.monthly) next.updatedAt = instant.toISOString();
  validateReport(next, day);
  if (changed) write(files.report, next);
  unlinkSync(files.draft);
  unlinkSync(files.base);
  return changed;
}

async function main() {
  const [, , command = 'whoami', ...args] = process.argv;
  const supplied = args.find(arg => arg !== '--offline');
  const login = identify(supplied);
  if (!login) {
    if (command === 'whoami') {
      console.log('未匹配成员。本人可运行 git config --local superstudents.login <GitHub登录名>');
      return;
    }
    throw new Error('未找到对应成员，请指定 GitHub 登录名');
  }
  const day = today(), files = paths(login);
  if (command === 'whoami') {
    console.log(login);
  } else if (command === 'draft') {
    const path = draft(login, day);
    console.log(login, day, weekOf(day), '草稿', path);
    if (existsSync(files.sources)) unlinkSync(files.sources);
    if (!args.includes('--offline')) {
      const data = await collect(login, day, undefined, read(path).evidence);
      write(files.sources, data);
      console.log('可选公开证据', files.sources, '尚未引用', data.unrecorded.length, '条', data.weeks);
      for (const note of data.warnings) console.warn(note);
    }
  } else if (command === 'save') {
    console.log(login, save(login) ? '已保存到 ' + files.report : '没有内容变化');
  } else {
    throw new Error('用法 node scripts/report.mjs whoami | draft [登录名] [--offline] | save [登录名]');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
