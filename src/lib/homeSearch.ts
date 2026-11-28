import { isNetwork, isSortKey } from '@/types/api'
import type { Network, SortKey } from '@/types/api'

export interface HomeSearch {
  q?: string
  collection?: string
  network?: Network
  min?: string
  max?: string
  sort?: SortKey
  page?: number
}

// O router converte "1.5" em número; aceitamos os dois formatos.
export function decimal(value: unknown): string | undefined {
  const s = typeof value === 'number' ? String(value) : value
  return typeof s === 'string' && /^\d+(\.\d{1,18})?$/.test(s) ? s : undefined
}

function text(value: unknown): string | undefined {
  const s = typeof value === 'number' ? String(value) : value
  return typeof s === 'string' && s.trim() ? s.trim() : undefined
}

export function validateHomeSearch(search: Record<string, unknown>): HomeSearch {
  const page = Number(search.page)
  return {
    q: text(search.q),
    collection: text(search.collection),
    network: isNetwork(search.network) ? search.network : undefined,
    min: decimal(search.min),
    max: decimal(search.max),
    sort: isSortKey(search.sort) ? search.sort : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  }
}