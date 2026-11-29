import { delay, http, HttpResponse } from 'msw'
import { readJson } from '../body'
import { getDb, saveDb } from '../db'
import type { DbCart, DbState } from '../db'
import { authenticate, unauthorized } from '../session'
import { formatEth, multiplyEth, parseEth } from '@/lib/eth'
import type { Cart, CartLine, Edition, Nft } from '@/types/api'

const NETWORK_FEE = '0.016'
const SEP = '__'
const COUPONS: Record<string, { percent: number; expiresAt: string | null }> = {
  KURIO10: { percent: 10, expiresAt: null },
  BEMVINDO5: { percent: 5, expiresAt: null },
  VELHO20: { percent: 20, expiresAt: '2025-01-01T00:00:00Z' },
}

export function couponProblem(code: string | null): string | null {
  if (!code) return null
  const coupon = COUPONS[code]
  if (!coupon) return 'O cupom aplicado não existe mais.'
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) return 'O cupom aplicado expirou.'
  return null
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

export function entryFor(db: DbState, key: string): DbCart {
  db.carts[key] ??= { lines: {}, couponCode: null }
  return db.carts[key]
}

export function lineIdOf(nftId: string, editionId: string): string {
  return `${nftId}${SEP}${editionId}`
}

function findLine(db: DbState, lineId: string): { nft: Nft; edition: Edition } | null {
  const [nftId = '', editionId = ''] = lineId.split(SEP)
  const nft = db.nfts.find((n) => n.id === nftId)
  const edition = nft?.editions.find((e) => e.id === editionId)
  return nft && edition ? { nft, edition } : null
}

export function buildCart(db: DbState, entry: DbCart): Cart {
  const lines: CartLine[] = []
  let subtotal = 0n
  let itemCount = 0
  for (const [lineId, quantity] of Object.entries(entry.lines)) {
    const found = findLine(db, lineId)
    if (!found) continue
    const { nft, edition } = found
    const lineTotal = multiplyEth(parseEth(nft.price), quantity)
    subtotal += lineTotal
    itemCount += quantity
    lines.push({
      lineId,
      nftId: nft.id,
      editionId: edition.id,
      editionLabel: edition.label,
      quantity,
      nft,
      unitPrice: nft.price,
      lineTotal: formatEth(lineTotal),
      maxQuantity: edition.stock,
    })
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

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function stockError(stock: number) {
  const message = stock === 0 ? 'Esta edição está esgotada.' : `Só há ${stock} unidade(s) desta edição.`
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
    const lineId = lineIdOf(textOf(body.nftId), textOf(body.editionId))
    const quantity = quantityOf(body.quantity)
    const db = await getDb()
    const found = findLine(db, lineId)
    if (!found) return HttpResponse.json({ message: 'NFT ou edição não encontrados.' }, { status: 404 })
    if (quantity === null) return HttpResponse.json({ message: 'Quantidade inválida.' }, { status: 422 })
    const entry = entryFor(db, owner.key)
    const next = (entry.lines[lineId] ?? 0) + quantity
    if (next > found.edition.stock) return stockError(found.edition.stock)
    entry.lines[lineId] = next
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.patch('/api/cart/items/:lineId', async ({ request, params }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const body = await readJson(request)
    const lineId = String(params.lineId)
    const quantity = quantityOf(body.quantity)
    const db = await getDb()
    const found = findLine(db, lineId)
    if (!found) return HttpResponse.json({ message: 'NFT ou edição não encontrados.' }, { status: 404 })
    if (quantity === null) return HttpResponse.json({ message: 'Quantidade inválida.' }, { status: 422 })
    if (quantity > found.edition.stock) return stockError(found.edition.stock)
    const entry = entryFor(db, owner.key)
    entry.lines[lineId] = quantity
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.delete('/api/cart/items/:lineId', async ({ request, params }) => {
    await delay(200)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const db = await getDb()
    const entry = entryFor(db, owner.key)
    delete entry.lines[String(params.lineId)]
    await saveDb()
    return HttpResponse.json(buildCart(db, entry))
  }),

  http.post('/api/cart/coupon', async ({ request }) => {
    await delay(300)
    const owner = await resolveOwner(request)
    if ('response' in owner) return owner.response
    const body = await readJson(request)
    const code = textOf(body.code).trim().toUpperCase()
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
      for (const [lineId, quantity] of Object.entries(guest.lines)) {
        const found = findLine(db, lineId)
        if (found) mine.lines[lineId] = Math.min((mine.lines[lineId] ?? 0) + quantity, found.edition.stock)
      }
      delete db.carts[guestKey]
      await saveDb()
    }
    return HttpResponse.json(buildCart(db, mine))
  }),
]