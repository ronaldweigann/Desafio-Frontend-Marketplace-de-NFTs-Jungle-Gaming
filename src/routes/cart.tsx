import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, Trash2 } from "lucide-react";
import { cartQuery, useCartActions } from "@/api/cart";
import { getErrorMessage } from "@/api/errors";
import { Skeleton } from "@/components/ui/skeleton";
import { formatEth, parseEth } from "@/lib/eth";

export const Route = createFileRoute("/cart")({
  component: CartPage,
});

function CartPage() {
  const { data: cart, isPending, isError, refetch } = useQuery(cartQuery);
  const actions = useCartActions();
  const [coupon, setCoupon] = useState("");

  if (isPending) {
    return (
      <div className="mx-auto grid max-w-300 gap-8 px-4 pt-10 lg:grid-cols-[1fr_330px] lg:px-0">
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="mx-auto mt-10 max-w-300 rounded-sm bg-surface p-6"
      >
        <p className="font-bold">Não foi possível carregar o carrinho.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 cursor-pointer text-highlight underline"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const mutationError = [
    actions.setQuantity,
    actions.remove,
    actions.removeCoupon,
  ].find((m) => m.isError);

  return (
    <div className="mx-auto max-w-300 px-4 pt-10 lg:px-0">
      <nav aria-label="Você está em" className="mb-4 text-sm font-bold">
        <Link to="/">Início</Link> / Carrinho
      </nav>

      {cart.lines.length === 0 ? (
        <div role="status" className="rounded-sm bg-surface p-6">
          <p className="font-bold">Seu carrinho está vazio.</p>
          <Link to="/" className="mt-3 inline-block text-highlight underline">
            Explorar o catálogo
          </Link>
        </div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_330px]">
          <section aria-label="Itens do carrinho">
            <ul className="space-y-3">
              {cart.lines.map((line) => (
                <li
                  key={line.lineId}
                  className="grid grid-cols-[48px_1fr_auto] items-center gap-4 rounded-sm bg-surface p-2 text-sm"
                >
                  <img
                    src={`${line.nft.imageBase}-400.webp`}
                    alt=""
                    width={48}
                    height={48}
                    className="size-12 rounded-sm object-cover"
                  />
                  <div>
                    <Link
                      to="/nfts/$id"
                      params={{ id: line.nftId }}
                      className="font-bold"
                    >
                      {line.nft.name} #{line.nft.tokenId}
                    </Link>
                    <p className="text-sand">
                      Edição: {line.editionLabel} ·{" "}
                      {formatEth(parseEth(line.unitPrice))} ETH cada
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div
                      role="group"
                      aria-label={`Quantidade de ${line.nft.name}`}
                      className="flex items-center gap-2"
                    >
                      <button
                        type="button"
                        aria-label="Diminuir quantidade"
                        disabled={
                          line.quantity <= 1 || actions.setQuantity.isPending
                        }
                        onClick={() =>
                          actions.setQuantity.mutate({
                            lineId: line.lineId,
                            quantity: line.quantity - 1,
                          })
                        }
                        className="grid size-6 cursor-pointer place-items-center rounded-full bg-primary text-background disabled:opacity-50"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <output aria-live="polite" className="w-5 text-center">
                        {line.quantity}
                      </output>
                      <button
                        type="button"
                        aria-label="Aumentar quantidade"
                        disabled={
                          line.quantity >= line.maxQuantity ||
                          actions.setQuantity.isPending
                        }
                        onClick={() =>
                          actions.setQuantity.mutate({
                            lineId: line.lineId,
                            quantity: line.quantity + 1,
                          })
                        }
                        className="grid size-6 cursor-pointer place-items-center rounded-full bg-primary text-background disabled:opacity-50"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                    <strong className="w-24 text-right text-highlight">
                      {line.lineTotal} ETH
                    </strong>
                    <button
                      type="button"
                      aria-label={`Remover ${line.nft.name} do carrinho`}
                      onClick={() => actions.remove.mutate(line.lineId)}
                      className="cursor-pointer text-sand"
                    >
                      <Trash2 className="size-5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {mutationError && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {getErrorMessage(mutationError.error)}
              </p>
            )}
          </section>

          <aside
            aria-label="Resumo da carteira"
            className="rounded-sm bg-surface p-5 text-sm"
          >
            <h2 className="border-b border-line pb-2 text-base font-bold">
              Resumo da carteira
            </h2>

            {cart.couponCode ? (
              <p className="mt-4 flex items-center justify-between">
                <span>
                  Cupom <strong>{cart.couponCode}</strong> aplicado
                </span>
                <button
                  type="button"
                  onClick={() => actions.removeCoupon.mutate()}
                  className="cursor-pointer text-highlight underline"
                >
                  Remover
                </button>
              </p>
            ) : (
              <form
                className="mt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (coupon.trim())
                    actions.applyCoupon.mutate(coupon, {
                      onSuccess: () => setCoupon(""),
                    });
                }}
              >
                <label htmlFor="coupon" className="mb-1 block font-bold">
                  Código promocional
                </label>
                <div className="flex">
                  <input
                    id="coupon"
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value)}
                    placeholder="Digite o código promocional..."
                    aria-invalid={
                      actions.applyCoupon.isError ? true : undefined
                    }
                    aria-describedby={
                      actions.applyCoupon.isError ? "coupon-erro" : undefined
                    }
                    className="min-w-0 flex-1 rounded-l-sm border border-input bg-background px-2 py-2"
                  />
                  <button
                    type="submit"
                    disabled={actions.applyCoupon.isPending}
                    className="cursor-pointer rounded-r-sm bg-primary px-4 font-bold text-background"
                  >
                    Aplicar
                  </button>
                </div>
                {actions.applyCoupon.isError && (
                  <p
                    id="coupon-erro"
                    role="alert"
                    className="mt-1 text-destructive"
                  >
                    {getErrorMessage(actions.applyCoupon.error)}
                  </p>
                )}
              </form>
            )}

            <dl className="mt-4 space-y-2">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{cart.subtotal} ETH</dd>
              </div>
              <div className="flex justify-between">
                <dt>Desconto do lançamento</dt>
                <dd>(-) {cart.discount} ETH</dd>
              </div>
              <div className="flex justify-between">
                <dt>
                  Taxa de rede{" "}
                  <span className="block text-xs text-highlight">
                    Taxa estimada
                  </span>
                </dt>
                <dd>{cart.networkFee} ETH</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd className="text-highlight">{cart.total} ETH</dd>
              </div>
            </dl>

            <Link
              to="/checkout"
              className="mt-4 block rounded-sm bg-primary py-2 text-center font-bold text-background"
            >
              Finalizar compra
            </Link>
            <Link
              to="/"
              className="mt-3 block text-center text-highlight underline"
            >
              Continuar explorando
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
