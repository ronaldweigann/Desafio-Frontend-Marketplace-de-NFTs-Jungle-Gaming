import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api } from './client'
import type { NftListParams, NftListResponse } from '@/types/api'

async function fetchNfts(params: NftListParams, signal: AbortSignal): Promise<NftListResponse> {
  const { data } = await api.get<NftListResponse>('/nfts', { params, signal })
  return data
}

export const nftsQuery = (params: NftListParams) =>
  queryOptions({
    queryKey: ['nfts', params],
    queryFn: ({ signal }) => fetchNfts(params, signal),
    placeholderData: keepPreviousData,
  })