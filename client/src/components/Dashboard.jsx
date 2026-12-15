import { useState } from 'react'
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Flag,
  ListChecks,
  Plus,
  Timer,
} from 'lucide-react'
import {
  byDate,
  countdown,
  days,
  done,
  due,
  formatDay,
  overdue,
  priorities,
  shift,
  useWorkspace,
  weekStart,
} from '../tasks'
import { Empty, IconButton } from './UI'
import TaskItem from './TaskItem'
import '../styles/dashboard.css'

function Head({ icon: Icon, title, children }) {
  return (
    <div className="between panel-head">
      <h2>
        <Icon size={19} />
        {title}
      </h2>
      {children}
    </div>
  )
}

function Weekly() {
  const { tasks, today } = useWorkspace()
  const [offset, move] = useState(0)
  const week = days(shift(weekStart(today), offset * 7), 7)
  const groups = week.map((day) => tasks.filter((t) => due(t) === day))
  const peak = Math.max(1, ...groups.map((g) => g.length))
  return (
    <section className="panel weekly">
      <Head icon={ChartNoAxesColumn} title="Weekly overview">
        <div className="row">
          <IconButton label="Previous week" onClick={() => move(offset - 1)}>
            <ChevronLeft />
          </IconButton>
          <IconButton label="Next week" onClick={() => move(offset + 1)}>
            <ChevronRight />
          </IconButton>
        </div>
      </Head>
      <div className="between wrap">
        <small>
          {formatDay(week[0])} – {formatDay(week[6], { day: 'numeric', month: 'short', year: 'numeric' })}
        </small>
        <small className="legend">
          <i />
          Due <i />
          Completed
        </small>
      </div>
      <div className="bars">
        {week.map((day, i) => {
          const total = groups[i].length,
            completed = groups[i].filter(done).length
          return (
            <div
              className={day === today ? 'current' : ''}
              key={day}
              title={formatDay(day) + ' · ' + completed + ' of ' + total + ' completed'}
            >
              <small>
                {completed}/{total}
              </small>
              <div className="bar">
                <span style={{ height: (total / peak) * 100 + '%' }} />
                <span style={{ height: (completed / peak) * 100 + '%' }} />
              </div>
              <small>{formatDay(day, { weekday: 'short' })}</small>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function Dashboard({ analytics, navigate }) {
  const { tasks, show, today } = useWorkspace()
  const total = tasks.length,
    completed = tasks.filter(done).length,
    pending = total - completed
  const percent = total ? Math.round((100 * completed) / total) : 0
  const late = tasks.filter((t) => overdue(t, today))
  const todayTasks = tasks.filter((t) => due(t) === today).sort((a, b) => Number(done(a)) - Number(done(b)))
  const upcoming = tasks.filter((t) => !done(t) && due(t) > today).sort(byDate)
  const stats = [
    ['Total tasks', total, ListChecks, 'all', 'purple'],
    ['Completed', completed, CircleCheck, 'done', 'green'],
    ['Pending', pending, Clock3, 'pending', 'orange'],
    ['Overdue', late.length, CircleAlert, 'overdue', 'red'],
  ]
  const progress = (
    <section className="panel progress">
      <Head icon={CheckCheck} title="Task progress" />
      <div className="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="51" />
          <circle
            cx="60"
            cy="60"
            r="51"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - percent}
          />
        </svg>
        <div>
          <strong>{percent}%</strong>
          <small>Completed</small>
        </div>
      </div>
      <strong>
        {completed} of {total} tasks complete
      </strong>
      <p>
        {!total
          ? 'Start with one small task.'
          : !pending
            ? 'All caught up. Enjoy the break!'
            : percent > 50
              ? 'Over halfway there. Keep going!'
              : 'One task at a time. You’ve got this.'}
      </p>
    </section>
  )
  const breakdown = (
    <section className="panel breakdown">
      <Head icon={Flag} title="Priority breakdown" />
      {Object.entries(priorities).map(([key, label]) => {
        const count = tasks.filter((t) => t.priority === key).length
        return (
          <div className={'track ' + key} key={key}>
            <div className="between">
              <span>
                <i />
                {label} priority
              </span>
              <strong>{count}</strong>
            </div>
            <div>
              <span style={{ width: (total ? (count / total) * 100 : 0) + '%' }} />
            </div>
          </div>
        )
      })}
    </section>
  )
  const deadlines = (
    <section className="panel">
      <Head icon={CalendarDays} title="Upcoming deadlines">
        <button className="link" onClick={() => navigate('calendar')}>
          Calendar
          <ArrowRight size={14} />
        </button>
      </Head>
      {upcoming.length ? (
        upcoming.slice(0, 5).map((t) => (
          <button className="deadline" key={t._id} onClick={() => show('details', t)}>
            <span className="stamp">
              {formatDay(due(t), { month: 'short' })}
              <strong>{formatDay(due(t), { day: 'numeric' })}</strong>
            </span>
            <span>
              <strong>{t.title}</strong>
              <small>{priorities[t.priority]} priority</small>
            </span>
            <small>{countdown(due(t), today)}</small>
          </button>
        ))
      ) : (
        <Empty
          title="No upcoming deadlines"
          icon={CalendarCheck}
          label="Plan tomorrow"
          action={() => show('form', null, shift(today, 1))}
        />
      )}
    </section>
  )
  return (
    <div className="stack">
      <div className="stats">
        {stats.map(([label, count, Icon, key, color]) => (
          <button className={'panel stat ' + color} key={key} onClick={() => navigate('tasks/' + key)}>
            <span className="tile">
              <Icon size={22} />
            </span>
            <span>
              {label}
              <strong>{count}</strong>
            </span>
          </button>
        ))}
      </div>
      <div className="dashboard">
        {analytics ? (
          <>
            <Weekly />
            {progress}
            {deadlines}
            {breakdown}
          </>
        ) : (
          <>
            <section className="panel agenda">
              <Head icon={ListChecks} title="Today’s tasks">
                <button className="link" onClick={() => navigate('tasks')}>
                  All tasks
                  <ArrowRight size={15} />
                </button>
              </Head>
              {todayTasks.length ? (
                <div className="today-list">
                  {todayTasks.map((t) => (
                    <TaskItem key={t._id} task={t} compact />
                  ))}
                </div>
              ) : (
                <Empty title="Your day is open" icon={CalendarCheck}>
                  Add a task to give today a little structure.
                </Empty>
              )}
              <button className="today-add" onClick={() => show('form', null, today)}>
                <Plus size={17} />
                Add a task for today
              </button>
            </section>
            {progress}
            {deadlines}
            <div className="stack">
              <button className="scenic" onClick={() => navigate('focus')}>
                <span>
                  <Timer size={20} />
                  Focus timer
                </span>
                <span>
                  Start a session <ArrowRight size={15} />
                </span>
              </button>
              {breakdown}
            </div>
            <Weekly />
          </>
        )}
      </div>
    </div>
  )
}
