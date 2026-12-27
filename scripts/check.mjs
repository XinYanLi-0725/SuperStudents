import {team} from './data.mjs';
import {today, monthOf, weekOf} from '../site/calendar.mjs';
import {checkArchive, checkRollover} from './archive.mjs';

const day = today(), members=team(day);
checkArchive(day);
if (process.argv[2]==='--base') checkRollover(process.argv[3],members,day);
for (const {login, report} of members) {
  const status = report.month !== monthOf(day) ? '旧月，待归档' :
    report.weeks.some(w => w.start === weekOf(day).start) ? '本周已记录' : '本周待更新';
  console.log(login, status, report.weeks.length + ' 份周报', Object.keys(report.evidence).length + ' 条依据');
}
