import {
  CalendarDays,
  Check,
  Circle,
  CircleCheck,
  CircleDashed,
  Ellipsis,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react'
import { due, done, overdue, formatDay, priorities, statuses, useWorkspace, countdown } from '../tasks'
import { Menu, Select } from './UI'

const statusIcons = { todo: Circle, 'in-progress': CircleDashed, done: CircleCheck }
export default function TaskItem({ task: t, compact = false, card = false, drag }) {
  const { show, busy, mutate, today, removing } = useWorkspace()
  const late = overdue(t, today),
    complete = done(t),
    date = due(t)
  const Status = statusIcons[t.status]
  const label = !date
    ? 'No date'
    : late
      ? countdown(date, today)
      : date === today
        ? 'Today'
        : formatDay(
            date,
            date.slice(0, 4) !== today.slice(0, 4)
              ? { month: 'short', day: 'numeric', year: 'numeric' }
              : undefined,
          )
  const change = (status) => {
    if (status !== t.status) mutate(t, { status })
  }
  const menu = (
    <Menu label={'Actions for ' + t.title} trigger={<Ellipsis />} disabled={busy}>
      <button onClick={() => show('details', t)}>
        <Eye />
        View details
      </button>
      <button onClick={() => show('form', t)}>
        <Pencil />
        Edit task
      </button>
      <button className="negative" onClick={() => show('delete', t)}>
        <Trash2 />
        Delete task
      </button>
    </Menu>
  )
  return (
    <article
      className={[
        'task',
        removing === t._id ? 'removing' : '',
        complete ? 'complete' : '',
        card ? 'task-card panel' : compact ? 'compact' : '',
        late ? 'late' : '',
      ].join(' ')}
      {...drag}
    >
      <button
        role="checkbox"
        aria-checked={complete}
        disabled={busy}
        aria-label={'Complete ' + t.title}
        className="check"
        onClick={() => change(complete ? 'todo' : 'done')}
      >
        <span>{complete && <Check size={14} />}</span>
      </button>
      <button className="task-name" onClick={() => show('details', t)} disabled={busy}>
        <strong>{t.title}</strong>
        {!compact && t.description && <small>{t.description}</small>}
        {compact && <small>{statuses[t.status]}</small>}
      </button>
      <span className={'badge ' + t.priority}>
        <i />
        {priorities[t.priority]}
      </span>
      {!compact && (
        <>
          <span className={'due ' + (late ? 'negative' : '')} title={date || undefined}>
            <CalendarDays size={15} />
            {label}
          </span>
          <Select
            label={'Status of ' + t.title}
            className={'status ' + t.status}
            disabled={busy}
            icon={<Status size={15} />}
            value={t.status}
            change={change}
            options={statuses}
          />
        </>
      )}
      {menu}
    </article>
  )
}
