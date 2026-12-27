import {createHash} from 'node:crypto';
import {esc,asRepo} from '../site/report.mjs';

const blocked=[
  ['疑似密钥或凭据',/\b(?:github_pat_|gh[pousr]_|glpat-|sk-(?:proj-)?|xox[baprs]-)[\w-]{10,}|AKIA[A-Z0-9]{16}|-----BEGIN [\w ]*PRIVATE KEY-----|(?:password|(?:access[_-]?)?token|api[_-]?key|secret|密码|密钥)\s*[:=：]\s*\S+|\bbearer\s+[\w./+-]{8,}/i],
  ['个人邮箱',/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i],
  ['疑似个人号码',/(?<!\d)(?:\+?86[- ]?)?1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d)|(?<!\d)\d{17}[\dX](?!\d)/i],
  ['内网地址或本机路径',/\b(?:localhost|127\.0\.0\.1|(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2,3}|[\w.-]+\.(?:internal|local|corp))\b|[a-z]:[\\/]Users[\\/]|\/(?:home|Users)\/[^/\s]+\/|\\\\[\w.-]+\\/i],
  ['正文含网址，请将规范链接单独列入依据',/(?:https?|ssh|file|ftp):\/\/|git@github\.com:/i],
];
function risks(text) {
  const value=String(text).normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'');
  return blocked.filter(([,pattern])=>pattern.test(value)).map(([label])=>label);
}

export function checkResumeLink(url) {
  const parameters=[...url.searchParams].map(([name,value])=>name+'='+value).join(' ');
  if (risks(url.hostname+' '+parameters+' '+url.hash).length ||
      [...url.searchParams.keys()].some(key=>/^(?:sig|signature|auth|x-amz-.+)$/i.test(key))) {
    throw new Error('请使用可长期访问的公开简历链接，不含个人资料、授权参数或内网地址');
  }
}

function rows(report) {
  const result=[];
  const add=(where,text,refs=[])=>result.push({where,text,refs});
  for (const [date,text] of Object.entries(report.daily || {})) add(date,text);
  for (const block of [...report.weeks,report.monthly].filter(Boolean)) {
    const label=block.start ? block.start+' 周报' : '月报';
    add(label+'概述',block.summary);
    block.items.forEach((item,i)=>add(label+' '+(i+1),item.text,item.refs));
  }
  for (const [id,e] of Object.entries(report.evidence)) {
    add('依据 '+id,e.title,[id]);
    result.at(-1).url=e.url;
  }
  return result;
}

// Run even on hand-edited files in CI. Never echo the matched string to logs.
export function checkPublicText(report) {
  for (const {where,text} of rows(report)) {
    const reasons=risks(text);
    if (reasons.length) throw new Error(where+' 未通过隐私检查，'+reasons.join('、'));
  }
}

export function omitLink(report,id) {
  if (!Object.hasOwn(report.evidence,id) || !report.evidence[id].private) throw new Error('请选择草稿中的私有链接编号');
  const draft=structuredClone(report);
  delete draft.evidence[id];
  for (const block of [...draft.weeks,draft.monthly].filter(Boolean)) {
    for (const item of block.items) item.refs=item.refs.filter(ref=>ref!==id);
  }
  return draft;
}

export function privacyReview(report,candidates={},notes=[]) {
  const known=new Map();
  for (const [key,e] of Object.entries(candidates.sources || {})) {
    if (e.private) known.set(e.url.toLowerCase(),candidates.privateTitles?.[key]);
  }
  const links=Object.entries(report.evidence).filter(([,e])=>e.private || known.has(e.url.toLowerCase()));
  const names=[...new Set([...known.keys(),...links.map(([,e])=>e.url)].flatMap(url=>asRepo({url}).split('/')))];
  const titles=[...known.values()].map(t=>t?.trim().toLowerCase()).filter(Boolean);
  const lines=rows(report).map(row=>{
    const text=row.text.toLowerCase();
    const errors=risks(text), warnings=[];
    if (titles.some(t=>text===t || (t.length>=5 && text.includes(t)))) errors.push('含私有原始标题');
    if (names.some(n=>n.length>2 && text.includes(n.toLowerCase()))) warnings.push('疑似私有组织或项目名');
    if (/内部|客户|机密|保密|未公开|代号|生产环境|internal|confidential/i.test(text)) warnings.push('核对内部名称或细节');
    if (/\d/.test(text)) warnings.push('核对数字与指标口径');
    return {...row,errors,warnings};
  });
  const comparisons=links.map(([key,e])=>({
    label:key, raw:known.get(e.url.toLowerCase()) || '本地没有原始标题，请本人核对。',
    url:e.url, lines:lines.filter(r=>r.refs.includes(key) || r.where===e.date)
  }));
  for (const note of notes) comparisons.push({
    label:note.date+' · '+(note.kind||'笔记'),raw:note.raw||'未保存原文',
    lines:lines.filter(r=>r.where===note.date || (note.text && r.text.includes(note.text)))
  });
  const digest=createHash('sha256').update(JSON.stringify([report,comparisons])).digest('hex').slice(0,16);
  return {comparisons,lines,digest,errors:lines.filter(r=>r.errors.length).length,
    warnings:lines.filter(r=>r.warnings.length).length,privateCount:links.length};
}

export function privacyHTML(login,review) {
  const safe=text=>risks(text).length?'（敏感字段已遮盖）':esc(text);
  const line=r=>'<p><small>'+esc(r.where)+'</small> '+safe(r.text)+(r.url?'<br>'+esc(r.url):'')+
    [...r.errors,...r.warnings].map(msg=>' <b>'+esc(msg)+'</b>').join('')+'</p>';
  const pair=({label,raw,url,lines})=>'<section><div><small>'+esc(label)+'</small><details><summary>查看本地原文</summary><p>'+
    safe(raw)+'</p></details></div><div>'+(url?'<b>网址将公开组织名和仓库名</b><p>'+esc(url)+'</p>':'')+
    (lines.map(line).join('') || '没有对应的公开记录')+'</div></section>';
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;">'+
    '<title>本机隐私核对</title><style>body{max-width:1000px;margin:3em auto;padding:0 5%;font:16px/1.7 system-ui;color:#193637;overflow-wrap:anywhere}'+
    'section{display:grid;grid-template-columns:1fr 2fr;gap:20px;border-top:1px solid #cedcd6;padding:14px 0}section div:first-child{background:#edf7f2;padding:12px}'+
    'summary{color:#006546;cursor:pointer}small{color:#486562}b{color:#954000}p{margin:6px 0}@media(max-width:600px){section{grid-template-columns:1fr}}</style>'+
    '<main><h1>'+esc(login)+' · 发布前核对</h1><p>仅在本机查看，勿上传或转发。每条私有链接都可以保留、移除，或连同相关内容一起撤下。请告诉 Agent 你的选择。</p>'+
    '<p>需修改 '+review.errors+' 项 · 请核实 '+review.warnings+' 项 · 私有链接 '+review.privateCount+' 条。还请检查未标出的专有名词和数据。</p>'+
    (review.comparisons.length?'<h2>本地原文与拟公开内容</h2>'+review.comparisons.map(pair).join(''):'')+
    '<h2>全部拟公开文字</h2>'+review.lines.map(line).join('')+'</main></html>';
}
