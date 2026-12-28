import test from 'node:test';
import assert from 'node:assert/strict';
import {collect} from '../scripts/github.mjs';
import {updateResume} from '../scripts/refresh.mjs';

const day='2026-12-27';
const commit=(sha,date,login='student')=>({
  sha:sha.repeat(40),author:{login},commit:{author:{date},message:'test\nprivate body'},
  repository:{private:false,full_name:'org/demo'},parents:[{}]
});
const pr={
  html_url:'https://github.com/org/demo/pull/13',created_at:'2026-12-23T10:00:00Z',
  user:{login:'Student'},pull_request:{merged_at:null},state:'open',title:'Improve demo'
};
const results = (...items)=>({total_count:items.length,items});

test('an archived-week supplement collects only author dates from the missing segment',async()=>{
  const result=await collect('Student','2026-12-31',async path=>{
    if (path.includes('/search/issues')) return results();
    return results(commit('a','2026-12-27T15:59:59Z'),commit('b','2026-12-27T16:00:00Z'),
      commit('c','2026-12-31T15:59:59Z'),commit('d','2026-12-31T16:00:00Z'));
  },{},'','2026-12-28');
  assert.deepEqual(Object.keys(result.sources).sort(),['bbbbbbbb','cccccccc']);
});

test('collect filters by author and month, skips merges, includes public PR work and deduplicates paths',async()=>{
  const first=commit('a','2026-11-30T16:00:00Z');
  const request=async path=>{
    if (path.startsWith('/search/commits')) {
      assert.match(decodeURIComponent(path),/is:public author:Student/);
      return results(first,commit('b','2026-11-30T15:59:59Z'),commit('c',day,'stranger'),
        {...commit('d',day),parents:[{},{}]},
        {...commit('e',day),repository:{private:true,full_name:'org/private'}},
        {...commit('f',day),repository:{private:false,full_name:'intellistream/SuperStudents'}});
    }
    if (path.startsWith('/search/issues')) return results(pr,{...pr,html_url:'https://elsewhere.example/x/y/pull/12'});
    assert.match(path,/^\/repos\/org\/demo\/pulls\/13\/commits/);
    return [first,commit('4','2026-12-23T01:00:00Z'),commit('5',day,'someone')];
  };
  const output=await collect('Student',day,request);
  assert.deepEqual(output.warnings,[]);
  assert.deepEqual(Object.keys(output.sources).sort(),['44444444','aaaaaaaa','pr-demo-13']);
  assert.equal(output.sources.aaaaaaaa.date,'2026-12-01');
  assert.equal(output.sources.aaaaaaaa.title,'test');
  assert.equal(output.prStatus['pr-demo-13'],'open');
  assert.deepEqual(output.weeks['2026-12-01'],['aaaaaaaa']);
  assert.equal(output.weeks['2026-12-21'].length,2);
});
test('merged PRs recover original commits across pages and deduplicate indexed SHAs',async()=>{
  const merged={...pr,state:'closed',pull_request:{merged_at:day}};
  const indexed=commit('a',day);
  const output=await collect('Student',day,async path=>{
    if(path.startsWith('/search/commits')) return results(indexed);
    if(path.startsWith('/search/issues')) return results(merged);
    if(path.endsWith('&page=1')) return [indexed,...Array.from({length:99},()=>commit('b',day,'other'))];
    assert.ok(path.endsWith('&page=2'));
    return [commit('c',day),commit('d','2026-11-25'),{...commit('e',day),parents:[{},{}]}];
  });
  assert.deepEqual(output.warnings,[]);
  assert.equal(output.prStatus['pr-demo-13'],'merged');
  assert.deepEqual(Object.keys(output.sources).sort(),['aaaaaaaa','cccccccc','pr-demo-13']);
});

test('a private PR opened last month can supply this month’s commits after merge',async()=>{
  const older={...pr,created_at:'2026-11-28',state:'closed',pull_request:{merged_at:day}};
  const output=await collect('Student',day,async (path,{authenticated})=>{
    if(path.startsWith('/search/')) return authenticated && path.startsWith('/search/issues') ? results(older) : results();
    assert.equal(authenticated,true);
    assert.match(path,/^\/repos\/org\/demo\/pulls\/13\/commits/);
    return [commit('a',day)];
  },{},'Student');
  assert.deepEqual(output.warnings,[]);
  assert.deepEqual(output.unrecorded,['aaaaaaaa']);
  assert.equal(output.sources.aaaaaaaa.private,true);
  assert.equal(output.sources.aaaaaaaa.title,'私有仓库记录');
});

test('collection reuses existing evidence keys and does not overwrite short hash collisions',async()=>{
  const existing = {pr13:{url:pr.html_url},aaaaaaaa:{url:'https://github.com/org/other/commit/'+'a'.repeat(40)}};
  const output = await collect('Student',day,async path=>{
    if(path.includes('/search/commits'))return results(commit('a',day));
    if(path.includes('/search/issues'))return results(pr);
    return [];
  },existing);
  assert.equal(output.sources.pr13.url,pr.html_url);
  assert.equal(output.prStatus.pr13,'open');
  assert.deepEqual(output.unrecorded,['aaaaaaaa-2']);
  assert.ok(!Object.hasOwn(output.sources,'aaaaaaaa'));
});
test('partial reads are reported as incomplete, not silent empty results',async()=>{
  const output=await collect('Student',day,async path=>{
    if(path.includes('/search/commits'))return {...results(),incomplete_results:true};
    if(path.includes('/search/issues'))return results(pr);
    throw new Error('offline');
  });
  assert.equal(output.warnings.length,2);
  assert.equal(output.sources['pr-demo-13'].url,pr.html_url);
});
test('résumé uses pushed_at, preserves a last-known date through failure and recovers',async t=>{
  t.mock.method(console,'warn',()=>{});
  const initial={repo:'org/resume',url:'https://example.org/me',pushedAt:'2025-10-31T10:00:00Z'};
  const temp=await updateResume(initial,async()=>{throw new Error('network');});
  assert.deepEqual(temp,{...initial,unavailable:true});
  const data={private:false,full_name:'Org/Resume',pushed_at:'2026-12-24T12:01:00Z',updated_at:'2026-12-27T11:00:00Z'};
  const ok=await updateResume(temp,async path=>{
    assert.equal(path,'/repos/org/resume'); return data;
  });
  assert.deepEqual(ok,{...initial,pushedAt:'2026-12-24T12:01:00.000Z'});
  const hidden=await updateResume(initial,async()=>({...data,private:true}));
  assert.deepEqual(hidden,temp);
  assert.equal(await updateResume(null,async()=>assert.fail('No request without a résumé')),null);
});

test('authenticated personal analysis keeps private messages local and covers feature branches',async()=>{
  const title='internal-only original title';
  const privateCommit={...commit('7',day),repository:{private:true,full_name:'org/internal'}};
  privateCommit.commit.message=title+'\nraw body';
  const privatePR={...pr,title,html_url:'https://github.com/org/internal/pull/17'};
  const requested=[];
  const output=await collect('Student',day, async (path,{authenticated})=>{
    const q=decodeURIComponent(path);
    requested.push(q);
    if (q.includes('is:public')) {
      assert.equal(authenticated,false);
      return results();
    }
    assert.equal(authenticated,true);
    if (q.includes('/search/commits')) return results(privateCommit,{...commit('8',day,'other'),repository:privateCommit.repository});
    if (q.includes('/search/issues')) return results(privatePR);
    if (q.includes('/pulls/17/commits')) return [privateCommit,commit('9',day)];
    assert.fail('unexpected endpoint');
  },{},'student');
  assert.equal(output.includePrivate,true);
  assert.equal(requested.filter(q=>q.includes('is:private author:Student')).length,2);
  assert.equal(Object.keys(output.sources).length,3);
  for (const source of Object.values(output.sources)) {
    assert.ok(source.private);
    assert.equal(source.title,'私有仓库记录');
    assert.ok(source.url.startsWith('https://github.com/org/internal/'));
  }
  assert.ok(!JSON.stringify(output.sources).includes(title));
  assert.equal(output.privateTitles['77777777'],title);
  assert.equal(output.privateTitles['private-pr-17'],title);
  assert.ok(!JSON.stringify(output).includes('raw body'));
});
test('local login overrides never authorize private access for a different member', async()=>{
  for(const account of ['','AnotherUser']){
    const output=await collect('Student',day,async (path,options)=>{
      assert.ok(decodeURIComponent(path).includes('is:public'));
      assert.equal(options.authenticated,false);
      return results();
    },{},account);
    assert.ok(!output.includePrivate);
    assert.equal(Object.keys(output.privateTitles).length,0);
  }
});
test('a failed private request preserves public contributions and emits a scoped warning', async()=>{
  const output=await collect('Student',day,async (path,options)=>{
    if(options.authenticated)throw new Error('sensitive repo name');
    if(path.includes('/commits'))return results(commit('a',day));
    return results();
  },{},'Student');
  assert.equal(Object.keys(output.sources).length,1);
  assert.match(output.warnings.join(''),/私有贡献查询不完整/);
  assert.doesNotMatch(JSON.stringify(output),/sensitive repo name/);
});
