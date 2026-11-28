import { delay, http, HttpResponse } from 'msw'
import { getDb, saveDb } from '../db'
import type { DbCart, DbState } from '../db'
import { authenticate, unauthorized } from '../session'
import { formatEth, multiplyEth, parseEth } from '@/lib/eth'
import type { Cart, CartLine } from '@/types/api'
import { readJson } from '../body'

const NETWORK_FEE = '0.016'
const COUPONS: Record<string, { percent: number; expiresAt: string | null }> = {
  KURIO10: { percent: 10, expiresAt: null },
  BEMVINDO5: { percent: 5, expiresAt: null },
  VELHO20: { percent: 20, expiresAt: '2025-01-01T00:00:00Z' },
}

type Owner = { key: string } | { response: Response }

async function resolveOwner(request: Request): Promise<Owner> {
  const user = await authenticate(request)
  if (user) return { key: `user:${user.id}` }
  if (request.headers.get('Authorization')) return { response: unauthorized() }
  const guest = request.headers.get('X-Guest-Id')
  if (guest) return { key: `guest:${guest}` }
  return { response: HttpResponse.json({ message: 'Identificação do carrinho ausente.' }, { status: 400 }) }
}

function entryFor(db: DbState, key: string): DbCart {
  db.carts[key] ??= { lines: {}, couponCode: null }
  return db.carts[key]
}

function buildCart(db: DbState, entry: DbCart): Cart {
  const lines: CartLine[] = []
  let subtotal = 0n
  let itemCount = 0
  for (const [nftId, quantity] of Object.entries(entry.lines)) {
    const nft = db.nfts.find((n) => n.id === nftId)
    if (!nft) continue
    const lineTotal = multiplyEth(parseEth(nft.price), quantity)
    subtotal += lineTotal
    itemCount += quantity
    lines.push({ nftId, quantity, nft, unitPrice: nft.price, lineTotal: formatEth(lineTotal), maxQuantity: nft.stock })
  }
  const coupon = entry.couponCode ? COUPONS[entry.couponCode] : undefined
  const discount = coupon ? (subtotal * BigInt(coupon.percent)) / 100n : 0n
  const fee = lines.length > 0 ? parseEth(NETWORK_FEE) : 0n
  return {
    lines,
    couponCode: entry.couponCode,
    subtotal: formatEth(subtotal),
    discount: formatEth(discount),
    networkFee: formatEth(fee),
    total: formatEth(subtotal - discount + fee),
    itemCount,
  }
}

function quantityOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : null
}

function stockError(stock: number) {
  const message = stock === 0 ? 'Este NFT está esgotado.' : `Só há ${stock} unidade(s) disponível(is).`
  return HttpResponse.json({ message }, { status: 409 })
}

export const cartHandlers = [
  http.get('/api/cart', async ({ request }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const db = await getDb()
    return HttpResponse.json(buildCart(db, entryFor(db, owner.key)))
  }),

  http.post('/api/cart/items', async ({ request }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const body = await readJson(request)
    const quantity = quantityOf(body.quantity)
    const db = await getDb()
    const nft = db.nfts.find((n) => n.id === body.nftId)
    if (!nft) return HttpResponse.json({ message: 'NFT não encontrado.' }, { status: 404 })
    if (quantity === null) return HttpResponse.json({ message: 'Quantidade inválida.' }, { status: 422 })
    const entry = entryFor(db, owner.key)
    const next = (entry.lines[nft.id] ?? 0) + quantity
    if (next > nft.stock) return stockError(nft.stock)
    entry.lines[nft.id] = next
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.patch('/api/cart/items/:nftId', async ({ request, params }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const body = await readJson(request)
    const quantity = quantityOf(body.quantity)
    const db = await getDb()
    const nft = db.nfts.find((n) => n.id === String(params.nftId))
    if (!nft) return HttpResponse.json({ message: 'NFT não encontrado.' }, { status: 404 })
    if (quantity === null) return HttpResponse.json({ message: 'Quantidade inválida.' }, { status: 422 })
    if (quantity > nft.stock) return stockError(nft.stock)
    const entry = entryFor(db, owner.key)
    entry.lines[nft.id] = quantity
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.delete('/api/cart/items/:nftId', async ({ request, params }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const db = await getDb()
    const entry = entryFor(db, owner.key)
    delete entry.lines[String(params.nftId)]
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.post('/api/cart/coupon', async ({ request }) => {
    await delay(300)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const body = await readJson(request)
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
    const coupon = COUPONS[code]
    if (!coupon) return HttpResponse.json({ message: 'Cupom inválido.' }, { status: 422 })
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      return HttpResponse.json({ message: 'Este cupom expirou.' }, { status: 410 })
    }
    const db = await getDb()
    const entry = entryFor(db, owner.key)
    entry.couponCode = code
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.delete('/api/cart/coupon', async ({ request }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const db = await getDb()
    const entry = entryFor(db, owner.key)
    entry.couponCode = null
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.post('/api/cart/merge', async ({ request }) => {
    const user = await authenticate(request)
    if (!user) return unauthorized()
    const db = await getDb()
    const guestKey = `guest:${request.headers.get('X-Guest-Id') ?? ''}`
    const guest = db.carts[guestKey]
    const mine = entryFor(db, `user:${user.id}`)
    if (guest) {
      for (const [nftId, quantity] of Object.entries(guest.lines)) {
        const nft = db.nfts.find((n) => n.id === nftId)
        if (nft) mine.lines[nftId] = Math.min((mine.lines[nftId] ?? 0) + quantity, nft.stock)
      }
      delete db.carts[guestKey]
      await saveDb()
    }
    return HttpResponse.json(buildCart(db, mine))
  }),
]