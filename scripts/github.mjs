import { execFileSync } from 'node:child_process';
import { today, monthOf, shift, weekOf } from '../site/calendar.mjs';
import { repoRE } from './data.mjs';

export function ghUser() {
  try {
    return execFileSync('gh', ['api', 'user', '--jq', '.login'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 12000
    }).trim();
  } catch { return ''; }
}

export async function github(path) {
  if (!/^\/(?:repos|search)\//.test(path)) throw new Error('GitHub API 路径无效');
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  const headers = {Accept: 'application/vnd.github+json', 'User-Agent': 'SuperStudents'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch('https://api.github.com' + path, {
    headers, signal: AbortSignal.timeout(20000), redirect: 'error'
  });
  if (!response.ok) {
    if (!token && (response.status === 403 || response.status === 429)) {
      try {
        return JSON.parse(execFileSync('gh', ['api','--hostname','github.com',path], {
          encoding: 'utf8', stdio: ['ignore','pipe','ignore'], timeout: 20000, maxBuffer: 16 * 1024 * 1024
        }));
      } catch { /* Keep the public API diagnostic if gh is not signed in. */ }
    }
    const hint = (response.status === 403 || response.status === 429) ?
      '，请检查公开 API 限额，稍后重试或在本地配置 GH_TOKEN' : '';
    throw new Error('GitHub API ' + response.status + ' ' + path.split('?')[0] + hint);
  }
  return response.json();
}

const cleanTitle = text => [...text.split('\n')[0].replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
  .trim()].slice(0, 240).join('') || 'GitHub';
const same = (a, b) => a?.toLowerCase() === b.toLowerCase();

export async function collect(login, day = today(), request = github, existing = {}) {
  const month = monthOf(day), from = shift(month + '-01', -1);
  const rows = new Map(), warnings = [], pulls = [];
  const mine = (author, when) => same(author?.login, login) && monthOf(when) === month && when <= day;
  const inScope = repo => repoRE.test(repo) && !same(repo, 'intellistream/SuperStudents');
  function addCommit(repo, item) {
    const date = today(item.commit.author.date);
    if (!inScope(repo) || !mine(item.author, date) || item.parents.length > 1 ||
        !/^[a-f0-9]{40}$/.test(item.sha)) return;
    const url = 'https://github.com/' + repo + '/commit/' + item.sha;
    if (!rows.has(item.sha)) rows.set(item.sha, {
      key: item.sha.slice(0, 8), date, url, title: cleanTitle(item.commit.message)
    });
  }
  async function search(type, terms, sort) {
    const q = encodeURIComponent('is:public author:' + login + ' ' + terms);
    const found = [];
    for (let page = 1; page <= 10; page++) {
      const result = await request('/search/' + type + '?q=' + q + '&sort=' + sort +
        '&order=desc&per_page=100&page=' + page);
      if (result.incomplete_results) warnings.push(type + ' 搜索可能不完整');
      found.push(...result.items);
      if (found.length >= result.total_count || result.items.length < 100) break;
      if (page === 10) warnings.push(type + ' 超过 GitHub 搜索上限');
    }
    return found;
  }

  const commits = await search('commits', 'author-date:' + from + '..' + day, 'author-date');
  for (const row of commits) {
    if (row.repository.private === false) addCommit(row.repository.full_name, row);
  }

  // The commit index omits many feature branches. Also look at authored PRs.
  const issues = await search('issues', 'is:pr updated:>=' + from, 'updated');
  for (const pr of issues) {
    const match = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)$/.exec(pr.html_url);
    if (!match || !inScope(match[1]) || !same(pr.user.login, login)) continue;
    const [, repo, number] = match;
    const date = today(pr.created_at);
    const state = pr.pull_request.merged_at ? 'merged' : pr.state;
    if (mine(pr.user, date)) {
      const key = 'pr-' + repo.split('/')[1].replace(/[^a-z0-9-]/gi, '-').slice(0, 36) + '-' + number;
      rows.set(pr.html_url, {key, date, url: pr.html_url, title: cleanTitle(pr.title), state});
    }
    if (state !== 'merged') pulls.push({repo, number});
  }
  for (const {repo, number} of pulls) {
    // Only follow PRs from the public search result. Never follow an API-supplied URL.
    try {
      for (let page = 1; page <= 3; page++) {
        const data = await request('/repos/' + repo + '/pulls/' + number +
          '/commits?per_page=100&page=' + page);
        for (const row of data) addCommit(repo, row);
        if (data.length < 100) {
          if (page === 3 && data.length === 50) warnings.push(repo + '#' + number + ' 可能超过 250 条提交');
          break;
        }
      }
    } catch (error) {
      warnings.push(repo + '#' + number + ' 提交列表不完整，' + error.message);
    }
  }
  // A member may already have assigned a different short ID to the same URL.
  const byURL = new Map(Object.entries(existing).map(([key, item])=>[item.url.toLowerCase(),key]));
  const sources = Object.create(null), notes = Object.create(null), weeks = {}, unrecorded = [];
  for (const {key, state, date, title, url} of [...rows.values()].sort((a,b) => b.date.localeCompare(a.date))) {
    let id = byURL.get(url.toLowerCase()), n = 1;
    if (!id) {
      id = key;
      while (Object.hasOwn(sources,id) || Object.hasOwn(existing,id)) id = key + '-' + (++n);
      unrecorded.push(id);
    }
    sources[id] = {date, title, url};
    if (state) notes[id] = state;
    (weeks[weekOf(date).start] ??= []).push(id);
  }
  return {login, day, month, currentWeek: weekOf(day), warnings: [...new Set(warnings)], weeks, prStatus: notes, unrecorded, sources};
}
