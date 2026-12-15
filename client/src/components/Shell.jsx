import { useEffect, useState, useRef } from 'react'
import {
  CalendarDays,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  Columns3,
  Keyboard,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu as MenuIcon,
  PanelLeft,
  Plus,
  Search,
  Timer,
  UserRound,
  RefreshCw,
} from 'lucide-react'
import { matches, useWorkspace, readLocal, saveLocal, done } from '../tasks'
import { Brand, Empty, IconButton, Menu, Modal, ThemeButton } from './UI'
import TaskForm from './TaskForm'
import Dashboard from './Dashboard'
import Tasks from './Tasks'
import Calendar from './Calendar'
import Focus from './Focus'

const pages = {
  dashboard: ['Dashboard', LayoutDashboard],
  tasks: ['My tasks', ListChecks],
  board: ['Board', Columns3],
  calendar: ['Calendar', CalendarDays],
  analytics: ['Analytics', ChartNoAxesColumn],
  focus: ['Focus timer', Timer],
}
const shortcuts = {
  'Search or run a command': '⌘ / Ctrl K',
  'New task': 'N',
  'Open shortcuts': '?',
  'Close a dialog': 'Esc',
}
function route() {
  const [key, filter = 'all'] = location.hash.slice(1).split('/')
  return { page: Object.hasOwn(pages, key) ? key : 'dashboard', filter }
}

export default function Shell({ logout, ...appearance }) {
  const { user, tasks, modal, show, busy, loading, error, reload, today } = useWorkspace()
  const [{ page, filter }, setRoute] = useState(route)
  const [collapsed, collapse] = useState(() => readLocal('collapsed', false))
  const [drawer, draw] = useState(false)
  const main = useRef(null)
  const name = user.name || 'Student'
  const initials = user.name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
  const canAdd = !loading && !error && !busy
  const crumb = pages[page][0]
  const pending = tasks.filter((t) => !done(t)).length
  const shortcut = (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl') + ' K'
  function navigate(to) {
    draw(false)
    show(null)
    location.assign('#' + to)
  }
  useEffect(() => {
    function update() {
      setRoute(route())
      draw(false)
      window.scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    const size = matchMedia('(min-width: 901px)')
    const close = () => draw(false)
    size.addEventListener('change', close)
    return () => size.removeEventListener('change', close)
  }, [])
  useEffect(() => {
    const key = (e) => {
      if (
        modal ||
        drawer ||
        busy ||
        document.querySelector('dialog[open],.focus.expanded') ||
        e.altKey ||
        document.querySelector(':popover-open')
      )
        return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show('search')
        return
      }
      if (e.ctrlKey || e.metaKey || e.target.matches('input,textarea,select')) return
      if (e.key === '?') show('shortcuts')
      if (e.key.toLowerCase() === 'n' && canAdd) {
        e.preventDefault()
        show('form')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const link = ([id, [title, Icon]]) => (
    <button
      key={id}
      title={title}
      aria-label={id === 'tasks' && tasks.length ? title + ' ' + pending + ' pending' : title}
      onClick={() => navigate(id)}
      aria-current={page === id ? 'page' : undefined}
    >
      <Icon />
      {!collapsed || drawer ? (
        <>
          {title}
          {id === 'tasks' && tasks.length > 0 && <small aria-hidden="true" data-count={pending} />}
        </>
      ) : null}
    </button>
  )
  const nav = (
    <nav aria-label="Main">
      <span>Workspace</span>
      {Object.entries(pages).slice(0, 4).map(link)}
      <span>Tools</span>
      {Object.entries(pages).slice(4).map(link)}
      <button
        className="shortcuts"
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts"
        onClick={() => {
          draw(false)
          show('shortcuts')
        }}
      >
        <Keyboard />
        {(!collapsed || drawer) && 'Keyboard shortcuts'}
      </button>
    </nav>
  )
  const add = (
    <button
      className="primary add"
      aria-label="Add task"
      title="Add task (N)"
      disabled={!canAdd}
      onClick={() => show('form')}
    >
      <Plus size={19} />
      <span>Add task</span>
    </button>
  )
  return (
    <div className={'shell ' + (collapsed ? 'collapsed' : '')}>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          main.current.focus()
        }}
      >
        Skip to content
      </a>
      <aside>
        <Brand />
        {nav}
      </aside>
      {drawer && (
        <Modal className="drawer" title="Studyflow" close={() => draw(false)}>
          {nav}
        </Modal>
      )}
      <div className="work">
        <header className="top">
          <IconButton
            className="desktop"
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => {
              collapse(!collapsed)
              saveLocal('collapsed', !collapsed)
            }}
          >
            <PanelLeft />
          </IconButton>
          <IconButton className="mobile" label="Open navigation" onClick={() => draw(true)}>
            <MenuIcon />
          </IconButton>
          <nav className="crumb" aria-label="Breadcrumb">
            <button onClick={() => navigate('dashboard')}>Workspace</button>
            <ChevronRight size={15} />
            <strong>{crumb}</strong>
          </nav>
          <button
            className="search-open"
            title="Search tasks and commands"
            aria-label={'Search tasks ' + shortcut + ' and commands'}
            disabled={busy}
            onClick={() => show('search')}
          >
            <Search size={17} />
            <span>Search tasks</span>
            <kbd aria-hidden="true">{shortcut}</kbd>
          </button>
          <ThemeButton {...appearance} />
          <Menu
            label={initials ? 'Profile · ' + initials : 'Profile'}
            className="account"
            trigger={
              <>
                <span className="avatar" aria-hidden="true">
                  {initials || <UserRound />}
                </span>
                <ChevronDown size={15} />
              </>
            }
          >
            <div className="profile">
              <strong>{name}</strong>
              <small>{user.email || 'Signed in'}</small>
            </div>
            <button onClick={() => show('shortcuts')}>
              <Keyboard />
              Keyboard shortcuts
            </button>
            <button className="negative" onClick={logout}>
              <LogOut />
              Log out
            </button>
          </Menu>
        </header>
        <main tabIndex={-1} ref={main} id="content">
          <div className="between page-head enter" key={page}>
            <div>
              {page === 'dashboard' ? (
                <>
                  <h1>
                    Good{' '}
                    {new Date().getHours() < 12
                      ? 'morning'
                      : new Date().getHours() < 18
                        ? 'afternoon'
                        : 'evening'}
                    {user.name ? ', ' + name.split(' ')[0] : ''}
                  </h1>
                  <p>
                    <CalendarDays size={16} />
                    {new Date(today + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'full' })}
                  </p>
                </>
              ) : (
                <h1>{crumb}</h1>
              )}
            </div>
            {add}
          </div>
          <Focus active={page === 'focus'} navigate={navigate} />
          {page !== 'focus' && (
            <div key={page + filter} className="enter">
              {loading ? (
                <div className="skeleton" role="status" aria-label="Loading tasks">
                  <div />
                  <div />
                  <div />
                  <div />
                  <div />
                </div>
              ) : error ? (
                <div className="panel">
                  <Empty icon={RefreshCw} title={error} label="Retry" action={reload} />
                </div>
              ) : page === 'dashboard' || page === 'analytics' ? (
                <Dashboard analytics={page === 'analytics'} navigate={navigate} />
              ) : page === 'calendar' ? (
                <Calendar />
              ) : (
                <Tasks board={page === 'board'} initialFilter={filter} />
              )}
            </div>
          )}
        </main>
      </div>
      {modal?.type === 'search' ? (
        <Palette navigate={navigate} toggleTheme={appearance.toggleTheme} canAdd={canAdd} />
      ) : modal?.type === 'shortcuts' ? (
        <Modal title="Keyboard shortcuts" close={() => show(null)}>
          {Object.entries(shortcuts).map(([text, k]) => (
            <div key={k} className="between">
              {text}
              <kbd>{k}</kbd>
            </div>
          ))}
        </Modal>
      ) : (
        modal && <TaskForm key={modal.type} />
      )}
    </div>
  )
}

function Palette({ navigate, toggleTheme, canAdd }) {
  const { tasks, show } = useWorkspace()
  const [query, search] = useState('')
  const [index, setIndex] = useState(0)
  const list = useRef(null)
  const actions = [
    ...(canAdd ? [['New task', Plus, () => show('form')]] : []),
    ...Object.entries(pages).map(([key, [label, icon]]) => [label, icon, () => navigate(key)]),
    [
      'Switch theme',
      RefreshCw,
      () => {
        toggleTheme()
        show(null)
      },
    ],
    ['Keyboard shortcuts', Keyboard, () => show('shortcuts')],
  ].filter(([label]) => label.toLowerCase().includes(query.toLowerCase()))
  const results = tasks
    .filter((t) => matches(t, query))
    .map((t) => [t.title, ListChecks, () => show('details', t), t._id])
  const items = query ? [...results, ...actions] : [...actions, ...results]
  function keys(e) {
    if (!items.length) return
    if (e.key === 'Enter') {
      e.preventDefault()
      items[index]?.[2]()
    }
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    setIndex(next)
    list.current.children[next].scrollIntoView({ block: 'nearest' })
  }
  return (
    <Modal title="Search & commands" close={() => show(null)}>
      <div className="input-wrap">
        <Search size={18} />
        <input
          data-focus
          type="search"
          placeholder="Find a task or command…"
          aria-label="Find a task or command"
          value={query}
          onChange={(e) => {
            search(e.target.value)
            setIndex(0)
            list.current.scrollTop = 0
          }}
          onKeyDown={keys}
        />
      </div>
      <div className="results" ref={list}>
        {items.map(([label, Icon, action, id], i) => (
          <button key={id || label} className={index === i ? 'active' : ''} onClick={action}>
            <Icon size={17} />
            <span>{label}</span>
            <small>{id ? 'Task' : 'Command'}</small>
          </button>
        ))}
        {!items.length && <p>No matches. Try another word.</p>}
      </div>
    </Modal>
  )
}
