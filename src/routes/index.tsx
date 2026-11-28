import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { nftsQuery } from '@/api/nfts'
import { Hero } from '@/components/home/Hero'
import { Filters } from '@/components/home/Filters'
import { Pagination } from '@/components/home/Pagination'
import { NftCard } from '@/components/nft/NftCard'
import { NftGridSkeleton } from '@/components/nft/NftGridSkeleton'
import { validateHomeSearch } from '@/lib/homeSearch'
import type { HomeSearch } from '@/lib/homeSearch'
import { isSortKey } from '@/types/api'
import type { NftListParams, SortKey } from '@/types/api'

export const Route = createFileRoute('/')({
  validateSearch: validateHomeSearch,
  component: HomePage,
})

const SORT_LABELS: Record<SortKey, string> = {
  recent: 'Listados recentemente',
  'price-asc': 'Menor preço',
  'price-desc': 'Maior preço',
  name: 'Nome (A–Z)',
}

function HomePage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const params: NftListParams = {
    search: search.q,
    collection: search.collection,
    network: search.network,
    minPrice: search.min,
    maxPrice: search.max,
    sort: search.sort ?? 'recent',
    page: search.page ?? 1,
  }
  const { data, isPending, isError, refetch, isFetching } = useQuery(nftsQuery(params))

  function update(patch: Partial<HomeSearch>) {
    void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }) })
  }

  return (
    <>
      <Hero />
      <div
        id="catalogo"
        className="mx-auto mt-16 grid max-w-300 grid-cols-1 items-start gap-8 px-4 lg:mt-29 lg:grid-cols-[310px_1fr] lg:gap-12 lg:px-0"
      >
        <Filters search={search} facets={data?.facets} />

        <section aria-label="Catálogo de NFTs" aria-busy={isFetching}>
          <div className="mb-6 flex justify-end text-sm">
            <label className="flex items-center gap-2">
              Ordenar por:
              <select
                value={params.sort}
                onChange={(e) => {
                  const value = e.target.value
                  if (isSortKey(value)) update({ sort: value === 'recent' ? undefined : value })
                }}
                className="cursor-pointer bg-transparent"
              >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <option key={value} value={value} className="bg-surface">
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isError ? (
            <div role="alert" className="rounded-sm bg-surface p-6">
              <p className="font-bold">Não foi possível carregar os NFTs.</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-3 cursor-pointer rounded-sm bg-primary px-4 py-2 font-bold text-background"
              >
                Tentar novamente
              </button>
            </div>
          ) : isPending ? (
            <div className="grid grid-cols-2 gap-x-8 gap-y-12 lg:grid-cols-3">
              <NftGridSkeleton />
            </div>
          ) : data.items.length === 0 ? (
            <div role="status" className="rounded-sm bg-surface p-6">
              <p className="font-bold">Nenhum NFT encontrado.</p>
              <Link to="/" search={{}} className="mt-3 inline-block text-highlight underline">
                Limpar filtros
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-8 gap-y-12 lg:grid-cols-3">
                {data.items.map((nft) => (
                  <NftCard key={nft.id} nft={nft} />
                ))}
              </div>
              <Pagination page={data.page} totalPages={data.totalPages} />
            </>
          )}
        </section>
      </div>
    </>
  )
}