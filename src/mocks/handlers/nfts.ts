import { delay, http, HttpResponse } from 'msw'
import { getDb } from '../db'
import { getScenario } from '../scenarios'
import { parseEth } from '@/lib/eth'
import { isNetwork, isSortKey } from '@/types/api'
import type { Nft, NftListResponse } from '@/types/api'

const PAGE_SIZE = 9

function tryParse(value: string | null): bigint | null {
  if (!value) return null
  try {
    return parseEth(value)
  } catch {
    return null
  }
}

function countBy(items: Nft[], key: 'collection' | 'network'): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const item of items) counts[item[key]] = (counts[item[key]] ?? 0) + 1
  return counts
}

function compare(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export const nftHandlers = [
  http.get('/api/nfts', async ({ request }) => {
    const scenario = getScenario()
    await delay(scenario === 'slow' ? 3000 : 350)
    const db = await getDb()
    if (scenario === 'error') {
      return HttpResponse.json({ message: 'Falha simulada no servidor.' }, { status: 500 })
    }

    const params = new URL(request.url).searchParams
    const base = scenario === 'empty' ? [] : db.nfts
    const search = (params.get('search') ?? '').trim().toLowerCase()
    const collection = params.get('collection')
    const network = params.get('network')
    const min = tryParse(params.get('minPrice'))
    const max = tryParse(params.get('maxPrice'))
    const sortParam = params.get('sort')
    const sort = isSortKey(sortParam) ? sortParam : 'recent'
    const page = Math.max(1, Number(params.get('page')) || 1)

    const items = base.filter((nft) => {
      if (search && !`${nft.name} #${nft.tokenId}`.toLowerCase().includes(search)) return false
      if (collection && nft.collection !== collection) return false
      if (isNetwork(network) && nft.network !== network) return false
      const price = parseEth(nft.price)
      if (min !== null && price < min) return false
      if (max !== null && price > max) return false
      return true
    })

    items.sort((a, b) => {
      switch (sort) {
        case 'price-asc':
          return compare(parseEth(a.price), parseEth(b.price))
        case 'price-desc':
          return compare(parseEth(b.price), parseEth(a.price))
        case 'name':
          return a.name.localeCompare(b.name)
        default:
          return b.createdAt.localeCompare(a.createdAt)
      }
    })

    const total = items.length
    const body: NftListResponse = {
      items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
      page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      facets: { collections: countBy(base, 'collection'), networks: countBy(base, 'network') },
    }
    return HttpResponse.json(body)
  }),

  http.get('/api/nfts/:id', async ({ params }) => {
    await delay(250)
    const db = await getDb()
    const nft = db.nfts.find((item) => item.id === String(params.id))
    if (!nft) return HttpResponse.json({ message: 'NFT não encontrado.' }, { status: 404 })
    return HttpResponse.json(nft)
  }),
]