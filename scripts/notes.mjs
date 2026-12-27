import {isDay, monthOf, weekOf} from '../site/calendar.mjs';

// raw is optional local context. Only the explicitly selected text can cross
// into a draft. The original fields never get copied onto a report object.
export function addNotes(draft, notes, day, supplement='') {
  if (!Array.isArray(notes)) throw new Error('非代码笔记应为数组');
  const report=structuredClone(draft);
  for (const [index,note] of notes.entries()) {
    const {date,kind,text,summary}=note || {};
    const fail=reason=>{throw new Error('非代码笔记第 '+(index+1)+' 条'+reason);};
    if (!isDay(date) || date>day || monthOf(date)!==report.month ||
        (supplement && weekOf(date).start!==supplement)) fail('的日期不在本次报告范围内');
    if (text===undefined || text==='') continue;
    if (typeof kind!=='string' || !/^[\p{L}]{1,8}$/u.test(kind) ||
        typeof text!=='string' || !text.trim() || text!==text.trim() || /\p{Cc}/u.test(text)) {
      fail('需要简短的类别和一行可公开的结论');
    }
    const line=kind+' · '+text, start=weekOf(date).start;
    const summaryText=summary ?? text;
    let week=report.weeks.find(w=>w.start===start);
    if (!week) {
      if (typeof summaryText!=='string' || !summaryText.trim() || [...summaryText].length>52 ||
          /[。！？!?].+|\p{Cc}/u.test(summaryText)) fail('请补充不超过 52 字的一句话 summary');
      week={start,summary:summaryText,items:[]};
      report.weeks.push(week);
      report.weeks.sort((a,b)=>b.start.localeCompare(a.start));
    }
    if (!supplement) report.monthly ??= {summary:week.summary,items:[]};
    for (const block of [week,report.monthly].filter(Boolean)) {
      if (!block.items.some(item=>item.text===line)) block.items.push({text:line,refs:[]});
    }
    report.daily ??= {};
    const prior=report.daily[date] || '';
    const next=!prior ? line : prior.includes(line) ? prior : prior+' '+line;
    if ([...next].length>180) fail('与当天的已有内容合计超过 180 字，请先合并或精简');
    report.daily[date]=next;
  }
  return report;
}
