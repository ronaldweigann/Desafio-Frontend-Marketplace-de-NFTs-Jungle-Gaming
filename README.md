# Kurio — NFT Marketplace

Solução do desafio técnico front-end da Jungle Gaming: um marketplace de NFTs com backend simulado (MSW), tempo real (Socket.IO) e fluxos de catálogo, carrinho e conta.

> **Status da entrega: parcial.** Este repositório contém o que foi concluído dentro do tempo disponível. A seção [Status do escopo](#status-do-escopo) lista, sem maquiagem, o que está pronto e o que **não** foi feito (checkout, testes E2E, deploy e outros). Nada neste documento descreve algo que não exista no código.

- **Deploy público:** não publicado (pendente).
- **Arquitetura, contratos e decisões:** [`ARCHITECTURE.md`](./ARCHITECTURE.md)

## Stack

React 19, TypeScript, Vite, TanStack Router (rotas por arquivo), TanStack Query, Axios, Socket.IO (`socket.io-client`), Tailwind CSS v4, shadcn/ui (Radix), MSW 2 e `@mswjs/socket.io-binding`. Playwright está instalado como dependência, mas **ainda não há testes**.

## Setup

Requisitos: Node.js 20.19+ ou 22.12+ e npm.

```bash
npm install
npm run dev
```

A aplicação abre em `http://localhost:5173`. Os mocks já vêm **ligados** por padrão, então não é preciso rodar nenhum backend.

### Variáveis de ambiente

| Variável | Padrão | Efeito |
|---|---|---|
| `VITE_ENABLE_MOCKS` | ligado | Com o valor `false`, o MSW não é iniciado e as chamadas a `/api` vão para a rede (não há backend real, então elas falham). Os mocks ficam ativos também no `npm run build` e no `npm run preview`. |

Não há outras variáveis nem segredos.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Desenvolvimento com mocks (MSW) ativos |
| `npm run build` | Verificação de tipos (`tsc -b`) e build otimizado, com mocks incluídos |
| `npm run preview` | Serve o build gerado |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação de tipos isolada (`tsc -b`) |

**Ainda não existem** os comandos de testes Playwright e de auditoria Lighthouse (veja [Status do escopo](#status-do-escopo)).

## Credenciais fictícias

| Usuário | E-mail | Senha |
|---|---|---|
| Ana Souza | `ana@kurio.test` | `Kurio@123` |
| Bruno Lima | `bruno@kurio.test` | `Kurio@123` |

Também é possível criar uma conta nova pelo botão **Entrar → Criar conta**. As senhas ficam no banco simulado apenas como hash (SHA-256).

**Cupons:** `KURIO10` (10%), `BEMVINDO5` (5%) e `VELHO20` (expirado, serve para testar o erro).

## Cenários dos mocks: seleção e reset

Os cenários são escolhidos por parâmetro de URL e ficam salvos no navegador (`localStorage`, chave `kurio:scenario`) até serem trocados:

| URL | Cenário |
|---|---|
| `/?scenario=normal` | Padrão: respostas com latência fixa entre 200 e 400 ms |
| `/?scenario=slow` | Catálogo com 3 s de atraso (exercita os skeletons) |
| `/?scenario=empty` | Catálogo sem resultados |
| `/?scenario=error` | Catálogo e autenticação respondem HTTP 500 |
| `/?scenario=expired` | A próxima requisição autenticada recebe 401 (vale uma vez só) |

**Reset:** `/?reset=1` apaga o banco simulado, a sessão e o carrinho e restaura os dados iniciais. Para voltar a um estado totalmente conhecido: `/?reset=1&scenario=normal`.

## Como reproduzir os fluxos de falha

| Situação | Como reproduzir |
|---|---|
| Erro HTTP 5xx no catálogo, com recuperação | Abra `/?scenario=error`. A mensagem de erro aparece com o botão **Tentar novamente**. Depois abra `/?scenario=normal` e tente de novo. |
| Carregamento lento (skeletons) | `/?scenario=slow` |
| Resultado vazio | `/?scenario=empty` |
| Sessão expirada | Entre com `ana@kurio.test`, abra `/?scenario=expired` e depois o carrinho: aparece o diálogo "Sua sessão expirou". |
| Conflito de cadastro | **Criar conta** com o e-mail `ana@kurio.test`. |
| Credenciais inválidas | Entre com uma senha errada. |
| Cupom inválido ou expirado | No carrinho, aplique `XXXX` (inválido) ou `VELHO20` (expirado). |
| NFT inexistente | Abra `/nfts/nft-999`. |
| Edição esgotada | Abra `/nfts/nft-042`: a edição 1/10 está esgotada e não pode ser comprada. |
| Quantidade acima da disponibilidade | No carrinho ou no detalhe, aumente a quantidade até o limite da edição (o botão `+` desabilita; a API responde 409). |

### Tempo real (Socket.IO)

Os eventos passam pelo `socket.io-client` real, interceptado pelo MSW. Para dispará-los, use o console do navegador (as funções ficam em `window.kurioMocks`):

```js
// muda o preço: atualiza catálogo, detalhe e carrinho (com aviso se o NFT está no carrinho)
kurioMocks.updateNft('nft-042', { price: '1.30' })

// muda o estoque de uma edição
kurioMocks.updateNft('nft-042', { editionStock: { editionId: '1-50', stock: 0 } })

// reenvia o último evento (duplicado: deve ser ignorado)
kurioMocks.replayLastEvent()

// envia um evento com versão antiga (deve ser ignorado)
kurioMocks.sendStaleEvent()

// derruba as conexões: o cliente reconecta e reconcilia com a API REST
kurioMocks.disconnectAll()
```

O transporte e as limitações estão descritos em [`ARCHITECTURE.md`](./ARCHITECTURE.md#tempo-real-socketio).

## Status do escopo

| Área | Situação |
|---|---|
| Catálogo: listagem, filtros por coleção, rede e preço, ordenação e paginação sincronizados com a URL; estados de carregamento (skeleton), vazio e erro | Implementado |
| Detalhe do NFT: galeria, edições com estoque próprio, quantidade, NFT inexistente, edição indisponível | Implementado |
| Carrinho: adicionar, alterar quantidade, remover, cupons (aplicar, remover, inválido, expirado), subtotal, desconto, taxa de rede e total; persistência após refresh; fusão do carrinho de visitante ao entrar | Implementado |
| Conta: cadastro, login, logout, recuperação da sessão, expiração, conflito de cadastro, limpeza do cache ao sair ou trocar de usuário | Implementado |
| MSW: estado compartilhado com persistência local, 2 usuários, fixtures com 30 NFTs, cenários e reset | Implementado (parcial: veja pendências) |
| Valores em ETH com `bigint` | Implementado |
| Socket.IO: `nft.updated` com identidade, versão, descarte de duplicados e antigos, reconexão com reconciliação REST e limpeza de listeners | Implementado |
| Busca por texto na interface | **Não implementado.** A API e a URL aceitam o parâmetro de busca, mas o botão de busca do cabeçalho ainda não faz nada. |
| Checkout, pagamento, confirmação, pedidos idempotentes e `order.updated` | **Não implementado** |
| Favoritos e atualização otimista com rollback | **Não implementado** |
| Perfil, avatar, alteração de senha e carteiras | **Não implementado** |
| Cenários de timeout, falha de conexão, latência variável com respostas fora de ordem e HTTP 4xx genérico | **Não implementado** (existem 500, lentidão fixa de 3 s, vazio e sessão expirada) |
| Testes Playwright e regressão visual | **Não implementado** |
| Auditoria Lighthouse | **Não realizada** (nenhum resultado é apresentado) |
| Deploy público | **Não realizado** |
| Layout mobile e tablet conforme o Figma | **Parcial:** as telas implementadas se adaptam em largura, mas o cabeçalho existe apenas a partir de 1024 px |
| Rodapé, seções editoriais e demais itens listados em [`ARCHITECTURE.md`](./ARCHITECTURE.md#desvios-do-figma) | Não implementados |

## Estrutura do projeto

```
src/
├── api/          # cliente Axios, funções e queries por recurso (nfts, cart, auth)
├── components/   # auth, home, layout, nft e ui (shadcn)
├── hooks/        # useAuth, useRealtime
├── lib/          # eth (bigint), query client, sessão, avisos, validação da URL
├── mocks/        # camada de rede simulada: db, fixtures, handlers, cenários, realtime
├── realtime/     # cliente Socket.IO e aplicação dos eventos ao cache
├── routes/       # TanStack Router (roteamento por arquivos)
└── types/        # contratos REST e de eventos
```
