# KambaGo — Arquitetura

## Âmbito

Aplicação web instalada como PWA, construída com Next.js App Router, React e TypeScript.
O alvo da aplicação activa é o navegador (desktop e mobile); as antigas rotas Expo
foram arquivadas em `expo-legacy-app/` e não fazem parte do build.

## Estado da plataforma

- `app/` contém as páginas Next.js; `components/next/` contém formulários e painéis
  React próprios para o navegador.
- `public/manifest.json`, `public/sw.js` e `public/offline.html` implementam
  instalação e fallback offline. O service worker não armazena respostas da API
  nem páginas autenticadas.
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` configuram o cliente.
  `EXPO_PUBLIC_*` continua como fallback temporário para ambientes existentes.
- `expo-legacy-app/` e ficheiros Expo remanescentes são apenas referência histórica;
  os scripts activos são `next dev`, `next build` e `next start`.
- A UI ainda não migrou todos os fluxos de perfil, notificações e administração.

## Tema (paleta padrão)

Ficheiro: `constants/theme.ts`.

Paleta: vermelho `#E53935` / `#C62828`, branco, preto `#191919`.

Chaves disponíveis:

- Cores: `primary`, `primaryDark`, `primaryLight`, `background`, `surface`,
  `surfaceMuted`, `border`, `textPrimary`, `textSecondary`, `success`,
  `successSurface`, `danger`, `dangerSurface`, `warning`, `warningSurface`,
  `accent`.
- `KAMBAGO_RADIUS`: `sm`, `md`, `lg`, `xl`.
- `KAMBAGO_SPACING`: `xs`, `sm`, `md`, `lg`, `xl`.

Os aliases antigos (`navy`, `teal`, `amber`, `textMuted`, etc.) foram removidos;
os estilos da PWA usam os tokens equivalentes definidos em `app/globals.css`.

## Serviços

- `services/auth/authService.ts`: autenticação Supabase. As funções de
  recuperação de senha recebem `redirectTo` por parâmetro (sem imports nativos).
- `services/supabase/`: cliente Supabase e armazenamento de sessão do navegador
  via `deviceStorage.ts`. O cliente lê configuração pública `NEXT_PUBLIC_*` e
  mantém fallback temporário para `EXPO_PUBLIC_*` e `REACT_APP_*` em
  `constants/config.ts`.

## Base de dados

Migrations incrementais 001–020 em `supabase/migrations/`. Não editar migrations
existentes; novas alterações são aplicadas em ficheiros numerados posteriores.
Operações sensíveis devem usar RPCs com `auth.uid()`, validação de actor e estado,
`search_path` fixo, grants explícitos e RLS nas tabelas. Testes pgTAP vivem em
`supabase/tests/`; scripts de concorrência em `supabase/tests/*.sh`.

O documento canónico das regras funcionais é
[`BUSINESS_RULES.md`](./BUSINESS_RULES.md). Decisões aguardando aprovação e
assuntos fora de âmbito estão em [`PRODUCT_DECISIONS.md`](./PRODUCT_DECISIONS.md).