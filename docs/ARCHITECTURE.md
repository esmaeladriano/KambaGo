# KambaGo — Arquitetura

## Âmbito

Aplicação **mobile** construída com Expo SDK 58 + Expo Router + TypeScript.
O alvo é **Android** (Expo Go e APK). A versão **Web foi removida** do projeto.

## Estado da plataforma

- O alvo do produto é mobile (Android/Expo Go e APK). Não adicionar Web,
  Next.js, MapLibre ou react-map-gl.
- O `package.json` observado ainda contém scripts `web`/`build:web` e
  dependências directas `react-dom`/`react-native-web`; a configuração actual
  diverge do âmbito mobile-only e deve ser removida sem introduzir substitutos.
- O mapa Android usa `components/PassengerMap.native.tsx` (react-native-maps);
  `components/PassengerMap.tsx` é o fallback neutro.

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
todos os usos em `app/` e `components/` foram migrados para as chaves novas.

## Serviços

- `services/auth/authService.ts`: autenticação Supabase. As funções de
  recuperação de senha recebem `redirectTo` por parâmetro (sem imports nativos).
- `services/supabase/`: cliente Supabase e armazenamento de dispositivo.
  `deviceStorage.native.ts` usa `expo-secure-store` (Android Keystore) para
  cifrar a sessão; `deviceStorage.ts` é o fallback. O cliente lê configuração
  pública `EXPO_PUBLIC_*` e mantém compatibilidade com nomes `REACT_APP_*` em
  `constants/config.ts`.

## Base de dados

Migrations incrementais 001–017 em `supabase/migrations/`. Não editar migrations
existentes; novas alterações são aplicadas em ficheiros numerados posteriores.
Operações sensíveis devem usar RPCs com `auth.uid()`, validação de actor e estado,
`search_path` fixo, grants explícitos e RLS nas tabelas. Testes pgTAP vivem em
`supabase/tests/`; scripts de concorrência em `supabase/tests/*.sh`.

O documento canónico das regras funcionais é
[`BUSINESS_RULES.md`](./BUSINESS_RULES.md). Decisões aguardando aprovação e
assuntos fora de âmbito estão em [`PRODUCT_DECISIONS.md`](./PRODUCT_DECISIONS.md).