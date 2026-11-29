import { delay, http, HttpResponse } from 'msw'
import { readJson } from '../body'
import { getDb, saveDb } from '../db'
import type { DbOrder, DbState } from '../db'
import { getScenario, setScenario } from '../scenarios'
import { authenticate, unauthorized } from '../session'
import { buildCart, couponProblem, entryFor, lineIdOf } from './cart'
import { isWalletProvider } from '@/types/api'
import type { Order, Quote, QuoteIssue } from '@/types/api'

const SETTLE_MS = 3000 // tempo até a "carteira" responder

function toOrder(o: DbOrder): Order {
  return {
    id: o.id,
    status: o.status,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    lines: o.lines,
    couponCode: o.couponCode,
    subtotal: o.subtotal,
    discount: o.discount,
    networkFee: o.networkFee,
    total: o.total,
    wallet: o.wallet,
    transactionHash: o.transactionHash,
    declineReason: o.declineReason,
  }
}

function fakeHash(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`
}

// Revalida preço, disponibilidade, cupom e taxas.
function quoteFor(db: DbState, userId: string): Quote {
  const entry = entryFor(db, `user:${userId}`)
  const cart = buildCart(db, entry)
  const issues: QuoteIssue[] = []
  for (const line of cart.lines) {
    if (line.quantity > line.maxQuantity) {
      issues.push({
        lineId: line.lineId,
        message:
          line.maxQuantity === 0
            ? `${line.nft.name} (${line.editionLabel}) está esgotado.`
            : `Só restam ${line.maxQuantity} unidade(s) de ${line.nft.name} (${line.editionLabel}).`,
      })
    }
  }
  const coupon = couponProblem(cart.couponCode)
  if (coupon) issues.push({ lineId: '', message: coupon })
  return { cart, issues }
}

// Resolve o pedido pendente quando o tempo da "carteira" acaba.
async function settlePending(db: DbState, order: DbOrder): Promise<void> {
  if (order.status !== 'pending' || Date.now() < order.settleAt) return
  order.updatedAt = new Date().toISOString()

  if (order.outcome === 'declined') {
    order.status = 'declined'
    order.declineReason = 'Pagamento recusado pela carteira.'
    await saveDb()
    return
  }

  const short = order.lines.find((line) => {
    const edition = db.nfts.find((n) => n.id === line.nftId)?.editions.find((e) => e.id === line.editionId)
    return !edition || edition.stock < line.quantity
  })
  if (short) {
    order.status = 'declined'
    order.declineReason = `Estoque insuficiente para ${short.name}.`
    await saveDb()
    return
  }

  const cartEntry = entryFor(db, `user:${order.userId}`)
  for (const line of order.lines) {
    const nft = db.nfts.find((n) => n.id === line.nftId)
    const edition = nft?.editions.find((e) => e.id === line.editionId)
    if (nft && edition) {
      edition.stock -= line.quantity
      nft.stock = nft.editions.reduce((sum, e) => sum + e.stock, 0)
      nft.version += 1
    }
    // Remove do carrinho só o que foi comprado.
    const id = lineIdOf(line.nftId, line.editionId)
    const remaining = (cartEntry.lines[id] ?? 0) - line.quantity
    if (remaining > 0) cartEntry.lines[id] = remaining
    else delete cartEntry.lines[id]
  }
  if (Object.keys(cartEntry.lines).length === 0) cartEntry.couponCode = null

  order.status = 'confirmed'
  order.transactionHash = fakeHash()
  await saveDb()
}

async function settleAll(db: DbState, userId: string): Promise<void> {
  for (const order of db.orders) {
    if (order.userId === userId) await settlePending(db, order)
  }
}

export const checkoutHandlers = [
  http.get('/api/wallets', async ({ request }) => {
    await delay(200)
    const user = await authenticate(request)
    if (!user) return unauthorized()
    const db = await getDb()
    const wallets = db.wallets
      .filter((w) => w.userId === user.id)
      .map((w) => ({ id: w.id, label: w.label, address: w.address, network: w.network, primary: w.primary }))
    return HttpResponse.json(wallets)
  }),

  http.post('/api/wallets/:id/connect', async ({ request, params }) => {
    await delay(700)
    const user = await authenticate(request)
    if (!user) return unauthorized()
    if (getScenario() === 'wallet-declined') {
      return HttpResponse.json({ message: 'Conexão recusada na carteira.' }, { status: 403 })
    }
    const db = await getDb()
    const wallet = db.wallets.find((w) => w.id === String(params.id) && w.userId === user.id)
    if (!wallet) return HttpResponse.json({ message: 'Carteira não encontrada.' }, { status: 404 })
    return HttpResponse.json({ connected: true, walletId: wallet.id })
  }),

  http.post('/api/quote', async ({ request }) => {
    await delay(300)
    const user = await authenticate(request)
    if (!user) return unauthorized()
    if (getScenario() === 'error') {
      return HttpResponse.json({ message: 'Falha simulada no servidor.' }, { status: 500 })
    }
    const db = await getDb()
    return HttpResponse.json(quoteFor(db, user.id))
  }),

  // Precisa vir ANTES de "/api/orders/:id".
  http.get('/api/orders/pending', async ({ request }) => {
    await delay(150)
    const user = await authenticate(request)
    if (!user) return unauthorized()
    const db = await getDb()
    await settleAll(db, user.id)
    const pending = db.orders.find((o) => o.userId === user.id && o.status === 'pending')
    return HttpResponse.json(pending ? toOrder(pending) : null)
  }),

  http.get('/api/orders/:id', async ({ request, params }) => {
    await delay(200)
    const user = await authenticate(request)
    if (!user) return unauthorized()
    const db = await getDb()
    await settleAll(db, user.id)
    const order = db.orders.find((o) => o.id === String(params.id) && o.userId === user.id)
    return order ? HttpResponse.json(toOrder(order)) : HttpResponse.json({ message: 'Pedido não encontrado.' }, { status: 404 })
  }),

  http.post('/api/orders', async ({ request }) => {
    await delay(600)
    const user = await authenticate(request)
    if (!user) return unauthorized()

    const key = request.headers.get('Idempotency-Key')
    if (!key) return HttpResponse.json({ message: 'Idempotency-Key ausente.' }, { status: 400 })

    const scenario = getScenario()
    if (scenario === 'error') {
      return HttpResponse.json({ message: 'Falha simulada no servidor.' }, { status: 500 })
    }

    const body = await readJson(request)
    const walletId = typeof body.walletId === 'string' ? body.walletId : ''
    const provider = isWalletProvider(body.provider) ? body.provider : null
    const quoteTotal = typeof body.quoteTotal === 'string' ? body.quoteTotal : ''
    const requestHash = `${walletId}|${provider ?? ''}|${quoteTotal}`

    const db = await getDb()
    await settleAll(db, user.id)

    // A partir daqui não há mais "await" até o push: a checagem e a criação são atômicas,
    // então dois cliques ao mesmo tempo nunca criam dois pedidos.
    const existing = db.orders.find((o) => o.userId === user.id && o.idempotencyKey === key)
    if (existing) {
      if (existing.requestHash !== requestHash) {
        return HttpResponse.json(
          { code: 'IDEMPOTENCY_CONFLICT', message: 'Esta chave já foi usada com outro conteúdo.' },
          { status: 409 },
        )
      }
      return HttpResponse.json(toOrder(existing), { status: 200, headers: { 'Idempotent-Replayed': 'true' } })
    }

    const pending = db.orders.find((o) => o.userId === user.id && o.status === 'pending')
    if (pending) {
      return HttpResponse.json(
        { code: 'ORDER_PENDING', message: 'Você já tem um pedido em andamento.', orderId: pending.id },
        { status: 409 },
      )
    }

    const wallet = db.wallets.find((w) => w.id === walletId && w.userId === user.id)
    if (!wallet || !provider) {
      return HttpResponse.json({ message: 'Selecione e conecte uma carteira.' }, { status: 422 })
    }

    const quote = quoteFor(db, user.id)
    if (quote.cart.lines.length === 0) {
      return HttpResponse.json({ message: 'Seu carrinho está vazio.' }, { status: 422 })
    }
    if (quote.issues.length > 0 || quote.cart.total !== quoteTotal) {
      const message =
        quote.issues[0]?.message ??
        `Os valores mudaram: o total agora é ${quote.cart.total} ETH. Revise e confirme novamente.`
      return HttpResponse.json({ code: 'QUOTE_CHANGED', message, quote }, { status: 409 })
    }

    const now = new Date().toISOString()
    const order: DbOrder = {
      id: `ord-${crypto.randomUUID().slice(0, 8)}`,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      lines: quote.cart.lines.map((l) => ({
        nftId: l.nftId,
        editionId: l.editionId,
        editionLabel: l.editionLabel,
        name: l.nft.name,
        tokenId: l.nft.tokenId,
        imageBase: l.nft.imageBase,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        lineTotal: l.lineTotal,
      })),
      couponCode: quote.cart.couponCode,
      subtotal: quote.cart.subtotal,
      discount: quote.cart.discount,
      networkFee: quote.cart.networkFee,
      total: quote.cart.total,
      wallet: { label: wallet.label, address: wallet.address, network: wallet.network, provider },
      transactionHash: null,
      declineReason: null,
      userId: user.id,
      idempotencyKey: key,
      requestHash,
      settleAt: Date.now() + SETTLE_MS,
      outcome: scenario === 'payment-declined' ? 'declined' : 'confirmed',
    }
    db.orders.push(order)
    await saveDb()

    // Cenário de timeout: o pedido foi criado, mas a resposta se perde.
    // Repetir a chamada com a mesma chave recupera o mesmo pedido.
    if (scenario === 'order-timeout') {
      setScenario('normal')
      return HttpResponse.error()
    }
    return HttpResponse.json(toOrder(order), { status: 201 })
  }),
]