export const COLLECTIONS = [
  'Arte digital', 'Fotografia', 'Música', 'Arte 3D', 'Colecionáveis',
  'Generativa', 'Jogos', 'Assinaturas', 'Utilidade',
] as const

export const NETWORKS = ['Ethereum', 'Polygon', 'Solana'] as const
export type Network = (typeof NETWORKS)[number]

export const SORT_KEYS = ['recent', 'price-asc', 'price-desc', 'name'] as const
export type SortKey = (typeof SORT_KEYS)[number]

export function isNetwork(value: unknown): value is Network {
  return NETWORKS.some((n) => n === value)
}
export function isSortKey(value: unknown): value is SortKey {
  return SORT_KEYS.some((k) => k === value)
}

export interface Edition {
  id: string
  label: string
  stock: number
}
export interface Nft {
  id: string
  tokenId: string
  name: string
  imageBase: string // ex.: /images/nfts/glasses-ape
  price: string // ETH como string decimal
  oldPrice?: string
  collection: string
  network: Network
  rarity: 'Comum' | 'Raro'
  stock: number
  version: number
  createdAt: string
  gallery: string[]
  description: string
  editions: Edition[]
}

export interface NftListParams {
  search?: string
  collection?: string
  network?: Network
  minPrice?: string
  maxPrice?: string
  sort: SortKey
  page: number
}

export interface NftListResponse {
  items: Nft[]
  page: number
  pageSize: number
  total: number
  totalPages: number
  facets: {
    collections: Record<string, number>
    networks: Record<string, number>
  }
}

export interface User {
  id: string
  name: string
  email: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface CartLine {
  nftId: string
  quantity: number
  nft: Nft
  unitPrice: string
  lineTotal: string
  maxQuantity: number
  lineId: string
  editionId: string
  editionLabel: string
}

export interface Cart {
  lines: CartLine[]
  couponCode: string | null
  subtotal: string
  discount: string
  networkFee: string
  total: string
  itemCount: number
}

export const WALLET_PROVIDERS = ['WalletConnect', 'MetaMask', 'Coinbase Wallet'] as const
export type WalletProvider = (typeof WALLET_PROVIDERS)[number]
export function isWalletProvider(value: unknown): value is WalletProvider {
  return WALLET_PROVIDERS.some((p) => p === value)
}

export interface Wallet {
  id: string
  label: string
  address: string
  network: Network
  primary: boolean
}

export type OrderStatus = 'pending' | 'confirmed' | 'declined'

export interface OrderLine {
  nftId: string
  editionId: string
  editionLabel: string
  name: string
  tokenId: string
  imageBase: string
  quantity: number
  unitPrice: string
  lineTotal: string
}

export interface Order {
  id: string
  status: OrderStatus
  createdAt: string
  updatedAt: string
  lines: OrderLine[]
  couponCode: string | null
  subtotal: string
  discount: string
  networkFee: string
  total: string
  wallet: { label: string; address: string; network: Network; provider: WalletProvider }
  transactionHash: string | null
  declineReason: string | null
}

export interface QuoteIssue {
  lineId: string
  message: string
}

export interface Quote {
  cart: Cart
  issues: QuoteIssue[]
}