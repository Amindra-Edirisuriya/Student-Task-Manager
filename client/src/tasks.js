import { createContext, useContext } from 'react'

export const Workspace = createContext(null)
export const useWorkspace = () => useContext(Workspace)
export const statuses = { todo: 'To do', 'in-progress': 'In progress', done: 'Done' }
export const priorities = { high: 'High', medium: 'Medium', low: 'Low' }
export const due = (t) => t.dueDate?.slice(0, 10) || ''
export const done = (t) => t.status === 'done'
export const overdue = (t, today) => !!due(t) && due(t) < today && !done(t)
export const byDate = (a, b) => (due(a) || 'z').localeCompare(due(b) || 'z')
export const matches = (t, q) =>
  (t.title + ' ' + (t.description || '')).toLowerCase().includes(q.trim().toLowerCase())

// The API stores calendar dates at UTC midnight. Compare the date part with the user's local day.
export function dayKey(date = new Date()) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export const asDate = (key) => new Date(key + 'T12:00:00')
export function shift(key, n) {
  const date = asDate(key)
  date.setDate(date.getDate() + n)
  return dayKey(date)
}
export const formatDay = (key, opts = { month: 'short', day: 'numeric' }) =>
  asDate(key).toLocaleDateString('en-US', opts)
export const weekStart = (key) => shift(key, -((asDate(key).getDay() + 6) % 7))
export const days = (start, count) => Array.from({ length: count }, (_, i) => shift(start, i))
export function countdown(key, today) {
  const n = (Date.parse(key) - Date.parse(today)) / 86400000
  if (!n) return 'Today'
  if (n === 1) return 'Tomorrow'
  const span = Math.abs(n) + ' day' + (n === -1 ? '' : 's')
  return n < 0 ? span + ' late' : 'In ' + span
}
export function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('stm-' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function saveLocal(key, value) {
  try {
    localStorage.setItem('stm-' + key, JSON.stringify(value))
  } catch {
    /* preferences are optional */
  }
}
