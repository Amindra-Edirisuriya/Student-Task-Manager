import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { asDate, dayKey, days, due, formatDay, shift, weekStart, useWorkspace, done, overdue } from '../tasks'
import { Empty, IconButton } from './UI'
import TaskItem from './TaskItem'
import '../styles/calendar.css'

export default function Calendar() {
  const { tasks, show, today } = useWorkspace()
  const [mode, setMode] = useState('Month')
  const [selected, select] = useState(today)
  const first = selected.slice(0, 8) + '01'
  const start = weekStart(mode === 'Month' ? first : selected)
  const visible = mode === 'Day' ? [selected] : days(start, mode === 'Month' ? 42 : 7)
  const buckets = new Map(visible.map((day) => [day, []]))
  tasks.forEach((t) => buckets.get(due(t))?.push(t))
  const agenda = (mode === 'Week' ? visible : [selected]).filter((date) => buckets.get(date)?.length)
  function move(direction) {
    if (mode !== 'Month') return select(shift(selected, mode === 'Day' ? direction : direction * 7))
    const date = asDate(first)
    date.setMonth(date.getMonth() + direction)
    select(dayKey(date))
  }
  return (
    <div className="stack">
      <section className="panel calendar">
        <div className="between wrap">
          <div className="row">
            <IconButton label="Previous period" onClick={() => move(-1)}>
              <ChevronLeft />
            </IconButton>
            <h2>{formatDay(selected, { month: 'long', year: 'numeric' })}</h2>
            <IconButton label="Next period" onClick={() => move(1)}>
              <ChevronRight />
            </IconButton>
          </div>
          <div className="row">
            <button className="secondary" onClick={() => select(today)}>
              Today
            </button>
            <div className="segmented">
              {['Day', 'Week', 'Month'].map((key) => (
                <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>
                  {key}
                </button>
              ))}
            </div>
          </div>
        </div>
        {mode !== 'Day' && (
          <div className={'dates ' + mode}>
            {visible.slice(0, 7).map((day) => (
              <small key={day}>{formatDay(day, { weekday: 'short' })}</small>
            ))}
            {visible.map((day) => {
              const items = buckets.get(day)
              return (
                <button
                  key={day}
                  className={day.slice(0, 7) !== selected.slice(0, 7) ? 'other' : ''}
                  onClick={() => select(day)}
                  aria-pressed={selected === day}
                  aria-current={day === today ? 'date' : undefined}
                  aria-description={
                    formatDay(day, { dateStyle: 'full' }) +
                    ', ' +
                    items.length +
                    (items.length === 1 ? ' task' : ' tasks')
                  }
                >
                  <span className={day === today ? 'now' : ''}>{Number(day.slice(-2))}</span>
                  <div>
                    {items.slice(0, 2).map((t) => (
                      <span key={t._id} className={done(t) ? 'finished' : overdue(t, today) ? 'missed' : ''}>
                        {t.title}
                      </span>
                    ))}
                    {items.length > 2 && <small>+{items.length - 2}</small>}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>
      <section className="panel day-tasks">
        <div className="between panel-head">
          <h2>
            {mode === 'Week'
              ? 'Week of ' + formatDay(start)
              : formatDay(selected, { weekday: 'long', month: 'short', day: 'numeric' })}
          </h2>
          <button className="link" onClick={() => show('form', null, selected)}>
            <Plus size={16} />
            Add for {formatDay(selected)}
          </button>
        </div>
        {agenda.length ? (
          agenda.map((day) => {
            const Group = mode === 'Week' ? 'details' : 'div'
            return (
              <Group open={mode === 'Week' ? true : undefined} key={day}>
                {mode === 'Week' && (
                  <summary>{formatDay(day, { weekday: 'long', month: 'short', day: 'numeric' })}</summary>
                )}
                {buckets.get(day).map((t) => (
                  <TaskItem key={t._id} task={t} />
                ))}
              </Group>
            )
          })
        ) : (
          <Empty
            icon={CalendarDays}
            title={mode === 'Week' ? 'No tasks due this week' : 'No tasks due this day'}
          />
        )}
      </section>
    </div>
  )
}
