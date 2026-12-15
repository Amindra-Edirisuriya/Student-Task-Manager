import { useState } from 'react'
import {
  ArrowDownWideNarrow,
  ChevronDown,
  Flag,
  LayoutGrid,
  List,
  ListChecks,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import {
  useWorkspace,
  statuses,
  priorities,
  matches,
  done,
  due,
  overdue,
  byDate,
  days,
  weekStart,
  readLocal,
  saveLocal,
} from '../tasks'
import TaskItem from './TaskItem'
import { Empty, Select, IconButton } from './UI'
import '../styles/tasks.css'

const filters = { all: 'All', ...statuses, pending: 'Pending', overdue: 'Overdue' }
const sorts = { new: 'Newest', date: 'Due date', priority: 'Priority', status: 'Status' }
const compare = (options) => (a, b) => Object.keys(options).indexOf(a) - Object.keys(options).indexOf(b)
const comparators = {
  date: byDate,
  priority: (a, b) => compare(priorities)(a.priority, b.priority) || byDate(a, b),
  status: (a, b) => compare(statuses)(a.status, b.status) || byDate(a, b),
}
export default function Tasks({ board, initialFilter }) {
  const { tasks, show, today, busy, mutate } = useWorkspace()
  const [filter, setFilter] = useState(Object.hasOwn(filters, initialFilter) ? initialFilter : 'all')
  const [query, search] = useState('')
  const [priority, setPriority] = useState('all')
  const [sort, setSort] = useState('new')
  const [range, setRange] = useState('all')
  const [grid, setGrid] = useState(() => readLocal('grid', false))
  const [dragged, drag] = useState(null)
  const [over, hover] = useState(null)
  const week = days(weekStart(today), 7)
  const filtered = tasks.filter((t) => {
    if (priority !== 'all' && priority !== t.priority) return false
    if (!matches(t, query)) return false
    switch (range) {
      case 'today':
        return due(t) === today
      case 'week':
        return week.includes(due(t))
      case 'upcoming':
        return due(t) > today && !done(t)
      case 'undated':
        return !due(t)
      default:
        return true
    }
  })
  const include = (t, key) =>
    key === 'all' ||
    key === t.status ||
    (key === 'pending' && !done(t)) ||
    (key === 'overdue' && overdue(t, today))
  const visible = filtered.filter((t) => board || include(t, filter))
  if (sort !== 'new') visible.sort(comparators[sort])
  function clear() {
    setRange('all')
    setFilter('all')
    setPriority('all')
    search('')
  }
  const reset = query || priority !== 'all' || range !== 'all' || (!board && filter !== 'all')
  function drop(e, key) {
    e.preventDefault()
    if (dragged && dragged.status !== key) mutate(dragged, { status: key })
    drag(null)
    hover(null)
  }
  return (
    <div className="stack">
      <div className="toolbar">
        <div className="input-wrap">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search tasks"
            aria-label="Search tasks"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <Select
          label="Priority"
          icon={<Flag size={15} />}
          value={priority}
          change={setPriority}
          options={{ all: 'All priorities', ...priorities }}
        />
        <Select
          label="Deadline"
          icon={<SlidersHorizontal size={15} />}
          value={range}
          change={setRange}
          options={{
            all: 'All dates',
            today: 'Today',
            week: 'This week',
            upcoming: 'Upcoming',
            undated: 'No date',
          }}
        />
        <Select
          label="Sort by"
          icon={<ArrowDownWideNarrow size={17} />}
          value={sort}
          change={setSort}
          options={sorts}
        />
        {!board && (
          <div className="segmented">
            {[List, LayoutGrid].map((Icon, i) => (
              <IconButton
                key={i}
                aria-pressed={grid === !!i}
                label={i ? 'Grid view' : 'List view'}
                onClick={() => {
                  setGrid(!!i)
                  saveLocal('grid', !!i)
                }}
              >
                <Icon />
              </IconButton>
            ))}
          </div>
        )}
      </div>
      <div className="between wrap">
        {!board ? (
          <div className="filters">
            {Object.entries(filters).map(([key, label]) => (
              <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}
                <small>{filtered.filter((t) => include(t, key)).length}</small>
              </button>
            ))}
          </div>
        ) : (
          <p>Drag a task or use its status menu to move it.</p>
        )}
        {reset && (board || visible.length > 0) && (
          <button className="link" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
      {board ? (
        <div className="board">
          {Object.entries(statuses).map(([key, label]) => {
            const group = visible.filter((t) => t.status === key)
            return (
              <details
                key={key}
                open
                className={over === key ? 'over' : ''}
                onDragOver={(e) => {
                  if (dragged) {
                    e.preventDefault()
                    hover(key)
                  }
                }}
                onDrop={(e) => drop(e, key)}
              >
                <summary>
                  <span className={key}>
                    <i />
                    {label}
                  </span>
                  {group.length}
                  <ChevronDown size={17} />
                </summary>
                {group.map((t) => (
                  <TaskItem
                    card
                    key={t._id}
                    task={t}
                    drag={{
                      draggable: !busy,
                      onDragStart: (e) => {
                        drag(t)
                        e.dataTransfer.setData('text/plain', t._id)
                      },
                      onDragEnd: () => {
                        drag(null)
                        hover(null)
                      },
                    }}
                  />
                ))}
                {!group.length && <p className="placeholder">{reset ? 'No matches' : 'No tasks here'}</p>}
              </details>
            )
          })}
        </div>
      ) : visible.length ? (
        <div
          className={grid ? 'task-grid' : 'panel task-list'}
          key={[grid, filter, range, priority, sort].join('-')}
        >
          {!grid && (
            <div className="table-head">
              <span>Task</span>
              <span>Priority</span>
              <span>Due date</span>
              <span>Status</span>
            </div>
          )}
          {visible.map((t) => (
            <TaskItem task={t} key={t._id} card={grid} />
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty
            icon={ListChecks}
            title={reset ? 'No tasks match these filters' : 'Your task list is ready'}
            action={reset ? clear : () => show('form')}
            label={reset ? 'Clear filters' : 'Add your first task'}
          />
        </div>
      )}
    </div>
  )
}
