# KambaGo — Auditoria de implementação

Auditoria realizada directamente sobre o código versionado, migrations 001–017,
testes SQL, serviços, stores, ecrãs e documentação. Os relatórios anteriores não
foram tratados como prova do estado actual. As migrations 001–017 permanecem
inalteradas.

## Legenda

- **Confirmado**: o código observado demonstra o problema.
- **Parcial**: há controlos, mas não satisfazem integralmente a regra.
- **Já corrigido**: o código actual não apresenta o problema descrito.
- **Não confirmado**: depende de configuração/dados externos não disponíveis.
- **Decisão de produto**: requer decisão aprovada; aplica-se a proposta conservadora
  registada em `PRODUCT_DECISIONS.md`.
- **Não executado**: não foi possível verificar por execução.

As prioridades são: **P0** bloqueador de segurança/financeiro, **P1** fluxo central,
**P2** produto/UX, **P3** documentação ou refinamento.

## Achados

| # | Problema e evidência no código | Regra afectada, consequência e risco | Correcção prevista | Prioridade | Estado |
|---|---|---|---|---|---|
| 1 | `accept_trip_request` em `008_security_hardening.sql` só aceita viagens `solicitada`, mas não actualiza `trips.status`; `request_shared_trip` também só permite `solicitada`. | A transição D5 para `aceite` não existe. O primeiro aceite não fecha a viagem hoje, mas uma viagem já marcada `aceite` não aceita novos pedidos; portanto o comportamento alegado é **parcial**, não uma transição efectivamente executada no código actual. | Aceitar pedidos em `solicitada` e `aceite`, manter a viagem aberta e actualizar o estado a `aceite` após o primeiro aceite. | P1 | Parcial |
| 2 | `complete_trip` nas migrations 011/014 divide o total pelos lugares confirmados e grava o mesmo valor por passageiro, sem multiplicar pelos lugares reservados; arredonda para inteiro. | Soma dos pagamentos não corresponde necessariamente ao total e o arredondamento não tem regra estável. Erro financeiro e risco de cobrança indevida. | Guardar preço imutável por lugar no pedido/reserva; concluir usando `individual_fare_kz` por passageiro; validar invariantes e total auditado. | P0 | Confirmado |
| 3 | `request_shared_trip` em 008 calcula `estimated_fare_kz` como `total_estimated_kz / seats_requested`; o ecrã passageiro calcula uma estimativa client-side por lugares actualmente disponíveis; `complete_trip` ignora `individual_fare_kz`. | O preço mostrado pode variar ou não corresponder ao preço final, sobretudo em pedidos de vários lugares. | O servidor calcula e persiste `price_per_seat_kz`; a app apresenta o valor retornado pelo servidor e o total por número de lugares. | P0 | Confirmado |
| 4 | `fetch_driver_earnings` em 016 declara três colunas `integer`; `SUM(integer)` e `COUNT(*)` devolvem `bigint`. Não existe teste SQL dedicado a 016. | `RETURN QUERY` pode falhar por incompatibilidade de tipos; ganhos ficam indisponíveis. | Declarar retorno `bigint`, preservar tipos no cliente e adicionar teste específico. | P0 | Confirmado; execução SQL não executada nesta fase |
| 5 | `trips` em 007 não tem `departure_at`; não há índice de exclusão/único para viagens activas por veículo. | Viagens não expiram por horário e podem permanecer abertas indefinidamente; motorista/veículo pode acumular viagens activas. | Adicionar horário com backfill documentado, expiração agendada configurável e índice parcial após verificação de conflitos. | P1 | Confirmado |
| 6 | `request_account_deletion` em 001/009 apaga `auth.users`; 007 define cascatas de `profiles` para `trip_passengers` e `payments`, enquanto `trips.driver_id` referencia `profiles` sem cascata. | A eliminação pode apagar histórico financeiro e de passageiros em cascata ou falhar para motoristas com viagens. Não verifica actividade, reservas ou pagamentos pendentes. | A migration 021 bloqueia a eliminação de contas com registos associados e só remove Auth/perfil quando não há histórico operacional; anonimização não foi implementada e casos bloqueados dependem de revisão do suporte. | P0 | Parcial — guardas aplicadas em 021; anonimização e fluxo de suporte pendentes |
| 7 | `cancel_my_trip_request` em 008 aceita apenas pedidos pendentes. Não existe cancelamento de reserva aceite nem reposição de lugares. O cancelamento/fecho da viagem em 011/014 não cancela pedidos pendentes; notifica apenas `trip_passengers`. | Reservas não podem ser libertadas e pedidos pendentes ficam órfãos; passageiros pendentes não recebem notificação de cancelamento. | RPC transaccional para cancelar reserva aceite, libertação de lugares e cancelamento/notificação de pedidos pendentes ao fechar a viagem. | P1 | Confirmado |
| 8 | `profiles.phone` tem `UNIQUE` global em 001, embora a verificação de telefone seja separada; o registo armazena telefone de metadados. O fluxo SMS foi removido em 006. | Número não verificado pode ser reservado por outra conta e impedir o titular de confirmar o número. | A migration 021 substitui a unicidade global por índice parcial de telefones verificados; verificação manual de motorista é auditada e não há confirmação retroactiva. | P0 | Já corrigido — teste local; fornecedor SMS continua fora de âmbito |
| 9 | Trigger de perfil em 008 impede alterações a papel, estado e flags de verificação, mas não protege `phone`, `email`, `consent_*` ou campos de revisão de motorista. A política permite actualização da própria linha. | Cliente pode alterar dados de prova de consentimento, contacto e revisão; telefone pode manter `phone_verified`. | A migration 021 protege esses campos, sincroniza identidade a partir de Auth e invalida verificação/aprovação quando o telefone muda. | P0 | Parcial — protecções e sincronização testadas; versão/origem do consentimento não implementadas |
| 10 | Política `vehicles_update` em 008 permite actualização do veículo do dono; o trigger protege apenas `is_verified`. | Matrícula, capacidade legal e dados do veículo podem mudar sem nova aprovação, permitindo contornar capacidade/aprovação. | A migration 021 invalida aprovação e limpa metadados de revisão quando campos de identidade/capacidade do veículo mudam. | P0 | Já corrigido — pgTAP local |
| 11 | `approve_driver` em 010 define sempre estado `ativa`; `reject_driver` define `pendente`. O enum `account_status` tem apenas `pendente`, `ativa`, `suspensa`. | Aprovação reactiva conta suspensa; rejeição não tem estado distinguível e pode voltar a fila de aprovação. | A migration 021 regista rejeição em `driver_review_status`, impede aprovação/reactivação de motorista suspenso ou não verificado e audita alterações administrativas. | P0 | Já corrigido — pgTAP local |
| 12 | `request_shared_trip` valida que o chamador é passageiro activo, mas não verifica situação do motorista/veículo da viagem. `accept_trip_request` verifica propriedade da viagem, sem validar estado do motorista nem do passageiro. | Conta suspensa/inactiva pode participar no fluxo de reservas ou aceitar pedidos. | Validar papel/estado e veículo verificado em cada RPC que altera reservas. | P0 | Confirmado |
| 13 | Migrations 001/005/013/017 obtêm `consent_terms_at` e `consent_privacy_at` de `raw_user_meta_data`; `registerUser` cria timestamps no cliente. | Metadados controlados pelo cliente são usados como prova de consentimento e o relógio do cliente pode ser adulterado. | A migration 021 grava timestamps usando `auth.users.created_at`, exige indicação de aceitação no registo e impede alteração directa posterior. Versão e origem ainda precisam de decisão e implementação; não há backfill retroactivo de timestamps de cliente. | P0 | Parcial — timestamp de servidor testado; versão/origem legal pendentes |
| 14 | `discover_available_trips` em 015 verifica apenas `auth.uid()`, não papel/estado do perfil; devolve `driver_id` e matrícula antes da aceitação. | Qualquer utilizador autenticado pode consultar; identificador interno e matrícula são expostos antes do necessário. | Exigir passageiro activo, remover `driver_id`, devolver nome parcial e reservar matrícula até aceitação. | P0 | Confirmado |
| 15 | Política/grant `notifications_update_own` em 008 permite `UPDATE` da linha própria sem limitar colunas. | Utilizador pode editar título, corpo e tipo das notificações, falsificando conteúdo gerado pelo servidor. | Conceder actualização apenas de `is_read` e conservar escrita de notificações no servidor. | P0 | Confirmado |
| 16 | `supabase/.temp/linked-project.json` e `supabase/.temp/cli-latest` estão versionados. `supabase/config.toml` é configuração local. | O ficheiro de ligação local não deve ser distribuído; não se pode inferir divergência com configuração de produção sem acesso aprovado ao painel. | Ignorar `supabase/.temp/`, retirar o ficheiro de ligação do índice sem apagar a cópia local e não alterar configuração remota. | P0 | Parcial — ficheiros versionados confirmados; divergência remota não confirmada |
| 17 | `request_shared_trip` só impede duplicado activo para a mesma viagem/passageiro; não limita pedidos pendentes totais nem verifica sobreposição de horários. Não há horário de partida. | Passageiro pode acumular pedidos sem limite ou aceitar viagens coincidentes. | Parâmetros configuráveis para máximo de pedidos pendentes e validação de sobreposição após introdução de `departure_at`. | P1 | Confirmado |
| 18 | Apenas `start_trip` e `complete_trip` existem para o ciclo final; `start_trip` salta de `aceite`/`a_caminho` directamente para `em_andamento`. `boarded_at` existe mas não é actualizado. `complete_trip` inclui todos os confirmados. | Não há transição para a caminho/embarque, nem ausência; passageiro não embarcado pode gerar pagamento. | RPCs de transição, `mark_boarded`/`mark_no_show`, registo de ausências e pagamento apenas de passageiros embarcados. | P1 | Confirmado |
| 19 | `payments.status` é `text` sem constraint e `payments` não tem unicidade `(trip_id, passenger_id)`; o estado `em_disputa` não existe. | Valores inválidos ou pagamentos duplicados podem ser persistidos; não há representação de disputa. | Detectar duplicados sem apagar dados; adicionar unicidade compatível e constraint incluindo `em_disputa`. | P0 | Confirmado |
| 20 | `cancel_trip` nas migrations 011/014 calcula taxas a partir de `fare_rules` e grava `fee_kz` em `cancellation_records`, mas não cria nem cobra pagamento. `driver_cancel_passenger_fee_kz` não esclarece quem paga. | A interface/regra sugere cobrança que não existe; consequência de produto e financeira ambígua. | Aplicar D2: sem taxa monetária; registar cancelamento/ausência e manter colunas antigas como reservadas e sem uso. | P1 | Decisão de produto |
| 21 | `trips` não possui `route_id`. `create_trip` em 011 compara nomes com `lower(trim())`; descoberta em 015 usa `normalize_place_name`. `fare_rules.route_id` é único em 004. | Criação e pesquisa podem discordar em acentos/normalização; sem identidade do corredor nem histórico/versionamento da tarifa. | Associar novas viagens ao `route_id`, backfill por nome normalizado com relatório de ambiguidades e versionar vigência das tarifas. | P1 | Confirmado |
| 22 | `search_radius_meters`, `max_detour_meters` e `destination_tolerance_meters` existem em rotas (001), mas pesquisa de viagens não os lê. | Valores configurados induzem expectativa de matching geográfico que não acontece. | Documentar como inactivos nesta ronda; matching geográfico por paragens permanece fora de âmbito. | P2 | Confirmado |
| 23 | `request_shared_trip` só valida destino não vazio e guarda o texto enviado pelo passageiro; não o compara com o corredor da viagem. | Pode ser solicitada viagem fora do corredor publicado apesar do modelo v1 de corredor completo. | Validar no servidor que o destino corresponde ao destino do corredor; app usa corredor de lista. | P1 | Confirmado |
| 24 | `loginSchema` requer 8 caracteres; `registerSchema` e `resetPasswordSchema` também requerem 8, mas `supabase/config.toml` local define `minimum_password_length = 6`. | Contas válidas com senha de 6–7 caracteres não conseguem autenticar no app; política divergente. | Login exigir apenas 1 carácter; manter 8 em registo/reset e alinhar configuração local em 8, documentando controlo de produção. | P1 | Confirmado |
| 25 | `config.toml` define OTP de e-mail com validade de 3600 s e limite Auth de `token_verifications = 30` por 5 min; o ecrã de verificação aplica intervalo local de 60 s. | Validade longa e limite de reenvio no cliente não equivalem a limite documentado de tentativas por conta; configuração de produção não é observável aqui. | Documentar validade e rate limit local; propor 10 minutos sem alterar configuração remota. | P2 | Parcial |
| 26 | Ecrãs inspeccionados: `app/(driver)/index.tsx` tem Aceitar/Rejeitar com callbacks vazios; `app/(driver)/trips.tsx` chama RPCs existentes mas usa campos de texto/ID e não implementa corredor/horário; `app/(passenger)/index.tsx` pesquisa e solicita, mas calcula preço no cliente; `app/(passenger)/trips.tsx` cancela apenas pendentes; `app/(passenger)/activity.tsx` é texto estático; `app/admin/index.tsx` liga aprovações/suspensão a RPCs, mas não inclui verificação telefónica nem gestão de corredores/tarifas; ecrãs de autenticação submetem serviços/RPCs. | Fluxos centrais estão incompletos e alguns controlos aparentam funcionais sem operação ligada; dados exibidos não representam o servidor. | Ligar acções a RPCs, remover placeholders, incluir estados de erro/carregamento/vazio e manter valores monetários originados no servidor. | P1 | Confirmado |
| 27 | `reset-password.tsx` aceitava qualquer sessão e qualquer evento com sessão como recuperação; o handler não validava a rota e só processava tokens no fragmento. | Sessão normal podia autorizar alteração de senha; links frios/quentes, PKCE e links inválidos podiam ficar em estado incorrecto. | Corrigido no cliente: exige evento `PASSWORD_RECOVERY` ou tokens com `type=recovery`, valida rota exacta, suporta código PKCE e mostra erros de validação; testar manualmente em dispositivo. | P0 | Parcial — código corrigido; fluxo manual não executado |
| 28 | Textos distribuídos em ecrãs/locales usam “tua/teu”; `formatKz` usa `toLocaleString('pt-PT')`. | Tom linguístico e separador numérico não seguem `pt-AO`. | Uniformizar “sua/seu” e usar `pt-AO` com fallback sem falha do motor. | P2 | Confirmado |
| 29 | Existem versões duplicadas na raiz e em `docs/` de BUSINESS_RULES, ARCHITECTURE, SECURITY_AUDIT e TEST_REPORT. As versões raiz incluem informação que falta em `docs/` (por exemplo, histórico de testes e fluxos de arquitectura). | Actualizações podem divergir e remover a raiz agora perderia informação única. | Comparar e consolidar informação útil em `docs/`, só depois remover os duplicados da raiz. | P2 | Confirmado |
| 30 | Testes SQL 008, 009, 010, 011 e 012 declaram `plan(1)`; 013 de concorrência também tem uma asserção estrutural. Não há testes dedicados às migrations 015, 016 ou 017, preços de lugares, dois passageiros ou corrida real pelo último lugar. O script de concorrência lança duas chamadas, mas aceita qualquer falha com `wait ... || true`. | Os testes não demonstram invariantes financeiros/concorrência; documentação de sucesso anterior não é evidência para os novos cenários. | Testes pgTAP de comportamento/segurança e teste concorrente que valida exactamente um vencedor e erro explícito do perdedor. | P0 | Confirmado |

## Estado da verificação nesta auditoria

| Verificação | Resultado | Evidência |
|---|---|---|
| Inventário de migrations | **PASSOU** | Existem migrations 001–017; 017 é a última. |
| Estado do Git antes da auditoria | **PASSOU** | Branch `main`, worktree inicialmente limpo. |
| Docker daemon local | **PASSOU** | `docker info` respondeu. |
| Supabase CLI / `psql` / `pg_prove` | **NÃO EXECUTADO** | Binários não encontrados no PATH durante a auditoria. |
| Execução de pgTAP ou de concorrência | **NÃO EXECUTADO** | Não foi iniciada uma stack Supabase nesta fase. Os resultados de `TEST_REPORT.md` são históricos, não uma execução actual. |
| Configuração real de produção, SMTP, redirects e Auth | **NÃO EXECUTADO** | Não se acedeu a configuração remota; nenhuma credencial ou referência de projecto foi consultada. |

## Observações de âmbito

- A aplicação já tem Expo SDK 58 e dependências mobile (Expo Router, React
  Native Maps, Location, SecureStore, Zustand, RHF e Zod). Na auditoria inicial,
  `package.json` também continha scripts/dependências Web; foram removidos na
  integração mobile, sem dependências substitutas.
- `app/_layout.tsx` regista duas vezes o mesmo ecrã `reset-password`; verificar
  e corrigir junto da alteração directamente relacionada ao fluxo de links.
- Esta auditoria regista evidência e plano. Não afirma que os achados estejam
  corrigidos nem que testes locais tenham passado.

## Actualização após migrations 018–020

As migrations 018–020 foram aplicadas apenas na stack Supabase local. A 018
implementa preço imutável por lugar, lugares publicados, protecção do histórico
de pagamentos e ganhos `bigint`; a 019 acrescenta partida, versionamento de
tarifas, reservas canceláveis, ciclo de embarque/ausência, descoberta por
corredor e expiração; a 020 substitui políticas RLS mutuamente recursivas por
helpers `SECURITY DEFINER` limitados à identidade autenticada. Os testes
pgTAP foram adaptados ao contrato actual e passaram: 16 ficheiros, 80 testes.

Esta execução não validou concorrência real, export mobile, deep links, fluxo
manual, configuração remota nem quaisquer dados de produção. Os itens 6, 8–11,
13, 16, 24–25 e 27–29 permanecem por resolver ou validar; os principais fluxos
de pedidos, ciclo de viagem, pagamentos e notificações foram ligados à app.

## Validação mobile e dependências

Após a actualização transitiva do lockfile e o endurecimento do fluxo de
recuperação, `npm run lint`, `npm test` (37/37), `npm run build:android` e
pgTAP local (16 ficheiros, 80 testes) passaram. O
`npm audit --omit=dev` reporta três ocorrências moderadas relacionadas com duas
advisories de `minimatch` através de `@expo/fingerprint`; o caminho de correcção
automático disponível rebaixa Expo para 52.0.49, incompatível com o SDK 58
pretendido, e não foi aplicado. Expo Doctor, concorrência real, fluxos manuais e
deep links continuam **NÃO EXECUTADO**. A stack e os testes SQL foram locais;
nenhuma alteração foi aplicada remotamente.

## Revalidação da fase 021

A migration 021 foi aplicada apenas à stack Supabase local. A última alteração
de `sync_profile_auth_identity` foi sincronizada por `CREATE OR REPLACE
FUNCTION` localmente, sem reset nem alteração do histórico de migrations. A
suite pgTAP passou: 17 ficheiros, 110 testes. Foram também executados os testes
da app (38/38).

Estado revisto dos achados desta fase: o #6 bloqueia eliminação de contas com
histórico, mas não implementa anonimização nem um processo de suporte; #8 e #10
estão corrigidos por unicidade parcial/verificação auditada e invalidação de
revisão de veículo; #9 e #13 ficam parciais por não existir versionamento nem
origem jurídica do consentimento; #11 separa rejeição de suspensão e impede
aprovação/reactivação indevida. A aprovação manual de telefone está ligada ao
painel admin.

`npm run lint` e a invocação directa de `tsc --noEmit` foram terminados com
SIGTERM sem diagnóstico; não se considera o type-check aprovado. O export
Android terminou sem erro reportado, mas não gerou ficheiros em `dist/android`
e o log pára no início da compilação Hermes; por isso também não se considera
aprovado. `npm audit --omit=dev` continua a falhar por três ocorrências
moderadas de duas advisories transitivas de `minimatch`; não foi aplicado o
downgrade incompatível proposto pelo npm. Expo Doctor, concorrência real,
fluxos manuais e deep links permanecem **NÃO EXECUTADO**. Nenhum teste foi
executado contra produção e nenhuma configuração remota foi consultada.
