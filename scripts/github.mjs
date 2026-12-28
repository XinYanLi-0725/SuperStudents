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

function ghApi(path) {
  return JSON.parse(execFileSync('gh', ['api','--hostname','github.com',path], {
    encoding: 'utf8', stdio: ['ignore','pipe','ignore'], timeout: 20000, maxBuffer: 16 * 1024 * 1024
  }));
}

export async function github(path, {authenticated = false} = {}) {
  if (path!=='/user' && !/^\/(?:repos|search)\//.test(path)) throw new Error('GitHub API 路径无效');
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (authenticated && !token) {
    try { return ghApi(path); }
    catch { throw new Error('无法使用 GitHub CLI 读取授权内容，请核对登录和仓库权限'); }
  }
  const headers = {Accept: 'application/vnd.github+json', 'User-Agent': 'SuperStudents'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch('https://api.github.com' + path, {
    headers, signal: AbortSignal.timeout(20000), redirect: 'error'
  });
  if (!response.ok) {
    if (!token && (response.status === 403 || response.status === 429)) {
      try {
        return ghApi(path);
      } catch { /* Keep the public API diagnostic if gh is not signed in. */ }
    }
    const hint = (response.status === 403 || response.status === 429) ?
      '，请检查公开 API 限额，稍后重试或在本地配置 GH_TOKEN' : '';
    throw new Error('GitHub API ' + response.status + ' ' + path.split('?')[0] + hint);
  }
  return response.json();
}

// Match the account from the credential actually used for private reads.
// A local Git name or an explicit CLI login alone is not a private-data grant.
export async function authenticatedLogin(request = github) {
  try { return (await request('/user',{authenticated:true})).login || ''; }
  catch { return ''; }
}

const cleanTitle = text => [...text.split('\n')[0].replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
  .trim()].slice(0, 240).join('') || 'GitHub';
const same = (a, b) => a?.toLowerCase() === b.toLowerCase();

export async function collect(login, day = today(), request = github, existing = {}, account = '', firstDay = monthOf(day)+'-01') {
  const month = monthOf(day), from = shift(firstDay, -1);
  const rows = new Map(), warnings = [], pulls = [];
  const mine = (author, when) => same(author?.login, login) && monthOf(when) === month && when >= firstDay && when <= day;
  const inScope = repo => repoRE.test(repo) && !same(repo, 'intellistream/SuperStudents');
  function addCommit(repo, item, restricted) {
    const date = today(item.commit.author.date);
    if (!inScope(repo) || !mine(item.author, date) || item.parents.length > 1 ||
        !/^[a-f0-9]{40}$/.test(item.sha)) return;
    const url = 'https://github.com/' + repo + '/commit/' + item.sha;
    if (!rows.has(item.sha)) rows.set(item.sha, {
      key: item.sha.slice(0, 8), date, url, title: cleanTitle(item.commit.message), restricted
    });
  }
  async function search(type, terms, sort, restricted) {
    const q = encodeURIComponent((restricted ? 'is:private' : 'is:public') + ' author:' + login + ' ' + terms);
    const found = [];
    for (let page = 1; page <= 10; page++) {
      const result = await request('/search/' + type + '?q=' + q + '&sort=' + sort +
        '&order=desc&per_page=100&page=' + page, {authenticated:restricted});
      if (result.incomplete_results) warnings.push(type + ' 搜索可能不完整');
      found.push(...result.items);
      if (found.length >= result.total_count || result.items.length < 100) break;
      if (page === 10) warnings.push(type + ' 超过 GitHub 搜索上限');
    }
    return found;
  }

  async function searchScope(restricted) {
    const commits = await search('commits', 'author-date:' + from + '..' + day, 'author-date', restricted);
    for (const row of commits) {
      if (row.repository.private === restricted) addCommit(row.repository.full_name, row, restricted);
    }
    // The commit index omits many feature branches. Also look at authored PRs.
    const issues = await search('issues', 'is:pr updated:>=' + from, 'updated', restricted);
    for (const pr of issues) {
      const match = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)$/.exec(pr.html_url);
      if (!match || !inScope(match[1]) || !same(pr.user.login, login)) continue;
      const [, repo, number] = match;
      const date = today(pr.created_at);
      const state = pr.pull_request.merged_at ? 'merged' : pr.state;
      if (mine(pr.user, date)) {
        const key = restricted ? 'private-pr-' + number :
          'pr-' + repo.split('/')[1].replace(/[^a-z0-9-]/gi, '-').slice(0, 36) + '-' + number;
        rows.set(pr.html_url, {key, date, url: pr.html_url, title: cleanTitle(pr.title), state, restricted});
      }
      // Squash and rebase merges can leave the original SHAs off the default
      // branch. addCommit deduplicates SHAs already found by commit search.
      pulls.push({repo, number, restricted});
    }
  }
  await searchScope(false);
  const includePrivate = same(account,login);
  if (includePrivate) {
    try { await searchScope(true); }
    catch { warnings.push('私有贡献查询不完整，请本人核实仓库访问权限或补充记录'); }
  }
  for (const {repo, number, restricted} of pulls) {
    // Construct the API path from validated identifiers rather than following URLs.
    try {
      for (let page = 1; page <= 3; page++) {
        const data = await request('/repos/' + repo + '/pulls/' + number +
          '/commits?per_page=100&page=' + page,{authenticated:restricted});
        for (const row of data) addCommit(repo, row, restricted);
        if (data.length < 100) {
          if (page === 3 && data.length === 50) warnings.push((restricted?'私有 PR':repo + '#' + number) + ' 可能超过 250 条提交');
          break;
        }
      }
    } catch (error) {
      warnings.push(restricted ? '私有 PR 提交列表不完整，请本人核实' : repo + '#' + number + ' 提交列表不完整，' + error.message);
    }
  }
  // A member may already have assigned a different short ID to the same URL.
  const byURL = new Map(Object.entries(existing).map(([key, item])=>[item.url.toLowerCase(),key]));
  const sources = Object.create(null), notes = Object.create(null), weeks = {}, unrecorded = [];
  const privateTitles = Object.create(null);
  for (const {key, state, date, title, url, restricted} of [...rows.values()].sort((a,b) => b.date.localeCompare(a.date))) {
    let id = byURL.get(url.toLowerCase()), n = 1;
    if (!id) {
      id = key;
      while (Object.hasOwn(sources,id) || Object.hasOwn(existing,id)) id = key + '-' + (++n);
      unrecorded.push(id);
    }
    if (restricted) {
      privateTitles[id] = title;
      sources[id] = {date, title:'私有仓库记录', url, private:true};
    } else {
      sources[id] = {date, title, url};
    }
    if (state) notes[id] = state;
    (weeks[weekOf(date).start] ??= []).push(id);
  }
  return {login, day, month, currentWeek: weekOf(day), warnings: [...new Set(warnings)],
    weeks, prStatus: notes, unrecorded, sources, includePrivate, privateTitles};
}
