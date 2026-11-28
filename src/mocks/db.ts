import { nftFixtures } from './fixtures/nfts'
import type { Nft } from '@/types/api'

export interface DbUser {
  id: string
  name: string
  email: string
  passwordHash: string
}
export interface DbSession {
  token: string
  userId: string
  expiresAt: number
}
export interface DbCart {
  lines: Record<string, number>
  couponCode: string | null
}
export interface DbState {
  nfts: Nft[]
  users: DbUser[]
  sessions: DbSession[]
  carts: Record<string, DbCart>
}

const STORAGE_KEY = 'kurio:db'
export const DEMO_PASSWORD = 'Kurio@123'

export async function hashPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`kurio-demo:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function seed(): Promise<DbState> {
  const passwordHash = await hashPassword(DEMO_PASSWORD)
  return {
    nfts: nftFixtures.map((nft) => ({ ...nft })),
    users: [
      { id: 'user-ana', name: 'Ana Souza', email: 'ana@kurio.test', passwordHash },
      { id: 'user-bruno', name: 'Bruno Lima', email: 'bruno@kurio.test', passwordHash },
    ],
    sessions: [],
    carts: {},
  }
}

function isDbState(value: unknown): value is DbState {
  return (
    typeof value === 'object' &&
    value !== null &&
    'nfts' in value &&
    'users' in value &&
    'sessions' in value &&
    'carts' in value &&
    Array.isArray(value.nfts) &&
    Array.isArray(value.users) &&
    Array.isArray(value.sessions)
  )
}

async function load(): Promise<DbState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isDbState(parsed)) return parsed
    }
  } catch {
    // dados inválidos: recomeça do seed
  }
  return seed()
}

let dbPromise: Promise<DbState> | null = null

export function getDb(): Promise<DbState> {
  dbPromise ??= load()
  return dbPromise
}

export async function saveDb(): Promise<void> {
  const db = await getDb()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // sem persistência: o estado vale só nesta aba
  }
}

export function resetDb(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem('kurio:token')
    localStorage.removeItem('kurio:guest')
  } catch {
    // ignora
  }
  dbPromise = null
}