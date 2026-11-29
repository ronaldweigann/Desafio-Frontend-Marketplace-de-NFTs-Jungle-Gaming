import type { Edition } from './api'

export interface NftUpdatedData {
  price: string
  stock: number
  editions: Edition[]
}

export interface NftUpdatedEvent {
  id: string
  type: 'nft.updated'
  resource: { type: 'nft'; id: string }
  version: number
  occurredAt: string
  data: NftUpdatedData
}