import { useState } from 'react'
import { LoaderCircle, Pencil, Trash2 } from 'lucide-react'
import { due, priorities, shift, useWorkspace, formatDay, statuses } from '../tasks'
import { Modal, Select } from './UI'

export default function TaskForm() {
  const {
    modal: { task, type, initialDate },
    show,
    busy,
    mutate,
    today,
    failure,
  } = useWorkspace()
  const [title, setTitle] = useState(task?.title || '')
  const [notes, setNotes] = useState(task?.description || '')
  const [priority, setPriority] = useState(task?.priority || 'medium')
  const [date, setDate] = useState(task ? due(task) : initialDate || '')
  const [touched, touch] = useState(false)
  const close = () => show(null)
  const invalid = touched && !title.trim()
  const props = { close, busy }
  const error = failure && (
    <div role="alert" className="error">
      {failure}
    </div>
  )
  const cancel = (
    <button className="secondary" type="button" disabled={busy} onClick={close}>
      Cancel
    </button>
  )
  const spinner = busy && <LoaderCircle className="spin" size={17} />
  if (type === 'delete')
    return (
      <Modal {...props} title="Delete task?">
        <p>
          This will permanently delete <strong>“{task.title}”</strong>.
        </p>
        {error}
        <div className="actions">
          {cancel}
          <button disabled={busy} className="danger" onClick={() => mutate(task)}>
            {spinner}Delete task
          </button>
        </div>
      </Modal>
    )
  if (type === 'details')
    return (
      <Modal {...props} className="task-details" title="Task details">
        <div>
          <h2>{task.title}</h2>
          <p className="notes">{task.description || 'No notes'}</p>
        </div>
        <dl>
          {Object.entries({
            'Due date': due(task) ? formatDay(due(task), { dateStyle: 'long' }) : 'No date',
            Priority: priorities[task.priority],
            Status: statuses[task.status],
          }).map(([label, value]) => (
            <div className="between" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="actions">
          <button className="secondary negative" onClick={() => show('delete', task)}>
            <Trash2 size={16} />
            Delete
          </button>
          <button className="primary" onClick={() => show('form', task)}>
            <Pencil size={16} />
            Edit task
          </button>
        </div>
      </Modal>
    )
  function submit(e) {
    e.preventDefault()
    touch(true)
    if (!title.trim()) return e.currentTarget.elements.title.focus()
    mutate(task, { title: title.trim(), description: notes.trim(), priority, dueDate: date || null })
  }
  return (
    <Modal {...props} title={task ? 'Edit task' : 'New task'}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="title">Title</label>
          <input
            data-focus
            id="title"
            name="title"
            placeholder="What needs to be done?"
            value={title}
            maxLength={120}
            onBlur={() => touch(true)}
            onChange={(e) => setTitle(e.target.value)}
            aria-required="true"
            aria-invalid={invalid}
            aria-describedby={invalid ? 'title-error' : undefined}
          />
          {invalid && (
            <span id="title-error" className="field-error" role="alert">
              Enter a task title
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="notes">Notes</label>
          <textarea
            rows="3"
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            placeholder="Add a description or study links…"
          />
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="date">Due date</label>
            <input
              type="date"
              id="date"
              min="0001-01-01"
              max="9999-12-31"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="field">
            <span className="label">Priority</span>
            <Select label="Priority" value={priority} options={priorities} change={setPriority} />
          </div>
        </div>
        <div className="row presets">
          {Object.entries({
            Today: today,
            Tomorrow: shift(today, 1),
            'Next week': shift(today, 7),
            Clear: '',
          }).map(([text, key]) => (
            <button type="button" key={text} disabled={date === key} onClick={() => setDate(key)}>
              {text}
            </button>
          ))}
        </div>
        {error}
        <div className="actions">
          {cancel}
          <button disabled={busy} className="primary">
            {spinner}
            {task ? 'Save changes' : 'Add task'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
