// Backend unit tests. Run with: bun test
// These tests do not need MongoDB: they check middleware, model validation
// and the routes that answer before touching the database.
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import type { Server } from 'node:http'
import jwt from 'jsonwebtoken'
import { Types } from 'mongoose'
import app from '../app'
import authenticate from '../middleware/authenticate'
import Task from '../models/Task'
import User from '../models/User'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me'

// Minimal fake Express response for middleware tests.
function fakeRes() {
  const res: any = { statusCode: 200, body: undefined }
  res.status = (code: number) => {
    res.statusCode = code
    return res
  }
  res.json = (body: unknown) => {
    res.body = body
    return res
  }
  return res
}

describe('authenticate middleware', () => {
  test('rejects a request with no Authorization header', () => {
    const req: any = { headers: {} }
    const res = fakeRes()
    let calledNext = false
    authenticate(req, res, () => (calledNext = true))
    expect(res.statusCode).toBe(401)
    expect(calledNext).toBe(false)
  })

  test('rejects an invalid token', () => {
    const req: any = { headers: { authorization: 'Bearer not-a-real-token' } }
    const res = fakeRes()
    let calledNext = false
    authenticate(req, res, () => (calledNext = true))
    expect(res.statusCode).toBe(401)
    expect(calledNext).toBe(false)
  })

  test('accepts a valid token and sets req.userId', () => {
    const userId = new Types.ObjectId().toString()
    const token = jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '5m' })
    const req: any = { headers: { authorization: `Bearer ${token}` } }
    const res = fakeRes()
    let calledNext = false
    authenticate(req, res, () => (calledNext = true))
    expect(calledNext).toBe(true)
    expect(req.userId).toBe(userId)
  })
})

describe('Task model validation', () => {
  test('requires a title and a userId', () => {
    const err = new Task({}).validateSync()
    expect(err?.errors.title).toBeDefined()
    expect(err?.errors.userId).toBeDefined()
  })

  test('rejects an unknown priority and status', () => {
    const err = new Task({
      title: 'Essay',
      userId: new Types.ObjectId(),
      priority: 'urgent',
      status: 'later',
    }).validateSync()
    expect(err?.errors.priority).toBeDefined()
    expect(err?.errors.status).toBeDefined()
  })

  test('applies defaults for a valid task', () => {
    const task = new Task({ title: '  Lab report  ', userId: new Types.ObjectId() })
    expect(task.validateSync()).toBeUndefined()
    expect(task.title).toBe('Lab report')
    expect(task.priority).toBe('medium')
    expect(task.status).toBe('todo')
  })
})

describe('User model validation', () => {
  test('rejects a bad email and a short password', () => {
    const err = new User({ name: 'A', email: 'not-an-email', password: 'short' }).validateSync()
    expect(err?.errors.email).toBeDefined()
    expect(err?.errors.password).toBeDefined()
  })

  test('lower-cases the email', () => {
    const user = new User({ name: 'A', email: 'Student@Example.COM', password: 'longenough' })
    expect(user.validateSync()).toBeUndefined()
    expect(user.email).toBe('student@example.com')
  })
})

describe('HTTP routes that do not need the database', () => {
  let server: Server
  let base = ''

  beforeAll(async () => {
    server = app.listen(0)
    await new Promise<void>((resolve) => server.once('listening', () => resolve()))
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    base = `http://127.0.0.1:${port}`
  })

  afterAll(() => {
    server?.close()
  })

  test('GET /api/health answers 200 with status ok', async () => {
    const res = await fetch(`${base}/api/health`)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.status).toBe('ok')
  })

  test('GET /api/tasks without a token answers 401', async () => {
    const res = await fetch(`${base}/api/tasks`)
    expect(res.status).toBe(401)
  })

  test('POST /api/auth/login without credentials answers 400', async () => {
    const res = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    expect(res.status).toBe(400)
  })

  test('GET /metrics exposes Prometheus metrics', async () => {
    const res = await fetch(`${base}/metrics`)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('http_requests_total')
  })
})
