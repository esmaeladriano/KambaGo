# KambaGo

**Vamos juntos.** — *Mais pessoas. Menos custos. Uma só rota.*

Aplicação web instalável (PWA) de partilha de táxi em Luanda, Angola, com regras de negócio e dados protegidos pelo Supabase.

---

## Arquitetura do Repositório

- **Raiz (`/`)**: Aplicação **Next.js App Router + React + TypeScript**, com manifesto e service worker PWA (`app/`, `components/next/`).
- **`expo-legacy-app/`**: cópia arquivada das antigas rotas Expo; não faz parte do runtime ou dos builds web.
- Os serviços de autenticação, viagens e Supabase, as regras de validação e as migrations permanecem partilhados.

---

## Matriz de Estado da Etapa 1 (Autenticação, Perfis e Fundação)

### O que funciona de facto
- Aplicação Next.js na raiz com verificação TypeScript estrita (`npm run lint`) e build de produção (`npm run build`).
- Traduções centralizadas em português adaptado a Angola (`locales/pt-AO.ts`).
- Validação Zod (`utils/validation.ts`) para formato de telefone angolano `+244 9XX XXX XXX`, registo por e-mail, login, código de verificação por e-mail de 6 dígitos, recuperação de palavra-passe, atualização de perfil e eliminação de conta.
- Máquina de estados de conta (`pendente`, `ativa`, `suspensa`) em `utils/accountState.ts`.
- Fluxo principal de verificação por código enviado por e-mail (`registo → código de 6 dígitos por e-mail → confirm_email_verification() → passageiro ativo`): após `signUp` / `auth.resend` e `auth.verifyOtp({ type: 'email' })`, a RPC `confirm_email_verification()` (`005_email_verification_rpc.sql`) ativa apenas passageiros confirmados no servidor. Motoristas mantêm-se em `pendente` até aprovação administrativa. A RPC histórica de telefone foi removida em `006_remove_unused_phone_rpc.sql`.
- Migrations SQL consolidadas (`001` a `004`) com RLS rigorosa em `profiles`, `audit_logs`, `routes` e `fare_rules`, armazenamento de fotos em bucket privado `profile-avatars` (`avatar_path` + URL assinada), e exclusão de conta (`request_account_deletion()`).
- PWA instalável com manifesto, ícone, service worker e página offline. Dados de autenticação/API não são guardados no cache offline.
- Registo, login, verificação por código de e-mail e recuperação de palavra-passe no navegador.
- Passageiros podem pesquisar viagens e solicitar lugares; motoristas aprovados podem activar disponibilidade e publicar/consultar viagens.
- A gestão administrativa, notificações push, perfil e restantes fluxos que existiam nas rotas Expo ainda precisam de migração para a interface web.
- Migration `007_shared_mobility.sql` prepara veículos, viagens, paragens, pedidos, passageiros, pagamentos, notificações e locais guardados.

### Pendente de configuração externa
- **Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)**: obrigatório para autenticação e operações. Os nomes `EXPO_PUBLIC_*` antigos são lidos como fallback.
- **Notificações Push**: ainda não integradas à PWA.
- **Mapas (`NEXT_PUBLIC_MAPS_PROVIDER`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` / `NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN`)**: camada de abstração pronta (`services/maps/mapsProvider.ts`), visualização de mapa web ainda não integrada aos painéis.
- **Registo regulatório INTT e textos legais**: marcados como `"Pendente de confirmação"` / `"Rascunho a validar por advogado"`.
- **Email Auth e SMTP no Supabase**: ativar **"Confirm email"** em *Authentication → Providers → Email*, configurar os templates **"Confirm signup"** e **"Magic link"** com `{{ .Token }}` para envio do código de 6 dígitos e ligar **SMTP próprio** para evitar o limite do e-mail de teste do Supabase.

### Estado dos fluxos
- A base de dados e os serviços mantêm regras para reservas, pagamentos e ciclo de viagem; nesta interface PWA, passageiros pesquisam e pedem lugares e motoristas aprovados publicam viagens.
- A gestão de pedidos, embarques, ganhos, notificações, chat e ferramentas administrativas ainda não foi migrada para a interface PWA.

---

## Variáveis de Ambiente

Mantém as variáveis públicas no `.env.local` (não versionado):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (chave pública/publishable do Supabase; nunca usar a service role no cliente)
- `NEXT_PUBLIC_MAPS_PROVIDER` (`google` ou `mapbox`, opcional)
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` ou `NEXT_PUBLIC_MAPBOX_PUBLIC_TOKEN` (opcionais)

Segredos de servidor (apenas em ambiente administrativo seguro, nunca no cliente):
- `SUPABASE_SERVICE_ROLE_KEY`

---

## Comandos

### Aplicação Next.js PWA (Raiz `/`)
```bash
npm ci
npm run dev           # http://localhost:3000
npm run lint          # Verificação TypeScript
npm test              # Testes unitários TypeScript (node:test via tsx)
npm run build         # Build de produção Next.js
npm start             # Servidor Next.js de produção
```

Para instalar a PWA, abre o site em HTTPS (ou `localhost`) num navegador compatível e escolhe **Instalar aplicação**; no iOS, usa **Partilhar → Adicionar ao ecrã principal**. A página offline é apresentada quando não há ligação; os pedidos de autenticação e dados necessitam de rede.

### Estimativa de Custos de Mapas por Viagem (Referência)
- **Autocompletar**: debounce de `500 ms` e mínimo de `3` caracteres (`TECHNICAL_CONFIG`).
- **Cálculo de rota**: `1` pedido por viagem criada, guardado em cache de rotas para reutilização no mesmo corredor.
- **Atualização de posição do motorista**: intervalo fixo de `12 s` (`TECHNICAL_CONFIG.driverLocationIntervalMs`).

### Migração de funcionalidades

- Os fluxos anteriormente disponíveis em `expo-legacy-app/` foram preservados como referência, mas não são executados nem compilados.
- A versão web usa a sessão Supabase persistida no navegador. Não colocar a `SUPABASE_SERVICE_ROLE_KEY` em variáveis `NEXT_PUBLIC_*`.
- A interface web actual ainda não cobre todos os fluxos de motorista, administração, notificações e perfil da versão anterior.

### Migrations

- `001`–`017`: esquema histórico, sem alterações nesta ronda.
- `018_shared_trip_business_rules.sql`: preço por lugar, capacidade publicada e integridade financeira.
- `019_trip_lifecycle_and_reservations.sql`: partidas, tarifas versionadas, reservas e ciclo de viagem.
- `020_trip_policy_recursion_fix.sql`: correcção de recursão RLS e privilégios de notificações.

As migrations 018–020 foram verificadas apenas em Supabase local nesta ronda. Não aplicar migrations em produção nem executar `db push`/`db reset` remoto.

### Primeiro administrador

1. Criar ou usar uma conta válida no Supabase Auth.
2. Confirmar que ainda não existe perfil com `role = 'admin'`.
3. Executar `select public.bootstrap_first_admin('email@exemplo.ao');` pelo papel de serviço ou durante a migration segura.
4. `bootstrap_first_admin` não é executável pela API pública ou pelos papéis `anon`/`authenticated`.

---

## Passos Manuais para Ligar ao Supabase

1. No painel Supabase, em *Authentication → Providers → Email*, manter **"Confirm email"** ativo.
2. Em *Authentication → Email Templates*, configurar **"Confirm signup"** com `{{ .Token }}` para o código de 6 dígitos.
3. Em *Authentication → Email Templates*, configurar **"Reset password"** para redireccionar para `/reset-password` e incluir o token de recuperação.
4. Configurar **SMTP próprio** no Supabase, para não depender do limite do e-mail de teste padrão.
5. Em desenvolvimento local, aplicar as migrations `001` a `020` por ordem; usar dados de `supabase/seed/001_dev_corridors.sql` apenas no ambiente local.
6. Criar o primeiro administrador via SQL Editor (`role = 'admin'` e `account_status = 'ativa'`).
7. Configurar `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` no `.env.local` (nunca versionar `.env.local`) e no ambiente de build/deploy.

### Redirecionamento de recuperação de senha

O link de recuperação de palavra-passe usa a rota web `/reset-password`.

- No painel do Supabase, em *Authentication → URL Configuration*, adicione `http://localhost:3000/reset-password` e a rota equivalente do domínio de produção à lista de *Redirect URLs*.
- O `site_url` de produção deve ser definido no painel do Supabase (não alterado nesta migration local).
