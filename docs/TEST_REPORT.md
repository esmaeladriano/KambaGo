# KambaGo — Relatório de testes

## Estado desta ronda

Os resultados abaixo foram executados nesta ronda. Os testes Supabase usaram
apenas a stack local; nenhuma migration foi aplicada remotamente.

| Verificação | Estado actual |
|---|---|
| TypeScript / `npm run lint` | **PASSOU** — `tsc --noEmit` |
| Testes da app / `npm test` | **PASSOU** — 37/37 |
| Export Android / `npm run build:android` | **PASSOU** — bundle Android exportado |
| Expo Doctor / verificação de dependências | **NÃO EXECUTADO** nesta fase |
| Aplicação local das migrations 019–020 | **PASSOU** — Supabase CLI 3.5.0 |
| pgTAP / Supabase local | **PASSOU** — 16 ficheiros, 80 testes, reexecutado após actualização do lockfile |
| `npm audit --omit=dev` | **FALHOU** — 3 vulnerabilidades moderadas transitivas em `minimatch` via Expo; correcção forçada propõe downgrade incompatível para Expo 52 |
| Teste real de concorrência | **NÃO EXECUTADO** nesta fase |
| Deep links e fluxo manual Android/Expo Go | **NÃO EXECUTADO** |

Comandos executados:

- `npm run lint`
- `npm test`
- `npm run build:android`
- `npm audit --omit=dev`
- `npx --yes supabase@latest migration up --local`
- `npx --yes supabase@latest test db`

O Supabase local arrancou e aplicou migrations 001–018; migrations 019–020
foram depois aplicadas com destino explicitamente local. A suite pgTAP passou
após adaptar fixtures antigos ao contrato versionado de tarifas e ao campo
obrigatório `departure_at`, e voltou a passar após a actualização de
dependências. O audit identificou duas advisories moderadas de `minimatch`
transitivo (três ocorrências no grafo); `npm audit fix` sem `--force` removeu
os achados críticos anteriores. A correcção restante proposta pelo npm rebaixa
Expo para 52.0.49, pelo que não foi aplicada. Nenhuma configuração remota foi
alterada.

## Resultados históricos (não reexecutados)

Os ficheiros de relatório anteriores registavam uma execução em
2026-11-28: `npm run lint` passou; `npm test` reportou 30 testes aprovados;
14 ficheiros SQL foram reportados como aprovados; export Android passou;
Expo Doctor reportou 19/20. Estes dados são históricos, não foram reproduzidos
nesta ronda e não incluem os invariantes definidos em
[`KAMBAGO_IMPLEMENTATION_AUDIT.md`](./KAMBAGO_IMPLEMENTATION_AUDIT.md).

O relatório histórico também dizia que:

- EAS preview/APK não foi executado e `extra.eas.projectId` estava ausente.
- A configuração de EAS exige login, ID de projecto e variáveis públicas
  `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`; credenciais não
  devem ser registadas neste documento.
- Testes manuais Android/Expo Go ainda eram necessários para registo,
  confirmação, recuperação por link, motorista pendente, reservas e suspensão.
- Gitleaks foi reportado como sem achados e OWASP ZAP não executado; ambos
  carecem de nova execução para serem considerados actuais.

## Preparação de teste manual após as migrations

- Registo e confirmação de e-mail.
- Login com senha de 6 a 7 caracteres apenas para validar contas antigas; novas
  contas/reset continuam com mínimo 8.
- Recuperação da senha com link válido, expirado e inválido; testar arranque frio
  e link recebido com a app aberta.
- Pesquisa por corredor/horário; reservar 2 lugares e depois 1 + 1; verificar
  preço imutável do servidor.
- Motorista aceita pedidos, fecha entradas, marca embarque/ausência, inicia e
  conclui; pagamentos e notificações persistem após reinício.
- Confirmar pagamento em dinheiro, ganhos e histórico de passageiro.
- Verificar cancelamento de reserva aceita e de viagem.
- Verificar conta suspensa e fluxo de eliminação com histórico financeiro.

## Restrições de execução

- Não aplicar migrations em produção nem executar `supabase db push` ou
  `supabase db reset` remoto.
- Não incluir URL/keys Supabase, tokens, e-mails de utilizadores ou outros
  segredos nos logs deste relatório.
- Para testes locais, documentar o comando, versão/ferramenta, resultado real e
  eventual bloqueio; não substituir resultado ausente por inferência.
