import test from 'node:test';
import assert from 'node:assert/strict';
import {today, weekOf, currentReport, elapsedWeeks, halfYearAfter, resumeState, shift, isDay, monthEnd} from '../site/calendar.mjs';

test('Beijing month starts at 16:00 UTC on the previous date', () => {
  assert.equal(today('2026-12-31T15:59:59Z'), '2026-12-31');
  assert.equal(today('2026-12-31T16:00:00Z'), '2027-01-01');
  assert.equal(today('2026-12-27T16:00:00Z'), '2026-12-28');
  assert.equal(isDay('2025-02-29'),false);
  assert.equal(isDay('2024-02-29'),true);
});

test('months trim weeks on both ends and keep all previous weeks in reverse order', () => {
  assert.deepEqual(weekOf('2026-12-01'),{start:'2026-12-01',end:'2026-12-06'});
  assert.deepEqual(weekOf('2026-12-27'),{start:'2026-12-21',end:'2026-12-27'});
  assert.deepEqual(weekOf('2026-12-28'),{start:'2026-12-28',end:'2026-12-31'});
  assert.deepEqual(weekOf('2027-01-01'),{start:'2027-01-01',end:'2027-01-03'});
  assert.equal(elapsedWeeks('2025-03-31').length,6);
  assert.equal(elapsedWeeks('2027-01-01').length,1);
  for (const month of ['2024-02','2025-02','2025-03','2026-11','2026-12','2027-01']) {
    const end=monthEnd(month);
    let cursor=month + '-01';
    for (const span of elapsedWeeks(end).reverse()) {
      assert.equal(span.start,cursor);
      assert.ok(span.end>=span.start && span.end<=shift(span.start,6));
      cursor=shift(span.end,1);
    }
    assert.equal(cursor, shift(end,1));
  }
});

test('a stale build hides all prior-month evidence immediately', () => {
  const report={month:'2026-12',weeks:[{start:'2026-12-01'}],monthly:{summary:'去年'},evidence:{ref:'old'}};
  assert.equal(currentReport(report,'2026-12-31'),report);
  assert.deepEqual(currentReport(report,'2027-01-01'),{month:'2027-01',weeks:[],monthly:null,evidence:{}});
});

test('résumé age uses six civil months, clamps short months, and distinguishes missing and unknown', () => {
  assert.equal(halfYearAfter('2023-08-31'),'2024-02-29');
  assert.equal(halfYearAfter('2024-08-31'),'2025-02-28');
  assert.equal(halfYearAfter('2024-02-29'),'2024-08-29');
  const r={pushedAt:'2026-06-26T16:05:00Z'};
  assert.equal(resumeState(r,'2026-12-27'),'fresh');
  assert.equal(resumeState(r,'2026-12-28'),'overdue');
  assert.equal(resumeState(null,'2026-12-28'),'missing');
  assert.equal(resumeState({pushedAt:null},'2026-12-28'),'unknown');
  assert.equal(resumeState({...r,unavailable:true},'2026-12-27'),'unknown');
  assert.equal(resumeState({...r,unavailable:true},'2026-12-28'),'overdue');
});
