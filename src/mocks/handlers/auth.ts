import { delay, http, HttpResponse } from 'msw'
import { getDb, hashPassword, saveDb } from '../db'
import { getScenario } from '../scenarios'
import { authenticate, toPublicUser, unauthorized } from '../session'
import type { AuthResponse } from '@/types/api'
import { readJson } from '../body'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

async function startSession(userId: string): Promise<string> {
  const db = await getDb()
  const token = crypto.randomUUID()
  db.sessions.push({ token, userId, expiresAt: Date.now() + 30 * 60_000 })
  await saveDb()
  return token
}

export const authHandlers = [
  http.post('/api/auth/register', async ({ request }) => {
    await delay(400)
    if (getScenario() === 'error') {
      return HttpResponse.json({ message: 'Falha simulada no servidor.' }, { status: 500 })
    }
    const body = await readJson(request)
    const name = text(body.name)
    const email = text(body.email).toLowerCase()
    const password = typeof body.password === 'string' ? body.password : ''

    if (name.length < 2) return HttpResponse.json({ message: 'Informe seu nome.', field: 'name' }, { status: 422 })
    if (!EMAIL.test(email)) return HttpResponse.json({ message: 'Informe um e-mail válido.', field: 'email' }, { status: 422 })
    if (password.length < 8) {
      return HttpResponse.json({ message: 'A senha precisa ter ao menos 8 caracteres.', field: 'password' }, { status: 422 })
    }

    const db = await getDb()
    if (db.users.some((u) => u.email === email)) {
      return HttpResponse.json({ message: 'Este e-mail já está cadastrado.', field: 'email' }, { status: 409 })
    }
    const user = { id: `user-${crypto.randomUUID()}`, name, email, passwordHash: await hashPassword(password) }
    db.users.push(user)
    const response: AuthResponse = { token: await startSession(user.id), user: toPublicUser(user) }
    return HttpResponse.json(response, { status: 201 })
  }),

  http.post('/api/auth/login', async ({ request }) => {
    await delay(400)
    if (getScenario() === 'error') {
      return HttpResponse.json({ message: 'Falha simulada no servidor.' }, { status: 500 })
    }
    const body = await readJson(request)
    const email = text(body.email).toLowerCase()
    const password = typeof body.password === 'string' ? body.password : ''
    const db = await getDb()
    const user = db.users.find((u) => u.email === email)
    if (!user || user.passwordHash !== (await hashPassword(password))) {
      return HttpResponse.json({ message: 'E-mail ou senha incorretos.' }, { status: 401 })
    }
    const response: AuthResponse = { token: await startSession(user.id), user: toPublicUser(user) }
    return HttpResponse.json(response)
  }),

  http.post('/api/auth/logout', async ({ request }) => {
    const header = request.headers.get('Authorization')
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null
    const db = await getDb()
    db.sessions = db.sessions.filter((s) => s.token !== token)
    await saveDb()
    return new HttpResponse(null, { status: 204 })
  }),

  http.get('/api/auth/me', async ({ request }) => {
    const user = await authenticate(request)
    return user ? HttpResponse.json(toPublicUser(user)) : unauthorized()
  }),
]