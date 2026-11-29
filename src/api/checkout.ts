import { queryOptions } from '@tanstack/react-query'
import { api } from './client'
import type { Order, Quote, Wallet, WalletProvider } from '@/types/api'

export const quoteQuery = queryOptions({
  queryKey: ['quote'],
  queryFn: async () => (await api.post<Quote>('/quote')).data,
  staleTime: 0,
  gcTime: 0,
})

export const walletsQuery = queryOptions({
  queryKey: ['wallets'],
  queryFn: async () => (await api.get<Wallet[]>('/wallets')).data,
})

export const pendingOrderQuery = queryOptions({
  queryKey: ['order', 'pending'],
  queryFn: async () => (await api.get<Order | null>('/orders/pending')).data,
  staleTime: 0,
})

// Enquanto o pedido está pendente, consulta de novo a cada 1,5 s.
export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: ['order', id],
    queryFn: async ({ signal }) => (await api.get<Order>(`/orders/${id}`, { signal })).data,
    retry: false,
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? 1500 : false),
  })

export async function connectWallet(walletId: string): Promise<void> {
  await api.post(`/wallets/${walletId}/connect`)
}

export interface CreateOrderInput {
  walletId: string
  provider: WalletProvider
  quoteTotal: string
}

export async function createOrder(input: CreateOrderInput, idempotencyKey: string): Promise<Order> {
  const { data } = await api.post<Order>('/orders', input, { headers: { 'Idempotency-Key': idempotencyKey } })
  return data
}