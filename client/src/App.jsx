import { useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, X } from 'lucide-react'
import api, { auth } from './api'
import { Workspace, dayKey, readLocal, saveLocal } from './tasks'
import AuthPage from './components/AuthPage'
import { IconButton } from './components/UI'
import './App.css'

const Shell = lazy(() => import('./components/Shell'))

export default function App() {
  const [user, setUser] = useState(() => (auth.isAuthenticated() ? readLocal('profile', {}) : null))
  const [theme, setTheme] = useState(() =>
    readLocal('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  )
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    saveLocal('theme', theme)
  }, [theme])
  const appearance = { theme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
  function changeUser(next) {
    if (!next) {
      auth.logout()
      history.replaceState(null, '', location.pathname + location.search)
    }
    saveLocal('profile', next)
    setUser(next)
  }
  if (!user) return <AuthPage onAuthenticated={changeUser} {...appearance} />
  return (
    <Suspense
      fallback={
        <div className="empty">
          <LoaderCircle className="spin" aria-label="Loading workspace" />
        </div>
      }
    >
      <Session user={user} logout={() => changeUser(null)} {...appearance} />
    </Suspense>
  )
}

function Session({ user, logout, ...appearance }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [modal, open] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [toast, setToast] = useState(null)
  const [today, setToday] = useState(() => dayKey())
  const notify = useCallback((message, bad = false) => setToast({ message, bad }), [])
  useEffect(() => {
    const interval = setInterval(() => setToday(dayKey()), 30000)
    return () => clearInterval(interval)
  }, [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(id)
  }, [toast])
  useEffect(() => {
    let active = true
    api
      .list()
      .then((data) => {
        if (!Array.isArray(data)) throw Error()
        if (active) setTasks(data)
      })
      .catch((err) => {
        if (active)
          setError(
            err.response?.status === 401
              ? 'Your session has expired. Log out and sign in again.'
              : 'Couldn’t load your tasks. Check your connection and try again.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt])
  const reload = () => {
    setLoading(true)
    setError('')
    retry((x) => x + 1)
  }
  function show(type, task, initialDate) {
    if (busy) return
    setFailure('')
    open(type ? { type, task, initialDate } : null)
  }
  async function mutate(task, data) {
    if (busy) return
    setBusy(true)
    setFailure('')
    try {
      if (!data) {
        await api.remove(task._id)
        open(null)
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setRemoving(task._id)
          await new Promise((resolve) => setTimeout(resolve, 160))
          setRemoving(null)
        }
        setTasks((list) => list.filter((t) => t._id !== task._id))
        notify('Task deleted')
      } else if (task) {
        const updated = await api.update(task._id, data)
        setTasks((list) => list.map((t) => (t._id === updated._id ? updated : t)))
        notify(data.status === 'done' ? 'Task completed' : 'Task updated')
      } else {
        const created = await api.create(data)
        setTasks((list) => [created, ...list])
        notify('Task created')
      }
      open(null)
    } catch (err) {
      const msg = err.response?.data?.message || 'Couldn’t save your changes. Please try again.'
      if (modal) setFailure(msg)
      else notify(msg, true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Workspace.Provider
      value={{
        tasks,
        today,
        user,
        notify,
        loading,
        error,
        reload,
        modal,
        show,
        mutate,
        busy,
        failure,
        removing,
      }}
    >
      <Shell logout={logout} {...appearance} />
      {toast && (
        <div role={toast.bad ? 'alert' : 'status'} className={'toast enter ' + (toast.bad ? 'negative' : '')}>
          {toast.bad ? <CircleAlert /> : <CircleCheck />}
          {toast.message}
          <IconButton label="Dismiss" onClick={() => setToast(null)}>
            <X />
          </IconButton>
        </div>
      )}
    </Workspace.Provider>
  )
}
