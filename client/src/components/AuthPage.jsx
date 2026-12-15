import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { auth } from '../api'
import { Brand, IconButton, ThemeButton } from './UI'
import '../styles/auth.css'

const fields = [
  ['name', 'Name', 'Your full name', UserRound],
  ['email', 'Email address', 'you@example.com', Mail],
  ['password', 'Password', 'Enter your password', LockKeyhole],
  ['confirmPassword', 'Confirm password', 'Re-enter your password', LockKeyhole],
]

export default function AuthPage({ onAuthenticated, ...theme }) {
  const [register, setRegister] = useState(false)
  return (
    <main className="auth">
      <section className="cover">
        <Brand />
        <div>
          <h2>
            Less noise.
            <br />
            More focus.
          </h2>
          <p>Organize your tasks, stay ahead of deadlines, and make time for deep work.</p>
        </div>
      </section>
      <section className="entry">
        <div className="entry-top">
          <Brand />
          <ThemeButton {...theme} />
        </div>
        <AuthForm
          key={String(register)}
          register={register}
          switchMode={() => setRegister(!register)}
          onAuthenticated={onAuthenticated}
        />
      </section>
    </main>
  )
}

function AuthForm({ register, switchMode, onAuthenticated }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [touched, touch] = useState({})
  const [visible, show] = useState({})
  const [failure, setFailure] = useState('')
  const [loading, setLoading] = useState(false)
  const errors = {}
  const name = form.name.trim(),
    email = form.email.trim(),
    password = form.password
  if (register && !name) errors.name = 'Enter your name'
  if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Enter a valid email address'
  if (!password) errors.password = 'Enter your password'
  else if (register && password.length < 8) errors.password = 'Use at least 8 characters'
  if (register && password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match'

  async function submit(event) {
    event.preventDefault()
    setFailure('')
    touch({ name: true, email: true, password: true, confirmPassword: true })
    const first = Object.keys(errors)[0]
    if (first) return event.currentTarget.elements.namedItem(first).focus()
    setLoading(true)
    try {
      const user = register
        ? await auth.register({ name, email, password })
        : await auth.login({ email, password })
      onAuthenticated(user)
    } catch (err) {
      setFailure(err.response?.data?.message || 'Unable to connect. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="auth-form enter">
      <header>
        <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
        <p>{register ? 'Get started with your study workspace.' : 'Sign in to your Studyflow workspace.'}</p>
      </header>
      {failure && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}
      {fields.map(([key, label, placeholder, Icon]) => {
        if (!register && (key === 'name' || key === 'confirmPassword')) return null
        const secret = key.toLowerCase().includes('password')
        const invalid = touched[key] && errors[key]
        return (
          <div className="field" key={key}>
            <label htmlFor={key}>{label}</label>
            <div className="input-wrap">
              <Icon size={18} />
              <input
                id={key}
                name={key}
                required
                type={secret && !visible[key] ? 'password' : key === 'email' ? 'email' : 'text'}
                autoComplete={secret ? (register ? 'new-password' : 'current-password') : key}
                maxLength={key === 'name' ? 80 : undefined}
                placeholder={register && key === 'password' ? 'At least 8 characters' : placeholder}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                onBlur={() => touch({ ...touched, [key]: true })}
                aria-invalid={!!invalid}
                aria-describedby={invalid ? key + '-error' : undefined}
              />
              {secret && (
                <IconButton
                  label={(visible[key] ? 'Hide ' : 'Show ') + label.toLowerCase()}
                  onClick={() => show({ ...visible, [key]: !visible[key] })}
                >
                  {visible[key] ? <EyeOff /> : <Eye />}
                </IconButton>
              )}
            </div>
            {invalid && (
              <span id={key + '-error'} className="field-error" role="alert">
                {invalid}
              </span>
            )}
          </div>
        )
      })}
      <button className="primary" disabled={loading}>
        {loading ? (
          <LoaderCircle className="spin" />
        ) : (
          <>
            {register ? 'Create account' : 'Sign in'}
            <ArrowRight size={18} />
          </>
        )}
      </button>
      <p className="switch">
        {register ? 'Already have an account?' : 'Don’t have an account?'}{' '}
        <button type="button" disabled={loading} className="link" onClick={switchMode}>
          {register ? 'Sign in' : 'Sign up'}
        </button>
      </p>
    </form>
  )
}
