import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Cart } from '@/types/api'

export const cartQuery = queryOptions({
  queryKey: ['cart'],
  queryFn: async () => (await api.get<Cart>('/cart')).data,
})

export function useCartActions() {
  const queryClient = useQueryClient()
  const onSuccess = (cart: Cart) => {
    queryClient.setQueryData(cartQuery.queryKey, cart)
  }
  return {
    add: useMutation({
      mutationFn: async (v: { nftId: string; editionId: string; quantity: number }) =>
        (await api.post<Cart>('/cart/items', v)).data,
      onSuccess,
    }),
    setQuantity: useMutation({
      mutationFn: async (v: { lineId: string; quantity: number }) =>
        (await api.patch<Cart>(`/cart/items/${v.lineId}`, { quantity: v.quantity })).data,
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: async (lineId: string) => (await api.delete<Cart>(`/cart/items/${lineId}`)).data,
      onSuccess,
    }),
    applyCoupon: useMutation({
      mutationFn: async (code: string) => (await api.post<Cart>('/cart/coupon', { code })).data,
      onSuccess,
    }),
    removeCoupon: useMutation({
      mutationFn: async () => (await api.delete<Cart>('/cart/coupon')).data,
      onSuccess,
    }),
  }
}