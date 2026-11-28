import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

interface Props {
  page: number
  totalPages: number
}

export function Pagination({ page, totalPages }: Props) {
  if (totalPages <= 1) return null
  const base = 'grid size-8 place-items-center border border-line text-sm'
  return (
    <nav aria-label="Paginação" className="mt-10 flex justify-end gap-2">
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
        <Link
          key={n}
          to="/"
          search={(prev) => ({ ...prev, page: n === 1 ? undefined : n })}
          aria-current={n === page ? 'page' : undefined}
          aria-label={`Página ${n}`}
          className={n === page ? `${base} bg-primary font-bold text-background` : base}
        >
          {n}
        </Link>
      ))}
      {page < totalPages && (
        <Link to="/" search={(prev) => ({ ...prev, page: page + 1 })} aria-label="Próxima página" className={base}>
          <ChevronRight className="size-4" />
        </Link>
      )}
    </nav>
  )
}