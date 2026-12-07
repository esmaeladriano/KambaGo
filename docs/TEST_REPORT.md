# KambaGo — Relatório de testes

## Estado desta ronda

Este relatório será actualizado com resultados das execuções efectivamente
realizadas. Até essa execução, não reutilizar os resultados históricos abaixo
como prova de que o estado actual passou.

| Verificação | Estado actual |
|---|---|
| TypeScript / `npm run lint` | **NÃO EXECUTADO** nesta fase |
| Testes da app / `npm test` | **NÃO EXECUTADO** nesta fase |
| Expo Doctor / verificação de dependências | **NÃO EXECUTADO** nesta fase |
| Export Android | **NÃO EXECUTADO** nesta fase |
| pgTAP / Supabase local | **NÃO EXECUTADO** nesta fase |
| Teste real de concorrência | **NÃO EXECUTADO** nesta fase |
| Deep links e fluxo manual Android/Expo Go | **NÃO EXECUTADO** |

Na auditoria, Docker daemon estava disponível, mas `supabase`, `psql` e
`pg_prove` não foram encontrados no `PATH`. Não foi iniciado Supabase local e
nenhuma base remota foi consultada.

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
