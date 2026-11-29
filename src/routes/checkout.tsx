import { useEffect, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { sessionQuery } from '@/api/auth'
import { connectWallet, createOrder, orderQuery, pendingOrderQuery, quoteQuery, walletsQuery } from '@/api/checkout'
import { getErrorMessage } from '@/api/errors'
import { Skeleton } from '@/components/ui/skeleton'
import { openAuthDialog } from '@/lib/authDialog'
import { clearCheckoutKey, getCheckoutKey } from '@/lib/checkoutKey'
import { WALLET_PROVIDERS } from '@/types/api'
import type { Quote, WalletProvider } from '@/types/api'

export const Route = createFileRoute('/checkout')({
  component: CheckoutPage,
})

type Connection = 'idle' | 'connecting' | 'connected'

function shortAddress(address: string): string {
  return address.startsWith('0x') && address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address
}

function problemOf(error: unknown): { status?: number; code?: string; quote?: Quote; orderId?: string } {
  if (!isAxiosError(error)) return {}
  const data: unknown = error.response?.data
  const result: { status?: number; code?: string; quote?: Quote; orderId?: string } = { status: error.response?.status }
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>
    if (typeof record.code === 'string') result.code = record.code
    if (typeof record.orderId === 'string') result.orderId = record.orderId
    if (typeof record.quote === 'object' && record.quote !== null) result.quote = record.quote as Quote
  }
  return result
}

function CheckoutPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { data: user, isPending: sessionPending } = useQuery(sessionQuery)
  const enabled = Boolean(user)
  const quoteResult = useQuery({ ...quoteQuery, enabled })
  const wallets = useQuery({ ...walletsQuery, enabled })
  const pending = useQuery({ ...pendingOrderQuery, enabled })

  const [pickedWallet, setPickedWallet] = useState<string | null>(null)
  const [provider, setProvider] = useState<WalletProvider>('MetaMask')
  const [connection, setConnection] = useState<Connection>('idle')
  const [changeNotice, setChangeNotice] = useState<string | null>(null)

  const walletId = pickedWallet ?? wallets.data?.find((w) => w.primary)?.id ?? wallets.data?.[0]?.id ?? null

  const connect = useMutation({
    mutationFn: (id: string) => connectWallet(id),
    onMutate: () => setConnection('connecting'),
    onSuccess: () => setConnection('connected'),
    onError: () => setConnection('idle'),
  })

  const order = useMutation({
    mutationFn: (input: { walletId: string; provider: WalletProvider; quoteTotal: string }) =>
      createOrder(input, getCheckoutKey()),
    onSuccess: async (created) => {
      clearCheckoutKey()
      queryClient.setQueryData(orderQuery(created.id).queryKey, created)
      await navigate({ to: '/orders/$id', params: { id: created.id } })
    },
    onError: (error) => {
      const problem = problemOf(error)
      // Erro de negócio (4xx): a próxima tentativa é uma compra nova, com chave nova.
      // Falha de rede ou 500: mantém a chave, e repetir não duplica o pedido.
      if (problem.status !== undefined && problem.status >= 400 && problem.status < 500) clearCheckoutKey()
      if (problem.code === 'QUOTE_CHANGED' && problem.quote) {
        queryClient.setQueryData(quoteQuery.queryKey, problem.quote)
        setChangeNotice(getErrorMessage(error))
      }
      if (problem.code === 'ORDER_PENDING' && problem.orderId) {
        void navigate({ to: '/orders/$id', params: { id: problem.orderId } })
      }
    },
  })

  // Recuperação após refresh: se já existe um pedido pendente, vai direto para ele.
  useEffect(() => {
    if (pending.data) void navigate({ to: '/orders/$id', params: { id: pending.data.id }, replace: true })
  }, [pending.data, navigate])

  if (sessionPending) {
    return (
      <div className="mx-auto max-w-300 space-y-3 px-4 pt-10 lg:px-0">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (!user) {
    return (
      <div role="status" className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6">
        <p className="font-bold">Entre para finalizar a compra.</p>
        <button
          type="button"
          onClick={() => openAuthDialog('login', 'Entre para finalizar a compra.')}
          className="mt-3 cursor-pointer text-highlight underline"
        >
          Entrar
        </button>
      </div>
    )
  }

  if (quoteResult.isPending || wallets.isPending) {
    return (
      <div className="mx-auto grid max-w-300 gap-8 px-4 pt-10 lg:grid-cols-[1fr_330px] lg:px-0">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (quoteResult.isError || wallets.isError) {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6">
        <p className="font-bold">Não foi possível carregar o pagamento.</p>
        <button
          type="button"
          onClick={() => {
            void quoteResult.refetch()
            void wallets.refetch()
          }}
          className="mt-3 cursor-pointer text-highlight underline"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  const { cart, issues } = quoteResult.data

  if (cart.lines.length === 0) {
    return (
      <div role="status" className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6">
        <p className="font-bold">Seu carrinho está vazio.</p>
        <Link to="/" className="mt-3 inline-block text-highlight underline">
          Explorar o catálogo
        </Link>
      </div>
    )
  }

  function confirm() {
    if (!walletId) return
    setChangeNotice(null)
    order.mutate({ walletId, provider, quoteTotal: cart.total })
  }

  const canConfirm = connection === 'connected' && walletId !== null && issues.length === 0 && !order.isPending
  const buttonLabel = order.isPending
    ? 'Processando…'
    : changeNotice
      ? 'Confirmar com os novos valores'
      : order.isError
        ? 'Tentar novamente'
        : 'Confirmar compra'

  return (
    <div className="mx-auto max-w-300 px-4 pt-10 lg:px-0">
      <nav aria-label="Você está em" className="mb-4 text-sm font-bold">
        <Link to="/">Início</Link> / <Link to="/cart">Carrinho</Link> / Pagamento
      </nav>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_330px]">
        <section aria-label="Carteira e rede" className="space-y-6 text-sm">
          <fieldset>
            <legend className="mb-2 text-base font-bold">Carteira</legend>
            {wallets.data.length === 0 ? (
              <p role="status" className="rounded-sm bg-surface p-4">
                Você ainda não tem carteiras cadastradas. O cadastro de carteiras chega na tela Carteiras.
              </p>
            ) : (
              <ul className="space-y-2">
                {wallets.data.map((wallet) => (
                  <li key={wallet.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-sm bg-surface p-3">
                      <input
                        type="radio"
                        name="wallet"
                        value={wallet.id}
                        checked={wallet.id === walletId}
                        onChange={() => {
                          setPickedWallet(wallet.id)
                          setConnection('idle')
                        }}
                      />
                      <span>
                        <strong>{wallet.label}</strong> · {shortAddress(wallet.address)}
                        <span className="block text-sand">Rede {wallet.network}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-base font-bold">Conectar com</legend>
            <ul className="space-y-2">
              {WALLET_PROVIDERS.map((name) => (
                <li key={name}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-sm bg-surface p-3">
                    <input
                      type="radio"
                      name="provider"
                      value={name}
                      checked={name === provider}
                      onChange={() => {
                        setProvider(name)
                        setConnection('idle')
                      }}
                    />
                    {name}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <div>
            {connection === 'connected' ? (
              <p role="status" className="flex items-center gap-3">
                <span>Carteira conectada via {provider}.</span>
                <button type="button" onClick={() => setConnection('idle')} className="cursor-pointer text-highlight underline">
                  Desconectar
                </button>
              </p>
            ) : (
              <button
                type="button"
                disabled={!walletId || connection === 'connecting'}
                onClick={() => walletId && connect.mutate(walletId)}
                className="h-9 cursor-pointer rounded-sm bg-primary px-5 font-bold text-background disabled:opacity-50"
              >
                {connection === 'connecting' ? 'Conectando…' : 'Conectar carteira'}
              </button>
            )}
            {connect.isError && (
              <p role="alert" className="mt-2 text-destructive">
                {getErrorMessage(connect.error)}
              </p>
            )}
          </div>
        </section>

        <aside aria-label="Resumo do pedido" className="rounded-sm bg-surface p-5 text-sm">
          <h2 className="border-b border-line pb-2 text-base font-bold">Resumo do pedido</h2>
          <ul className="mt-3 space-y-2">
            {cart.lines.map((line) => (
              <li key={line.lineId} className="flex justify-between gap-2">
                <span>
                  {line.quantity}× {line.nft.name} #{line.nft.tokenId}
                  <span className="block text-xs text-sand">Edição {line.editionLabel}</span>
                </span>
                <span>{line.lineTotal} ETH</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-line pt-3">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{cart.subtotal} ETH</dd>
            </div>
            <div className="flex justify-between">
              <dt>Desconto{cart.couponCode ? ` (${cart.couponCode})` : ''}</dt>
              <dd>(-) {cart.discount} ETH</dd>
            </div>
            <div className="flex justify-between">
              <dt>Taxa de rede</dt>
              <dd>{cart.networkFee} ETH</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="text-highlight">{cart.total} ETH</dd>
            </div>
          </dl>

          {issues.length > 0 && (
            <ul role="alert" className="mt-3 space-y-1 text-destructive">
              {issues.map((issue, index) => (
                <li key={`${issue.lineId}-${index}`}>{issue.message}</li>
              ))}
              <li>
                <Link to="/cart" className="underline">
                  Ajustar carrinho
                </Link>
              </li>
            </ul>
          )}
          {changeNotice && (
            <p role="alert" className="mt-3 text-highlight">
              {changeNotice} Os valores acima já estão atualizados.
            </p>
          )}
          {order.isError && !changeNotice && (
            <p role="alert" className="mt-3 text-destructive">
              {getErrorMessage(order.error)} Se a conexão caiu, tentar de novo não cria outra compra.
            </p>
          )}

          <button
            type="button"
            disabled={!canConfirm}
            onClick={confirm}
            className="mt-4 h-10 w-full cursor-pointer rounded-sm bg-primary font-bold text-background disabled:cursor-not-allowed disabled:opacity-50"
          >
            {buttonLabel}
          </button>
          {connection !== 'connected' && (
            <p className="mt-2 text-xs text-sand">Conecte uma carteira para confirmar a compra.</p>
          )}
        </aside>
      </div>
    </div>
  )
}