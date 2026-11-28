import { Link, useNavigate } from '@tanstack/react-router'
import { decimal } from '@/lib/homeSearch'
import type { HomeSearch } from '@/lib/homeSearch'
import { COLLECTIONS, NETWORKS } from '@/types/api'
import type { NftListResponse } from '@/types/api'

interface Props {
  search: HomeSearch
  facets?: NftListResponse['facets']
}

export function Filters({ search, facets }: Props) {
  const navigate = useNavigate({ from: '/' })

  function applyPrice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const min = decimal(String(form.get('min') ?? '').replace(',', '.'))
    const max = decimal(String(form.get('max') ?? '').replace(',', '.'))
    void navigate({ search: (prev) => ({ ...prev, min, max, page: undefined }) })
  }

  return (
    <aside aria-label="Filtros" className="rounded-sm bg-surface p-5">
      <h2 className="text-lg font-bold">Coleções</h2>
      <ul className="mt-3 space-y-1">
        {COLLECTIONS.map((name) => {
          const active = search.collection === name
          return (
            <li key={name}>
              <Link
                to="/"
                search={(prev) => ({ ...prev, collection: active ? undefined : name, page: undefined })}
                aria-current={active ? 'true' : undefined}
                className={`flex justify-between px-2 py-1 text-sm ${active ? 'text-highlight' : 'text-sand'}`}
              >
                <span>{name}</span>
                <span className="font-bold text-foreground">({facets?.collections[name] ?? 0})</span>
              </Link>
            </li>
          )
        })}
      </ul>

      <h2 className="mt-6 text-lg font-bold">Faixa de preço</h2>
      <form onSubmit={applyPrice} className="mt-3 space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <label className="sr-only" htmlFor="min">Preço mínimo em ETH</label>
          <input id="min" name="min" inputMode="decimal" placeholder="0,02" defaultValue={search.min ?? ''}
            className="w-full rounded-sm border border-input bg-background px-2 py-1" />
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="max">Preço máximo em ETH</label>
          <input id="max" name="max" inputMode="decimal" placeholder="12,30" defaultValue={search.max ?? ''}
            className="w-full rounded-sm border border-input bg-background px-2 py-1" />
        </div>
        <button type="submit" className="cursor-pointer rounded-sm bg-primary px-3 py-1 text-sm font-bold text-background">
          Aplicar
        </button>
      </form>

      <h2 className="mt-6 text-lg font-bold">Rede</h2>
      <ul className="mt-3 space-y-1">
        {NETWORKS.map((name) => {
          const active = search.network === name
          return (
            <li key={name}>
              <Link
                to="/"
                search={(prev) => ({ ...prev, network: active ? undefined : name, page: undefined })}
                aria-current={active ? 'true' : undefined}
                className={`flex justify-between px-2 py-1 text-sm ${active ? 'text-highlight' : 'text-sand'}`}
              >
                <span>{name}</span>
                <span>({facets?.networks[name] ?? 0})</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}