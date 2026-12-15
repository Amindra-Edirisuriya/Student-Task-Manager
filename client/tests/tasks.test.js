import { test, expect } from 'bun:test'
import { due, dayKey, shift, overdue, byDate, weekStart, days, countdown, matches } from '../src/tasks.js'

test('API dates remain calendar dates and local today uses local time', () => {
  expect(due({ dueDate: '2026-12-15T00:00:00.000Z' })).toBe('2026-12-15')
  expect(dayKey(new Date(2026, 11, 15, 0, 5))).toBe('2026-12-15')
  expect(dayKey(new Date(2026, 11, 15, 23, 55))).toBe('2026-12-15')
})
test('only unfinished tasks before today are overdue', () => {
  const today = '2026-04-01'
  expect(overdue({ dueDate: '2026-03-31', status: 'in-progress' }, today)).toBe(true)
  expect(overdue({ dueDate: '2026-03-31', status: 'done' }, today)).toBe(false)
  expect(overdue({ dueDate: today }, today)).toBe(false)
  expect(overdue({ dueDate: null }, today)).toBe(false)
})
test('Monday weeks and countdowns cross months, leap days and years', () => {
  expect(shift('2024-02-28', 1)).toBe('2024-02-29')
  expect(days(weekStart('2027-01-03'), 7)[0]).toBe('2026-12-28')
  expect(countdown('2027-01-01', '2026-12-31')).toBe('Tomorrow')
  expect(countdown('2026-12-31', '2027-01-01')).toBe('1 day late')
})
test('sort deadlines chronologically and put undated tasks last', () => {
  const dates = [null, '2026-03-01', '2026-02-01']
  expect(
    dates
      .map((dueDate) => ({ dueDate }))
      .sort(byDate)
      .map(due),
  ).toEqual(['2026-02-01', '2026-03-01', ''])
})
test('search matches both title and notes without case sensitivity', () => {
  const task = { title: 'Final report', description: 'Include the diagrams' }
  expect(matches(task, ' report ')).toBe(true)
  expect(matches(task, 'DIAGRAM')).toBe(true)
  expect(matches(task, 'statistics')).toBe(false)
})
