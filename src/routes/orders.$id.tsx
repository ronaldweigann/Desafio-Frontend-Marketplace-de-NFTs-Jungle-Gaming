import { useEffect } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { orderQuery } from '@/api/checkout'
import { getErrorStatus } from '@/api/errors'
import { Skeleton } from '@/components/ui/skeleton'

export const Route = createFileRoute('/orders/$id')({
  component: OrderPage,
})

function shortAddress(address: string): string {
  return address.startsWith('0x') && address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address
}

function OrderPage() {
  const { id } = Route.useParams()
  const queryClient = useQueryClient()
  const { data: order, isPending, isError, error, refetch } = useQuery(orderQuery(id))
  const status = order?.status

  // Quando o pedido termina, o carrinho e o estoque precisam ser lidos de novo.
  useEffect(() => {
    if (status === 'confirmed' || status === 'declined') {
      void queryClient.invalidateQueries({ queryKey: ['cart'] })
      void queryClient.invalidateQueries({ queryKey: ['nfts'] })
      void queryClient.invalidateQueries({ queryKey: ['nft'] })
    }
  }, [status, queryClient])

  if (isPending) {
    return (
      <div className="mx-auto max-w-300 px-4 pt-10 lg:px-0">
        <Skeleton className="h-64 w-full max-w-xl" />
      </div>
    )
  }

  if (isError) {
    const notFound = getErrorStatus(error) === 404
    return (
      <div role="alert" className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6">
        <p className="font-bold">{notFound ? 'Pedido não encontrado.' : 'Não foi possível carregar o pedido.'}</p>
        {notFound ? (
          <Link to="/" className="mt-3 inline-block text-highlight underline">
            Voltar ao catálogo
          </Link>
        ) : (
          <button type="button" onClick={() => void refetch()} className="mt-3 cursor-pointer text-highlight underline">
            Tentar novamente
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-300 px-4 pt-10 lg:px-0">
      <section aria-labelledby="pedido-titulo" className="max-w-xl rounded-sm bg-surface p-5 text-sm">
        {order.status === 'pending' && (
          <div role="status">
            <h1 id="pedido-titulo" className="text-xl font-bold">
              Aguardando confirmação…
            </h1>
            <p className="mt-1 text-sand">
              Pedido <strong>{order.id}</strong>. A carteira está confirmando sua compra. Pode recarregar a página, o pedido continua aqui.
            </p>
          </div>
        )}
        {order.status === 'confirmed' && (
          <div role="status">
            <h1 id="pedido-titulo" className="text-xl font-bold text-highlight">
              Compra confirmada
            </h1>
            <p className="mt-1 text-sand">
              Pedido <strong>{order.id}</strong> · {new Date(order.createdAt).toLocaleString('pt-BR')}
            </p>
          </div>
        )}
        {order.status === 'declined' && (
          <div role="alert">
            <h1 id="pedido-titulo" className="text-xl font-bold text-destructive">
              Compra recusada
            </h1>
            <p className="mt-1">{order.declineReason ?? 'O pagamento não foi concluído.'}</p>
            <p className="mt-1 text-sand">Seus itens continuam no carrinho. Nada foi cobrado.</p>
          </div>
        )}

        <ul className="mt-4 space-y-2 border-t border-line pt-3">
          {order.lines.map((line) => (
            <li key={`${line.nftId}-${line.editionId}`} className="flex justify-between gap-2">
              <span>
                {line.quantity}× {line.name} #{line.tokenId}
                <span className="block text-xs text-sand">Edição {line.editionLabel}</span>
              </span>
              <span>{line.lineTotal} ETH</span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-line pt-3">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{order.subtotal} ETH</dd>
          </div>
          <div className="flex justify-between">
            <dt>Desconto{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
            <dd>(-) {order.discount} ETH</dd>
          </div>
          <div className="flex justify-between">
            <dt>Taxa de rede</dt>
            <dd>{order.networkFee} ETH</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd className="text-highlight">{order.total} ETH</dd>
          </div>
        </dl>

        <p className="mt-4 text-sand">
          Carteira: {order.wallet.label} ({shortAddress(order.wallet.address)}) · Rede {order.wallet.network} · {order.wallet.provider}
        </p>
        {order.status === 'confirmed' && order.transactionHash && (
          <p className="mt-2 break-all text-sand">
            Transação (simulada): {order.transactionHash}
            <span className="block">Exploração (simulada): https://explorer.kurio.test/tx/{order.transactionHash}</span>
          </p>
        )}

        <div className="mt-5 flex gap-4">
          {order.status === 'declined' && (
            <Link to="/cart" className="text-highlight underline">
              Voltar ao carrinho
            </Link>
          )}
          <Link to="/" className="text-highlight underline">
            Continuar explorando
          </Link>
        </div>
      </section>
    </div>
  )
}