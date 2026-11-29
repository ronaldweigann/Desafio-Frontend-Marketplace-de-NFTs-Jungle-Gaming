import { ws } from 'msw'
import { toSocketIo } from '@mswjs/socket.io-binding'
import { getDb, saveDb } from './db'
import { userIdForToken } from './session'
import type { NftUpdatedEvent } from '@/types/realtime'

// Aceita qualquer endereço que contenha /socket.io/ (é o caminho padrão do Socket.IO).
const link = ws.link(/\/socket\.io\//)
interface Peer {
  io: ReturnType<typeof toSocketIo>
  userId: string | null
  close: () => void
}

const peers = new Set<Peer>()
let lastEvent: NftUpdatedEvent | null = null

export const realtimeHandlers = [
  link.addEventListener('connection', (connection) => {
    console.info('[mock-ws] conexão interceptada pelo MSW') // diagnóstico: pode apagar depois
    const io = toSocketIo(connection)
    const peer: Peer = {
      io,
      userId: null,
      close: () => connection.client.close(1012, 'Servidor simulado reiniciando'),
    }
    peers.add(peer)

    // O cliente informa o token depois de conectar, para o servidor saber de quem é a conexão.
    io.client.on('session.identify', async (payload: unknown) => {
      const token =
        typeof payload === 'object' && payload !== null && 'token' in payload && typeof payload.token === 'string'
          ? payload.token
          : null
      peer.userId = token ? await userIdForToken(token) : null
    })

    connection.client.addEventListener('close', () => {
      peers.delete(peer)
    })
  }),
]

function emit(event: NftUpdatedEvent): void {
  for (const peer of peers) peer.io.client.emit(event.type, event)
}

export interface NftPatch {
  price?: string
  editionStock?: { editionId: string; stock: number }
}

// Muda o NFT no banco simulado e avisa todos os navegadores conectados.
export async function updateNft(nftId: string, patch: NftPatch): Promise<NftUpdatedEvent | null> {
  const db = await getDb()
  const nft = db.nfts.find((n) => n.id === nftId)
  if (!nft) return null

  if (patch.price) nft.price = patch.price
  const change = patch.editionStock
  if (change) {
    const edition = nft.editions.find((e) => e.id === change.editionId)
    if (edition) edition.stock = change.stock
  }
  nft.stock = nft.editions.reduce((sum, e) => sum + e.stock, 0)
  nft.version += 1
  await saveDb()

  const event: NftUpdatedEvent = {
    id: crypto.randomUUID(),
    type: 'nft.updated',
    resource: { type: 'nft', id: nft.id },
    version: nft.version,
    occurredAt: new Date().toISOString(),
    data: { price: nft.price, stock: nft.stock, editions: nft.editions.map((e) => ({ ...e })) },
  }
  lastEvent = event
  emit(event)
  return event
}

// Reenvia o último evento, com o mesmo id (duplicata).
export function replayLastEvent(): void {
  if (lastEvent) emit(lastEvent)
}

// Envia um evento com versão anterior à atual (evento antigo).
export function sendStaleEvent(): void {
  if (lastEvent) emit({ ...lastEvent, id: crypto.randomUUID(), version: lastEvent.version - 1 })
}

// Derruba todas as conexões; o cliente reconecta sozinho.
export function disconnectAll(): void {
  for (const peer of [...peers]) peer.close()
}