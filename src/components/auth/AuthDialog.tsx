import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { getErrorField, getErrorMessage } from '@/api/errors'
import { useAuth } from '@/hooks/useAuth'
import { closeAuthDialog, openAuthDialog, setAuthMode, useAuthDialog } from '@/lib/authDialog'
import type { AuthMode } from '@/lib/authDialog'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface FieldProps {
  id: string
  label: string
  type?: string
  autoComplete?: string
  error?: string
}

function Field({ id, label, type = 'text', autoComplete, error }: FieldProps) {
  return (
    <div className="mt-3">
      <label htmlFor={id} className="mb-1 block text-sm">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-erro` : undefined}
        className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm"
      />
      {error && (
        <p id={`${id}-erro`} role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function AuthDialog() {
  const { open, mode, notice } = useAuthDialog()
  const ref = useRef<HTMLDialogElement>(null)
  const { loginMutation, registerMutation } = useAuth()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const pending = loginMutation.isPending || registerMutation.isPending

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const onExpired = () => openAuthDialog('login', 'Sua sessão expirou. Entre novamente para continuar.')
    window.addEventListener('kurio:session-expired', onExpired)
    return () => window.removeEventListener('kurio:session-expired', onExpired)
  }, [])

  function reset() {
    setErrors({})
    setFormError(null)
  }

  function switchMode(next: AuthMode) {
    reset()
    setAuthMode(next)
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const confirm = String(form.get('confirm') ?? '')

    const next: Record<string, string> = {}
    if (mode === 'register' && name.length < 2) next.name = 'Informe seu nome de usuário.'
    if (!EMAIL.test(email)) next.email = 'Informe um e-mail válido.'
    if (mode === 'register' && password.length < 8) next.password = 'A senha precisa ter ao menos 8 caracteres.'
    if (mode === 'login' && !password) next.password = 'Informe a senha.'
    if (mode === 'register' && confirm !== password) next.confirm = 'As senhas não coincidem.'
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length > 0) return

    try {
      if (mode === 'login') await loginMutation.mutateAsync({ email, password })
      else await registerMutation.mutateAsync({ name, email, password })
      closeAuthDialog()
    } catch (error) {
      const field = getErrorField(error)
      if (field) setErrors({ [field]: getErrorMessage(error) })
      else setFormError(getErrorMessage(error))
    }
  }

  const tab = (value: AuthMode) =>
    `cursor-pointer px-2 text-lg ${mode === value ? 'font-bold text-highlight' : ''}`

  return (
    <dialog
      ref={ref}
      aria-labelledby="auth-title"
      onClose={() => {
        reset()
        closeAuthDialog()
      }}
      className="relative m-auto w-full max-w-90 rounded-sm bg-surface p-8 text-foreground backdrop:bg-black/60"
    >
      <h2 id="auth-title" className="flex justify-center gap-1">
        <button type="button" aria-pressed={mode === 'login'} onClick={() => switchMode('login')} className={tab('login')}>
          Entrar
        </button>
        <span aria-hidden="true">|</span>
        <button type="button" aria-pressed={mode === 'register'} onClick={() => switchMode('register')} className={tab('register')}>
          Criar conta
        </button>
      </h2>
      <p className="mt-3 text-center text-sm text-sand">
        {mode === 'login'
          ? 'Entre para gerenciar sua carteira, coleção e perfil.'
          : 'Crie seu perfil de colecionador.'}
      </p>
      {notice && (
        <p role="status" className="mt-3 text-center text-sm text-highlight">
          {notice}
        </p>
      )}

      <form onSubmit={onSubmit} noValidate key={mode}>
        {mode === 'register' && <Field id="name" label="Nome de usuário" autoComplete="username" error={errors.name} />}
        <Field id="email" label="E-mail" type="email" autoComplete="email" error={errors.email} />
        <Field
          id="password"
          label="Senha"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          error={errors.password}
        />
        {mode === 'register' && (
          <Field id="confirm" label="Confirmar senha" type="password" autoComplete="new-password" error={errors.confirm} />
        )}
        {formError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {formError}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-5 h-10 w-full cursor-pointer rounded-sm bg-primary font-bold text-background disabled:opacity-60"
        >
          {pending ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
        </button>
      </form>

      <button
        type="button"
        aria-label="Fechar"
        onClick={closeAuthDialog}
        className="absolute top-3 right-3 cursor-pointer text-highlight"
      >
        <X className="size-5" />
      </button>
    </dialog>
  )
}