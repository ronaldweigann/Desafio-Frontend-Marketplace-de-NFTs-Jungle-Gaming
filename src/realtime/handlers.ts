import type { QueryClient } from '@tanstack/react-query'
import { cartQuery } from '@/api/cart'
import { formatEth, parseEth } from '@/lib/eth'
import { pushNotice } from '@/lib/notices'
import type { Cart, Nft } from '@/types/api'
import type { NftUpdatedEvent } from '@/types/realtime'

// Primeira posição da chave de cache da lista do catálogo (ver src/api/nfts.ts).
const CATALOG_KEY = 'nfts'

function knownVersion(queryClient: QueryClient, nftId: string, versions: Map<string, number>): number {
  const detail = queryClient.getQueryData<Nft>(['nft', nftId])
  const line = queryClient.getQueryData<Cart>(cartQuery.queryKey)?.lines.find((l) => l.nftId === nftId)
  return Math.max(versions.get(nftId) ?? 0, detail?.version ?? 0, line?.nft.version ?? 0)
}

export function applyNftUpdated(queryClient: QueryClient, event: NftUpdatedEvent, versions: Map<string, number>): void {
  const nftId = event.resource.id
  const { data } = event

  // Evento antigo ou repetido: não regride um estado mais recente.
  if (event.version <= knownVersion(queryClient, nftId, versions)) return
  versions.set(nftId, event.version)

  // Avisa quem tem esse NFT no carrinho (antes de atualizar o carrinho).
  const cart = queryClient.getQueryData<Cart>(cartQuery.queryKey)
  const lines = cart?.lines.filter((line) => line.nftId === nftId) ?? []
  for (const line of lines) {
    if (line.unitPrice !== data.price) {
      pushNotice(
        `O preço de ${line.nft.name} mudou de ${formatEth(parseEth(line.unitPrice))} para ${formatEth(parseEth(data.price))} ETH. O resumo foi atualizado.`,
      )
    }
    const edition = data.editions.find((e) => e.id === line.editionId)
    if (edition && edition.stock < line.quantity) {
      pushNotice(
        `Só restam ${edition.stock} unidade(s) da edição ${line.editionLabel} de ${line.nft.name}. Ajuste a quantidade no carrinho.`,
      )
    }
  }

  // Detalhe: atualiza direto no cache.
  queryClient.setQueryData<Nft>(['nft', nftId], (old) =>
    old ? { ...old, price: data.price, stock: data.stock, editions: data.editions, version: event.version } : old,
  )
  // Catálogo e carrinho: buscam de novo na API REST (que já reflete a mudança).
  void queryClient.invalidateQueries({ queryKey: [CATALOG_KEY] })
  if (lines.length > 0) void queryClient.invalidateQueries({ queryKey: cartQuery.queryKey })
}

// Depois de reconectar, confere tudo o que está ativo com a API REST.
export function reconcileAll(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: cartQuery.queryKey })
  void queryClient.invalidateQueries({ queryKey: ['nft'] })
  void queryClient.invalidateQueries({ queryKey: [CATALOG_KEY] })
}