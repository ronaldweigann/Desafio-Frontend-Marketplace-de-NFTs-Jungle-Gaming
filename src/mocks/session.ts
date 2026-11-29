import { HttpResponse } from 'msw'
import { getDb } from './db'
import type { DbUser } from './db'
import { getScenario, setScenario } from './scenarios'
import type { User } from '@/types/api'

export async function authenticate(request: Request): Promise<DbUser | null> {
  const header = request.headers.get('Authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return null

  const db = await getDb()
  if (getScenario() === 'expired') {
    setScenario('normal') // a expiração vale uma vez só
    db.sessions = db.sessions.filter((s) => s.token !== token)
    return null
  }
  const session = db.sessions.find((s) => s.token === token && s.expiresAt > Date.now())
  return session ? (db.users.find((u) => u.id === session.userId) ?? null) : null
}

export function unauthorized() {
  return HttpResponse.json({ message: 'Sessão inválida ou expirada.' }, { status: 401 })
}

export function toPublicUser(user: DbUser): User {
  return { id: user.id, name: user.name, email: user.email }
}

export async function userIdForToken(token: string): Promise<string | null> {
  const db = await getDb()
  const session = db.sessions.find((s) => s.token === token && s.expiresAt > Date.now())
  return session?.userId ?? null
}