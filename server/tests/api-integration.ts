// API integration test against a running stack (frontend Nginx -> backend -> MongoDB).
// Usage: BASE_URL=http://frontend bun tests/api-integration.ts
// Going through the frontend also proves the Nginx /api proxy works.
const BASE_URL = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '')
const API = `${BASE_URL}/api`
const WAIT_SECONDS = Number(process.env.WAIT_SECONDS || 90)

let failures = 0

function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
  if (!ok) failures++
}

async function call(method: string, path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let json: any = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  return { status: res.status, json }
}

async function waitForHealthy() {
  const deadline = Date.now() + WAIT_SECONDS * 1000
  while (Date.now() < deadline) {
    try {
      const { status, json } = await call('GET', '/health')
      if (status === 200 && json?.db === 'up') return true
    } catch {
      // stack still starting
    }
    await Bun.sleep(2000)
  }
  return false
}

console.log(`API integration test against ${API}`)

const healthy = await waitForHealthy()
check('stack becomes healthy (API up, database connected)', healthy)
if (!healthy) process.exit(1)

const email = `ci-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`
const password = 'ci-password-123'

const register = await call('POST', '/auth/register', { name: 'CI User', email, password })
check('register a new user returns 201 and a token', register.status === 201 && !!register.json?.token, `status ${register.status}`)

const duplicate = await call('POST', '/auth/register', { name: 'CI User', email, password })
check('registering the same email again returns 409', duplicate.status === 409, `status ${duplicate.status}`)

const badLogin = await call('POST', '/auth/login', { email, password: 'wrong-password' })
check('login with wrong password returns 401', badLogin.status === 401, `status ${badLogin.status}`)

const login = await call('POST', '/auth/login', { email, password })
const token: string | undefined = login.json?.token
check('login returns 200 and a token', login.status === 200 && !!token, `status ${login.status}`)

const noAuth = await call('GET', '/tasks')
check('listing tasks without a token returns 401', noAuth.status === 401, `status ${noAuth.status}`)

const invalid = await call('POST', '/tasks', { description: 'no title' }, token)
check('creating a task without a title returns 400', invalid.status === 400, `status ${invalid.status}`)

const created = await call('POST', '/tasks', { title: 'CI task', priority: 'high' }, token)
const taskId: string | undefined = created.json?._id
check('create a task returns 201', created.status === 201 && !!taskId, `status ${created.status}`)

const list = await call('GET', '/tasks', undefined, token)
check(
  'list tasks contains the new task',
  list.status === 200 && Array.isArray(list.json) && list.json.some((t: any) => t._id === taskId),
  `status ${list.status}`,
)

const updated = await call('PUT', `/tasks/${taskId}`, { status: 'done' }, token)
check('update task status to done', updated.status === 200 && updated.json?.status === 'done', `status ${updated.status}`)

const removed = await call('DELETE', `/tasks/${taskId}`, undefined, token)
check('delete task returns 204', removed.status === 204, `status ${removed.status}`)

const gone = await call('PUT', `/tasks/${taskId}`, { status: 'todo' }, token)
check('deleted task is no longer found (404)', gone.status === 404, `status ${gone.status}`)

console.log(failures === 0 ? '\nAll API integration checks passed.' : `\n${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
