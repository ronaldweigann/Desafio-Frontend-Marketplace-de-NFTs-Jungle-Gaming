import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Minus, Plus } from 'lucide-react'
import { useCartActions } from '@/api/cart'
import { getErrorMessage, getErrorStatus } from '@/api/errors'
import { nftQuery } from '@/api/nfts'
import { Skeleton } from '@/components/ui/skeleton'
import { formatEth, parseEth } from '@/lib/eth'

export const Route = createFileRoute('/nfts/$id')({
  component: NftDetailPage,
})

function NftDetailPage() {
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const { data: nft, isPending, isError, error, refetch } = useQuery(nftQuery(id))
  const { add } = useCartActions()
  const [quantity, setQuantity] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [pickedEdition, setPickedEdition] = useState<string | null>(null)

  if (isPending) {
    return (
      <div className="mx-auto grid max-w-300 gap-8 px-4 pt-10 lg:grid-cols-[96px_450px_1fr] lg:px-0">
        <Skeleton className="hidden h-96 lg:block" />
        <Skeleton className="aspect-square w-full" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    )
  }

  if (isError) {
    const notFound = getErrorStatus(error) === 404
    return (
      <div role="alert" className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6">
        <p className="font-bold">{notFound ? 'NFT não encontrado.' : 'Não foi possível carregar este NFT.'}</p>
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

  // Edição escolhida: a que o usuário clicou, ou a primeira com estoque.
  const edition =
    nft.editions.find((e) => e.id === pickedEdition) ?? nft.editions.find((e) => e.stock > 0) ?? nft.editions[0]

  if (!edition) {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6">
        <p className="font-bold">Este NFT não tem edições disponíveis.</p>
      </div>
    )
  }

  const soldOut = edition.stock === 0
  const nftId = nft.id
  const editionId = edition.id

  async function buy() {
    try {
      await add.mutateAsync({ nftId, editionId, quantity })
      await navigate({ to: '/cart' })
    } catch {
      // a mensagem aparece pelo estado da mutation
    }
  }

  return (
    <div className="mx-auto max-w-300 px-4 pt-10 lg:px-0">
      <nav aria-label="Você está em" className="mb-4 text-sm font-bold">
        <Link to="/">Início</Link> / {nft.name} #{nft.tokenId}
      </nav>

      <div className="grid gap-8 lg:grid-cols-[96px_450px_1fr]">
        <ul className="flex gap-2 lg:flex-col">
          {nft.gallery.map((base, index) => (
            <li key={base}>
              <button
                type="button"
                aria-label={`Ver imagem ${index + 1}`}
                aria-pressed={index === activeImage}
                onClick={() => setActiveImage(index)}
                className={`cursor-pointer rounded-sm border-2 ${index === activeImage ? 'border-primary' : 'border-transparent'}`}
              >
                <img src={`${base}-400.webp`} alt="" width={88} height={88} className="size-22 rounded-sm object-cover" />
              </button>
            </li>
          ))}
        </ul>

        <div className="rounded-sm bg-surface p-2">
          <img
            src={`${nft.gallery[activeImage]}-800.webp`}
            alt={`${nft.name} #${nft.tokenId}`}
            width={434}
            height={434}
            fetchPriority="high"
            className="aspect-square w-full rounded-xl object-cover"
          />
        </div>

        <div>
          <h1 className="text-2xl font-bold">
            {nft.name} #{nft.tokenId}
          </h1>
          <p className="mt-2 text-xl font-bold text-highlight">{formatEth(parseEth(nft.price))} ETH</p>
          <h2 className="mt-4 text-sm font-bold">Sobre este NFT:</h2>
          <p className="mt-1 text-sm leading-6 text-sand">{nft.description}</p>

          <fieldset className="mt-4">
            <legend className="text-sm font-bold">Edição:</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {nft.editions.map((option) => (
                <label key={option.id}>
                  <input
                    type="radio"
                    name="edition"
                    value={option.id}
                    checked={option.id === edition.id}
                    disabled={option.stock === 0}
                    onChange={() => {
                      setPickedEdition(option.id)
                      setQuantity(1)
                    }}
                    className="peer sr-only"
                  />
                  <span className="block cursor-pointer rounded-full border border-primary px-3 py-1 text-xs peer-checked:bg-primary peer-checked:font-bold peer-checked:text-background peer-disabled:cursor-not-allowed peer-disabled:line-through peer-disabled:opacity-50 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-highlight">
                    {option.label}
                    {option.stock === 0 ? ' (esgotada)' : ''}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <p className="mt-3 text-sm">
            Disponibilidade: <strong>{soldOut ? 'esgotada' : `${edition.stock} unidade(s)`}</strong>
          </p>

          <div className="mt-4 flex items-center gap-4">
            <div className="flex items-center gap-3" role="group" aria-label="Quantidade">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                disabled={soldOut || quantity <= 1}
                onClick={() => setQuantity((q) => q - 1)}
                className="grid size-8 cursor-pointer place-items-center rounded-full bg-primary text-background disabled:opacity-50"
              >
                <Minus className="size-4" />
              </button>
              <output aria-live="polite" className="w-6 text-center">
                {quantity}
              </output>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                disabled={soldOut || quantity >= edition.stock}
                onClick={() => setQuantity((q) => q + 1)}
                className="grid size-8 cursor-pointer place-items-center rounded-full bg-primary text-background disabled:opacity-50"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <button
              type="button"
              disabled={soldOut || add.isPending}
              onClick={() => void buy()}
              className="h-9 cursor-pointer rounded-sm bg-primary px-6 text-sm font-bold text-background uppercase disabled:opacity-50"
            >
              {soldOut ? 'Esgotada' : add.isPending ? 'Adicionando…' : 'Comprar'}
            </button>
          </div>
          {add.isError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {getErrorMessage(add.error)}
            </p>
          )}

          <dl className="mt-6 space-y-2 text-sm text-sand">
            <div>
              <dt className="inline">ID do token: </dt>
              <dd className="inline">#{nft.tokenId}</dd>
            </div>
            <div>
              <dt className="inline">Coleção: </dt>
              <dd className="inline">{nft.collection}</dd>
            </div>
            <div>
              <dt className="inline">Rede: </dt>
              <dd className="inline">{nft.network}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  )
}