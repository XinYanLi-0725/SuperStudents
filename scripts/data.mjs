import { readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDay, monthOf, today, weekOf } from '../site/calendar.mjs';
import {checkPublicText,checkResumeLink} from './privacy.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const file = (...parts) => resolve(root, ...parts);
export const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
export const json = obj => JSON.stringify(obj, null, 2) + '\n';

export function write(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = path + '.' + process.pid + '.tmp';
  writeFileSync(tmp, json(value), {flag: 'wx'});
  renameSync(tmp, path);
}

export const loginRE = /^(?!.*--)[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
export const repoRE = /^[a-z\d][a-z\d-]{0,38}\/(?!\.{1,2}$)[a-z\d_.-]{1,100}$/i;
export const sourceRE = /^https:\/\/github\.com\/([a-z\d-]+\/[a-z\d_.-]+)\/(commit\/[a-f0-9]{40}|(?:pull|issues)\/[1-9]\d*)$/i;
const own = (object, key) => Object.hasOwn(object, key);
function check(ok, message) {
  if (!ok) throw new Error(message);
}
function object(value, allowed, label) {
  check(value && typeof value === 'object' && !Array.isArray(value), label + ' 必须是对象');
  for (const key of Object.keys(value)) check(allowed.includes(key), label + ' 不支持字段 ' + key);
}
function line(value, max, label) {
  check(typeof value === 'string' && value === value.trim() && value.length > 0 &&
    [...value].length <= max && !/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(value),
    label + ' 需要 1–' + max + ' 个字符的单行文本');
}
const timestamp = value => typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value) &&
  isDay(value.slice(0, 10)) && Number.isFinite(Date.parse(value));

export function validateProfile(p, login) {
  object(p, ['login', 'id', 'resume'], login);
  check(p.login === login && loginRE.test(login), 'GitHub 用户名与目录名不一致');
  check(Number.isSafeInteger(p.id) && p.id > 0, 'GitHub 数字 ID 无效');
  validateResume(p.resume);
}

export function validateResume(r) {
  if (r === null) return;
  object(r, ['repo', 'url', 'pushedAt', 'unavailable'], 'resume');
  check(typeof r.repo === 'string' && repoRE.test(r.repo), '简历仓库格式应为 owner/repo');
  check(r.repo.toLowerCase()!=='intellistream/resumetemplate','请关联自己的简历仓库，公共模板不能作为个人简历');
  line(r.url, 1024, '简历链接');
  const url = new URL(r.url);
  check(url.protocol === 'https:' && !url.username && !url.password, '请使用公开的 HTTPS 简历链接');
  checkResumeLink(url);
  check(!/^https:\/\/(?:github\.com\/intellistream|lab\.sage\.org\.ai)\/resumetemplate(?:[/?#]|$)/i.test(url.href),
    '请填写个人简历地址，不能使用公共模板预览页');
  check(r.pushedAt === null || timestamp(r.pushedAt), 'pushedAt 必须是 UTC 时间或 null');
  if (own(r, 'unavailable')) check(typeof r.unavailable === 'boolean', 'unavailable 必须是布尔值');
}

export function validateReport(report, day = today(), supplementStart = '') {
  object(report, ['month', 'updatedAt', 'monthly', 'weeks', 'evidence', 'daily'], 'report');
  const {month, weeks, monthly, evidence} = report;
  check(typeof month === 'string' && isDay(month + '-01') && month <= monthOf(day), '月份无效或在未来');
  if (own(report, 'updatedAt')) {
    check(timestamp(report.updatedAt) && monthOf(today(report.updatedAt)) === month &&
      today(report.updatedAt) <= day, 'updatedAt 必须在报告月内且不晚于今天');
  }
  check(Array.isArray(weeks) && weeks.length <= 6, 'weeks 必须是当月周报数组');
  if (own(report,'daily')) {
    const notes = report.daily;
    check(notes && typeof notes === 'object' && !Array.isArray(notes), 'daily 必须按日期记录');
    for (const [date, note] of Object.entries(notes)) {
      check(isDay(date) && monthOf(date)===month && date<=day, date+' 不属于当月至今');
      line(note,180,date+' 当天工作');
    }
  }
  check(evidence && !Array.isArray(evidence) && typeof evidence === 'object', 'evidence 必须是对象');
  const seenURLs = new Set();
  for (const [key, item] of Object.entries(evidence)) {
    check(/^[A-Za-z0-9][\w-]{0,63}$/.test(key), '证据编号无效');
    object(item, ['url', 'date', 'title', 'private'], key);
    if (own(item,'private')) {
      check(item.private===true && item.title==='私有仓库记录', key+' 私有链接使用统一标题，不发布原始标题');
    }
    line(item.title, 240, key + ' 标题');
    check(isDay(item.date) && monthOf(item.date) === month && item.date <= day, key + ' 日期不属于当月至今');
    const match = typeof item.url === 'string' && sourceRE.exec(item.url);
    check(match && repoRE.test(match[1]) && !seenURLs.has(item.url.toLowerCase()), key + ' GitHub 证据链接无效或重复');
    seenURLs.add(item.url.toLowerCase());
  }
  const starts = new Set(), used = new Set();
  function section(block, weekly) {
    const label = weekly ? '周报' : '月报';
    object(block, weekly ? ['start', 'summary', 'items'] : ['summary', 'items'], label);
    if (weekly) {
      check(isDay(block.start) && monthOf(block.start) === month && block.start <= day &&
        weekOf(block.start).start === block.start && !starts.has(block.start),
        '重复或无效的周起始日 ' + block.start);
      starts.add(block.start);
    }
    line(block.summary, weekly ? 52 : 96, label + '概述');
    if (weekly) check(!/[。！？!?].+/u.test(block.summary), '周报概述只写一句话');
    check(Array.isArray(block.items) && block.items.length > 0, label + '需要工作条目');
    for (const item of block.items) {
      object(item, ['text', 'refs'], label + '条目');
      line(item.text, 360, label + '工作内容');
      check(Array.isArray(item.refs) && new Set(item.refs).size === item.refs.length, 'refs 必须是不重复的数组');
      for (const ref of item.refs) {
        check(typeof ref === 'string' && own(evidence, ref), '引用不存在 ' + ref);
        if (weekly) check(weekOf(evidence[ref].date).start === block.start, ref + ' 不在该周内');
        used.add(ref);
      }
    }
  }
  for (const week of weeks) section(week, true);
  if (monthly !== null) section(monthly, false);
  if (supplementStart) {
    check(month<monthOf(day) && monthly===null && !own(report,'updatedAt') &&
      weeks.length===1 && weeks[0].start===supplementStart, '归档补记只能包含指定的一周');
    check(Object.keys(report.daily || {}).every(d=>weekOf(d).start===supplementStart), '每日补记超出指定周');
  } else {
    check(!weeks.length || monthly !== null, '有周报时需同步更新月报');
  }
  for (const key of Object.keys(evidence)) check(used.has(key), '证据未被引用 ' + key);
  checkPublicText(report);
}

export function roster() {
  const logins = readdirSync(file('data'), {withFileTypes: true})
    .filter(entry => entry.isDirectory()).map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'));
  check(logins.length && logins.every(login => loginRE.test(login)), '成员目录为空或命名不正确');
  check(new Set(logins.map(x => x.toLowerCase())).size === logins.length, '重复的 GitHub 用户名');
  return logins;
}

export function team(day = today()) {
  const ids = new Set();
  return roster().map(login => {
    try {
      const profile = read(file('data', login, 'profile.json'));
      const report = read(file('data', login, 'report.json'));
      validateProfile(profile, login);
      check(!ids.has(profile.id), '重复的 GitHub 数字 ID');
      ids.add(profile.id);
      validateReport(report, day);
      return {...profile, report};
    } catch (error) {
      throw new Error(login + ' · ' + error.message, {cause: error});
    }
  });
}
