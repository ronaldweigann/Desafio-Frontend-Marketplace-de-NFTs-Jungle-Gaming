# ARCHITECTURE.md

Este documento descreve a solução **como ela está implementada hoje**. Os itens que o enunciado pede e que não foram feitos aparecem marcados como **não implementado**; nada aqui é uma intenção futura apresentada como fato.

## Visão geral

SPA em React com TypeScript, construída com Vite. A camada de rede é simulada pelo MSW no navegador, sem backend real.

```
UI (routes, components)
   │  hooks de query/mutation (TanStack Query)
   ▼
src/api  ── Axios ──►  /api/*  ──►  MSW (src/mocks/handlers)  ──►  banco simulado (src/mocks/db)
   ▲                                                                    │
   └──── cache (QueryClient) ◄── src/realtime ◄── socket.io-client ◄── MSW ws (src/mocks/realtime)
```

Responsabilidades:

| Pasta | Responsabilidade |
|---|---|
| `src/routes` | Páginas e proteção por rota (TanStack Router, rotas por arquivo, parâmetros de busca validados) |
| `src/api` | Cliente Axios, queries e mutations; **nenhuma resposta fictícia** |
| `src/mocks` | Toda a simulação: banco, fixtures, handlers REST, cenários e servidor Socket.IO simulado |
| `src/realtime` | Cliente Socket.IO e aplicação dos eventos ao cache |
| `src/lib` | Utilidades puras (ETH em `bigint`, validação da URL, sessão, avisos) |
| `src/types` | Contratos tipados entre transporte, estado e interface |

Componentes, hooks e o cliente Axios não contêm dados fictícios nem caminhos alternativos de negócio: os dados vivem apenas em `src/mocks`.

## Valores em ETH

- A API trafega valores em ETH como **strings decimais** (`"1.19"`).
- `src/lib/eth.ts` converte para `bigint` em unidades de 10⁻¹⁸ (`parseEth`), valida o formato (`^\d+(\.\d{1,18})?$`) e formata de volta (`formatEth`, sem zeros à direita e com no mínimo 2 casas).
- Subtotal, desconto e total são calculados com `bigint` no handler do carrinho. O desconto percentual usa divisão inteira (`subtotal * percentual / 100n`), ou seja, é truncado.
- Nenhum cálculo de dinheiro usa ponto flutuante. Os preços das fixtures geradas são montados a partir de centavos inteiros.

## Contratos REST

Base: `/api`. Em toda chamada o cliente Axios envia `X-Guest-Id` (identificador anônimo do navegador) e, se houver sessão, `Authorization: Bearer <token>`. Erros trazem `{ message: string, field?: string }`.

### Catálogo

| Método e rota | Entrada | Saída |
|---|---|---|
| `GET /nfts` | `search`, `collection`, `network`, `minPrice`, `maxPrice`, `sort` (`recent`, `price-asc`, `price-desc`, `name`), `page` | `200 { items, page, pageSize (9), total, totalPages, facets: { collections, networks } }`. Erro `500` no cenário `error`. |
| `GET /nfts/:id` | — | `200 Nft` ou `404` |

`Nft`: `id`, `tokenId`, `name`, `imageBase`, `price` (string), `oldPrice?`, `collection`, `network`, `rarity`, `stock`, `editions[] { id, label, stock }`, `version`, `createdAt`, `gallery[]`, `description`.

### Conta e sessão

| Método e rota | Entrada | Saída |
|---|---|---|
| `POST /auth/register` | `{ name, email, password }` | `201 { token, user }`; `422` com `field` (nome, e-mail ou senha com menos de 8 caracteres); `409` com `field: "email"` (conflito) |
| `POST /auth/login` | `{ email, password }` | `200 { token, user }` ou `401` |
| `POST /auth/logout` | — | `204` |
| `GET /auth/me` | — | `200 User` ou `401` |

### Carrinho

| Método e rota | Entrada | Saída |
|---|---|---|
| `GET /cart` | — | `200 Cart` |
| `POST /cart/items` | `{ nftId, editionId, quantity }` | `200 Cart`; `404`, `422` (quantidade inválida), `409` (acima do estoque da edição) |
| `PATCH /cart/items/:lineId` | `{ quantity }` | `200 Cart`; `404`, `422`, `409` |
| `DELETE /cart/items/:lineId` | — | `200 Cart` |
| `POST /cart/coupon` | `{ code }` | `200 Cart`; `422` (inválido) ou `410` (expirado) |
| `DELETE /cart/coupon` | — | `200 Cart` |
| `POST /cart/merge` | — (usa `Authorization` e `X-Guest-Id`) | `200 Cart` do usuário |

`Cart`: `lines[]` (`lineId`, `nftId`, `editionId`, `editionLabel`, `quantity`, `unitPrice`, `lineTotal`, `maxQuantity`, `nft`), `couponCode`, `subtotal`, `discount`, `networkFee`, `total`, `itemCount`. Todos os valores monetários são strings decimais calculadas pela API.

Requisições com token inválido ou expirado recebem `401`. Sem token, o carrinho é identificado por `X-Guest-Id`; sem nenhum dos dois, `400`.

### Recursos pedidos pelo enunciado e não implementados

Favoritos, cotação, pedidos (criação idempotente e consulta), perfil e carteiras: **não implementados**. Não existe, portanto, `Idempotency-Key`, e o checkout não é revalidado contra a cotação.

## Eventos (Socket.IO)

| Evento | Direção | Payload |
|---|---|---|
| `session.identify` | cliente → servidor | `{ token }`, enviado a cada conexão para o servidor associar a conexão ao usuário |
| `nft.updated` | servidor → cliente | `{ id, type: "nft.updated", resource: { type: "nft", id }, version, occurredAt, data: { price, stock, editions[] } }` |

`order.updated`: **não implementado** (não há pedidos).

Garantias do cliente (`src/hooks/useRealtime.ts` e `src/realtime/handlers.ts`):

- **Identidade e duplicidade:** cada evento tem `id`; o cliente guarda os últimos 200 ids vistos e ignora repetidos.
- **Eventos antigos:** o evento só é aplicado se `version` for maior que a maior versão conhecida do recurso (mapa de versões, detalhe em cache e carrinho). Um evento com versão menor ou igual é descartado.
- **Efeitos:** o detalhe é atualizado direto no cache; o catálogo e o carrinho são **invalidados** e buscados de novo na API REST. Se o NFT está no carrinho, o usuário recebe um aviso quando o preço muda ou quando o estoque da edição fica abaixo da quantidade.
- **Reconexão:** ao reconectar, o cliente invalida carrinho, detalhes e catálogo para reconciliar com a API REST.
- **Limpeza:** o efeito que cria o socket desconecta e remove os listeners ao ser descartado (troca de usuário ou desmontagem).

## Tempo real (Socket.IO)

- **Transporte:** apenas **WebSocket** (`transports: ['websocket']`). O mock é feito com `ws.link` do MSW e `@mswjs/socket.io-binding`; o transporte por *long-polling* HTTP **não** é simulado.
- O `socket.io-client` é importado dinamicamente **depois** que o MSW inicia. Se fosse importado no topo do app, o WebSocket original do navegador ficaria guardado e o MSW não conseguiria interceptar a conexão.
- Os eventos reais passam pelo `socket.io-client`; o cache **não** é atualizado por setters diretos.

**Limitações do ambiente de mocks**

- Os handlers do MSW rodam no próprio navegador, na mesma aba. O "servidor" só alcança as conexões da própria aba; **não há propagação entre abas ou navegadores diferentes.**
- Os eventos são disparados manualmente pelo console (`window.kurioMocks`, veja o README), sem relógio de testes controlado.
- Não há eventos reais por usuário: a identificação (`session.identify`) é registrada, mas o evento `nft.updated` é do catálogo e vale para todos os conectados.
- **Não foi implementado** o cenário "o preço muda durante o checkout", porque o checkout não existe.

## Política de sessão

- Ao entrar ou cadastrar, a API devolve um token (UUID). O cliente o guarda em `localStorage` (`kurio:token`).
- A sessão simulada dura **30 minutos**. Ao recarregar a página, `GET /auth/me` recupera o usuário.
- Resposta `401` com token presente: o token é removido, **todo o cache do Query é descartado** e o evento `kurio:session-expired` abre o diálogo de login com a mensagem "Sua sessão expirou". Um `401` de credenciais erradas no login **não** é tratado como expiração, pois ainda não há token.
- Ao entrar, o carrinho de visitante é fundido ao do usuário (`POST /cart/merge`); ao entrar e ao sair, o cache do Query é limpo, para que nenhum dado privado fique de um usuário para outro.
- Senhas ficam no banco simulado apenas como hash SHA-256 com sal fixo de demonstração. Isso é suficiente para o mock e **não** é uma prática de produção.
- **Não há proteção de rotas privadas por redirecionamento**, pois as rotas existentes (catálogo, detalhe e carrinho) são públicas; checkout, perfil, carteiras e favoritos, que seriam privados, não existem.

## Estado do carrinho

- O carrinho vive no "servidor" simulado, por dono: `user:<id>` ou `guest:<uuid>` (o uuid fica em `localStorage`, `kurio:guest`). Por isso ele **persiste após refresh** e é **isolado por usuário**.
- A linha do carrinho é identificada por `nftId__editionId`; a quantidade é limitada ao estoque da **edição**.
- A interface lê o carrinho pela chave `['cart']` e a atualiza com a resposta de cada mutation (`setQueryData`), sem refazer a busca.
- O total, o desconto e a taxa vêm sempre da API. A taxa de rede é fixa (0,016 ETH) para carrinhos não vazios. A fusão de carrinhos soma as quantidades, limitada ao estoque.

## Estratégia de cache, retry e sincronização

| Dado | Chave | Política |
|---|---|---|
| Padrão (`QueryClient`) | — | `staleTime` de 30 s, 1 tentativa extra (`retry: 1`) |
| Lista do catálogo | `['nfts', params]` | Um cache por combinação de parâmetros; `placeholderData: keepPreviousData` evita piscar ao paginar; o `AbortSignal` cancela requisições obsoletas, e respostas antigas não sobrescrevem as novas |
| Detalhe | `['nft', id]` | Sem retry (404 não deve repetir); atualizado pelo Socket.IO |
| Carrinho | `['cart']` | Atualizado pelas respostas das mutations e invalidado pelo Socket.IO e pela reconexão |
| Sessão | `['session']` | `staleTime` infinito; limpo ao entrar, sair ou expirar |

- Timeout do Axios: 8 s. O cenário `slow` usa 3 s e, portanto, **não** dispara timeout; um cenário de timeout **não foi implementado**.
- **Atualização otimista com rollback: não implementada.**
- Busca, filtros, ordenação e página são **parâmetros da URL**, validados em `src/lib/homeSearch.ts` (valores inválidos são descartados). Sobrevivem a refresh e ao histórico do navegador, e mudar um filtro volta para a primeira página.

## Mocks (MSW)

- **Versão:** MSW **2.x**. A série 3 existe, mas `@mswjs/socket.io-binding@0.2.0` declara como peer o `msw ^2.10.2`; fixamos o MSW em 2.x em vez de forçar uma combinação não suportada.
- **Estado:** `src/mocks/db.ts`, persistido em `localStorage` (`kurio:db`), compartilhado entre catálogo, usuários, sessões e carrinhos. O reset (`?reset=1`) restaura o estado inicial.
- **Fixtures:** 30 NFTs (4 páginas de 9), distribuídos em 9 coleções e 3 redes, com edições de estoques variados (inclusive edições esgotadas), e 2 usuários.
- **Cenários:** `normal`, `slow`, `empty`, `error` e `expired` (uma única vez). Selecionados por URL e documentados no README.
- Os mocks também ficam ativos no `build` e no `preview`, controlados por `VITE_ENABLE_MOCKS`.
- **Não implementados:** timeout, falha de conexão, latência variável com respostas fora de ordem, 4xx genérico, alteração de preço no checkout, pagamento aprovado e recusado.

## Decisões de UX

- Todo estado assíncrono tem tratamento explícito: skeleton com *shimmer* (que respeita `prefers-reduced-motion`), estado vazio com atalho para limpar filtros e erro com botão de nova tentativa.
- Os skeletons preservam as dimensões do conteúdo para evitar deslocamento de layout.
- O login e o cadastro usam o elemento `<dialog>` nativo (foco preso e tecla Esc tratados pelo navegador), com rótulos, `aria-invalid` e mensagens de erro anunciadas (`role="alert"`).
- Avisos de tempo real e de estado (carrinho, quantidade) usam regiões `aria-live`.
- A paginação usa `<nav aria-label>` e `aria-current="page"`; filtros são links (navegáveis por teclado) e refletem o estado na URL.
- Os botões de quantidade se desabilitam nos limites de estoque, e a API continua validando o limite (resposta `409`).

## Desvios do Figma

Referências: o Figma foi inspecionado por exportações em imagem; **não houve acesso ao Dev Mode**, então tamanhos e espaçamentos são medidos nas imagens (cores e alturas do cabeçalho foram medidas por pixel), e **não** são valores exatos do arquivo.

| Item | Desvio |
|---|---|
| Dados | O Figma mostra IDs, nomes e imagens diferentes para o mesmo NFT entre telas. As fixtures usam **um** ID por NFT. |
| Cards do catálogo | O Figma tem cards com tamanhos de imagem e um título ausentes; foi padronizado **um** componente de card. |
| Filtro de preço | Dois campos numéricos com botão "Aplicar", no lugar do controle deslizante duplo. |
| Edições no detalhe | Seleção por *radio* com estoque por edição. |
| Cabeçalho | Existe só a partir de 1024 px; não há versão mobile (busca, botão de voltar). Os itens "Mercado", "Criadores" e "Aprenda" são apenas texto, fora do escopo do enunciado. O botão de busca ainda não executa nada. |
| Não implementados | Rodapé, banners e "Diário da Cunhagem", newsletter, abas "Todos / Novos lançamentos / Em alta", bloco "NFT em destaque", avaliações e compartilhamento, login com Google e Facebook, tela de confirmação, pagamento, perfil e carteiras. |
| Estados não desenhados | Vazio, erro, skeleton e diálogos seguem a paleta e a tipografia do restante. |
| Cor de erro | O Figma não define uma; `#F26B5E` foi escolhida pelo contraste sobre o fundo escuro (6,45:1). |
| Borda de campos | O valor do Figma (`#3F2319`) tem contraste 1,34:1 com o fundo e foi mantido no tema; **o ajuste de acessibilidade ainda não foi feito.** |

### Substituições de assets

- **Ícones:** foram exportados 6 SVGs do Figma. Os ícones usados na interface vêm de `lucide-react` (busca, carrinho, entrar e sair, quantidade, lixeira e fechar).
- **Fonte:** o Figma aparenta usar Roboto Mono (confirmada visualmente, não pelo Dev Mode). A fonte é **hospedada no projeto** (`@fontsource-variable/roboto-mono`), sem CDN.
- **Imagens:** as quatro imagens exportadas do Figma, em três tamanhos (400, 800 e 1200 px), são reutilizadas para os 30 NFTs.

## Decisões técnicas

- **Tailwind v4 e tokens:** as cores do Figma ficam em `src/index.css` e alimentam as variáveis do shadcn; o app só tem o tema escuro.
- **shadcn/ui com Radix:** escolha pela documentação mais ampla. O componente `cn` vem do pacote `cn`, conforme a CLI atual do shadcn.
- **Roteamento por arquivos** (TanStack Router): `src/routeTree.gen.ts` é gerado e versionado; o ESLint o ignora.
- **TypeScript estrito:** sem `any`; as bordas do sistema (parâmetros da URL, corpo das requisições, `localStorage`) são validadas em tempo de execução.
- **Dependências redundantes:** `clsx` e `tailwind-merge` continuam instaladas, mas o pacote `cn` as substitui.

## Limitações conhecidas

- Checkout, pedidos, `order.updated`, perfil, carteiras e favoritos ainda não existem; consequentemente, o fluxo "compra confirmada só com resposta da simulação" **não está implementado**.
- Sem testes automatizados (Playwright) e sem auditoria Lighthouse: nenhum resultado de teste ou de desempenho é apresentado porque não foram executados.
- Sem deploy público e sem teste em checkout limpo em outro ambiente.
- O mock vive no navegador; vale uma aba e um navegador por vez.
