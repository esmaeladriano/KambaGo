# KambaGo — Relatório de testes

## Estado desta ronda

Os resultados abaixo foram executados após as alterações da fase 021. Os testes
Supabase usaram apenas a stack local; nenhuma migration foi aplicada
remotamente.

| Verificação | Estado actual |
|---|---|
| TypeScript / `npm run lint` | **FALHOU** — `tsc --noEmit` foi terminado com SIGTERM, sem diagnóstico TypeScript; a invocação directa também foi terminada |
| Testes da app / `npm test` | **PASSOU** — 38/38 |
| Export Android / `npm run build:android` | **FALHOU** — o comando terminou sem erro, mas não produziu ficheiros em `dist/android`; o log detalhado pára no início da compilação Hermes |
| Expo Doctor / verificação de dependências | **NÃO EXECUTADO** |
| Aplicação local da migration 021 | **PASSOU** — versão 021 consta no histórico local; a função Auth alterada foi sincronizada apenas na base local com `CREATE OR REPLACE FUNCTION` |
| pgTAP / Supabase local | **PASSOU** — 17 ficheiros, 110 testes |
| `npm audit --omit=dev` | **FALHOU** — 3 ocorrências moderadas de duas advisories de `minimatch` transitivas via Expo; a correcção forçada propõe downgrade incompatível para Expo 52 |
| Teste real de concorrência | **NÃO EXECUTADO** |
| Deep links e fluxo manual Android/Expo Go | **NÃO EXECUTADO** |

Comandos executados:

- `npm run lint`
- `npm test`
- `npm run build:android`
- `EXPO_DEBUG=1 npm run build:android`
- `npm audit --omit=dev`
- `npx --yes supabase@latest test db`
- `docker exec ... psql ...` para confirmar o histórico local e sincronizar a função alterada

A migration 021 já constava como aplicada na stack local antes da última
alteração à função `sync_profile_auth_identity`; para testar a fonte final sem
resetar a base ou mexer no histórico de migrations, foi executado nela apenas
um `CREATE OR REPLACE FUNCTION`. A suite pgTAP passou depois dessa sincronização.
O export Android não foi considerado bem-sucedido: apesar do código de saída
zero, `dist/android` ficou vazio e o log terminou no arranque do compilador
Hermes. O `tsc` foi terminado pelo ambiente sem produzir diagnóstico, portanto
não há evidência suficiente para afirmar que a verificação de tipos passou.
O audit identificou duas advisories moderadas de `minimatch` transitivo (três
ocorrências no grafo); a correcção forçada rebaixa Expo para 52.0.49 e não foi
aplicada. Nenhuma configuração remota foi alterada.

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
