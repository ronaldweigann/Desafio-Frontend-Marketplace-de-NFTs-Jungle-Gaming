import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AuthDialog } from '@/components/auth/AuthDialog'
import { Header } from '@/components/layout/Header'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <AuthDialog />
    </>
  )
}