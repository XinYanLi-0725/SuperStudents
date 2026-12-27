import {team} from './data.mjs';
import {today, monthOf, weekOf} from '../site/calendar.mjs';

const day = today();
for (const {login, report} of team(day)) {
  const status = report.month !== monthOf(day) ? '旧月，将清空' :
    report.weeks.some(w => w.start === weekOf(day).start) ? '本周已记录' : '本周待更新';
  console.log(login, status, report.weeks.length + ' 份周报', Object.keys(report.evidence).length + ' 条依据');
}
