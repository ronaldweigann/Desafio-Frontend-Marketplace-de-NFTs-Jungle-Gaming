import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { LogIn, LogOut, Search, ShoppingCart } from 'lucide-react'
import { cartQuery } from '@/api/cart'
import { useAuth } from '@/hooks/useAuth'
import { openAuthDialog } from '@/lib/authDialog'

export function Header() {
  const { user, logoutMutation } = useAuth()
  const { data: cart } = useQuery(cartQuery)
  const count = cart?.itemCount ?? 0

  return (
    <header className="hidden border-b border-line lg:block">
      <div className="mx-auto flex h-18.5 max-w-300 items-center justify-between pt-7.5 pb-2.5">
        <Link to="/" className="text-sm font-bold tracking-widest">
          KURIO
        </Link>

        <nav aria-label="Principal" className="absolute left-1/2 -ml-55.5 flex gap-10">
          <Link
            to="/"
            className="relative flex h-8.75 items-center pb-3 text-base"
            activeProps={{
              className:
                'text-highlight after:absolute after:inset-x-0 after:-bottom-2.5 after:h-0.75 after:bg-highlight',
            }}
          >
            Início
          </Link>
          <span className="flex h-8.75 items-center pb-3 text-base">Mercado</span>
          <span className="flex h-8.75 items-center pb-3 text-base">Criadores</span>
          <span className="flex h-8.75 items-center pb-3 text-base">Aprenda</span>
        </nav>

        <div className="flex items-center">
          <div className="flex items-center gap-6">
            <button type="button" aria-label="Buscar" className="cursor-pointer">
              <Search className="size-6" />
            </button>
            <Link to="/cart" aria-label={`Carrinho, ${count} itens`} className="relative">
              <ShoppingCart className="size-6" />
              <span className="absolute -top-1.5 -right-2 flex size-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-background">
                {count}
              </span>
            </Link>
          </div>
          {user ? (
            <div className="ml-9 flex items-center gap-3">
              <span className="text-sm">Olá, {user.name.split(' ')[0]}</span>
              <button
                type="button"
                onClick={() => logoutMutation.mutate()}
                className="flex h-8.75 cursor-pointer items-center gap-1.5 rounded-md border border-primary px-2.25 text-base font-bold text-highlight"
              >
                <LogOut className="size-4.5" />
                Sair
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthDialog('login')}
              className="ml-9 flex h-8.75 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-2.25 text-base font-bold text-background"
            >
              <LogIn className="size-4.5" />
              Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  )
}