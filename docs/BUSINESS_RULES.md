# KambaGo — Regras de negócio

Fonte única das regras funcionais. Esta versão consolida o material útil de
`BUSINESS_RULES.md`, `ARCHITECTURE.md` e `SECURITY_AUDIT.md` da raiz com as
decisões propostas em [`PRODUCT_DECISIONS.md`](./PRODUCT_DECISIONS.md).

**Estado real no código** descreve o que existe nas migrations 001–017 e na app
antes das fases de implementação. **Alvo v1** descreve as propostas D1–D6 ainda
aguardando confirmação do responsável. Uma proposta não é uma confirmação nem
uma garantia de implementação.

**Actualização local:** migrations 018–020 foram aplicadas e testadas apenas na
stack Supabase local. A 018 fixa preço por lugar, capacidade publicada e
integridade de pagamentos; a 019 acrescenta horário, versão de tarifa,
transições, reservas canceláveis e controlo de ausência; a 020 elimina a
recursão mútua das políticas RLS. A suite local actual passou, mas isto não
representa aplicação ou validação em produção.

## 1. Papéis e contas

| Papel/estado | Regra |
|---|---|
| Visitante | Pode registar-se, autenticar-se e iniciar recuperação de senha. |
| Passageiro | Após e-mail confirmado fica activo; pesquisa e pede viagens. |
| Motorista | E-mail confirmado cria conta pendente; só aprovação administrativa permite mobilidade. |
| Administrador | Papel atribuído por operação controlada no servidor; não é opção de registo. |
| `pendente` | Não publica viagens nem fica online. |
| `ativa` | Pode operar conforme papel, sujeito a veículo aprovado. |
| `suspensa` | Operações de mobilidade do próprio são bloqueadas; admin mantém gestão permitida. |

- **RN-001** Papel e estado da conta não podem ser alterados directamente pelo
  cliente. **Actual:** parcial; trigger protege papel e estado, com verificações
  RPC incompletas em mobilidade (M008, M010–M014).
- **RN-002** Papel admin não é escolhido no registo. Bootstrap fica disponível
  apenas a `service_role` (M009).
- **RN-010** Perfil operacional é criado após confirmação do e-mail (M013, M017).
- **RN-011** Confirmação de e-mail usa código de 6 dígitos (Auth e app).
- **RN-012** OTP de e-mail expira após 3600 segundos na configuração local.
  Proposta: reduzir para 600 segundos após confirmação e ajuste coordenado.
- **RN-013** Reenvio tem espera de 60 segundos no ecrã e `max_frequency = "1m"`
  na configuração local. O servidor remoto não foi consultado; o controlo local
  e o rate limit de verificações Auth não provam limite por utilizador. **Parcial**.
- **RN-014** Login com e-mail não confirmado encaminha o utilizador para
  verificação. **Parcial**, requer execução end-to-end.
- **RN-015** Senha: mínimo de 8 caracteres em registo e reset; login aceita senha
  não vazia. A configuração local actual aceita 6 e deve ser alinhada para 8.
  A configuração de produção depende do painel Supabase.
- **RN-016** Recuperação usa deep link `kambago://reset-password`, resposta de
  pedido não revela se o e-mail existe. **Parcial:** o ecrã actual aceita também
  sessão Auth normal; exige evento `PASSWORD_RECOVERY` e testes frios/quentes.
- **RN-017** Telefone angolano validado no cliente com prefixo `+244`.
- **RN-018** Funcionalidades protegidas exigem perfil activo e sessão válida;
  app e RLS/RPC devem aplicar o controlo também no servidor.
- **RN-020** Passageiro activa após confirmação do e-mail (M013, M017).
- **RN-021** Motorista fica pendente até aprovação administrativa (M010, M013).
- **RN-022** Operações de mobilidade bloqueiam motorista suspenso em
  `start_trip`, `complete_trip` e `cancel_trip` (M014); outras RPCs devem validar
  o estado também.
- **RN-023** Admin pode cancelar viagem mesmo quando o motorista está suspenso
  (M014).
- **RN-024** Eliminação no código actual apaga Auth e pode apagar histórico por
  cascata ou falhar por FK. **Alvo v1:** bloquear operações ainda activas,
  anonimizar perfil e preservar registos financeiros.

## 2. Motoristas, veículos e corredores

- **RN-030** Viagens requerem motorista activo e veículo verificado (M011).
- **RN-031** Admin aprova veículo; proprietário não pode aprovar o próprio
  veículo (M010).
- **RN-032** Motorista ou veículo não aprovado não deve publicar viagens
  (M010, M011).
- **RN-033** Só motorista activo pode mudar disponibilidade (M008).
- **RN-034** Lugares publicados não excedem `vehicles.legal_capacity` (M011).
- **RN-035 (D3)** Verificação de telefone de motorista é manual, feita por admin
  e auditada; não existe integração SMS. E-mail verificado é suficiente para
  passageiro. **Proposta — aguarda confirmação do responsável.**
- **RN-036 (D6)** Um veículo pode ter no máximo uma viagem activa, nos estados
  `solicitada`, `aceite`, `a_caminho`, `embarque` e `em_andamento`. **Proposta —
  aguarda confirmação do responsável.**
- **RN-050** Publicação actual recebe origem, destino, preço total e lugares
  (M011). **Alvo:** criar por `route_id`, validar tarifa vigente e preencher
  origem/destino a partir do corredor.
- **RN-051** Tarifa do corredor restringe o total anunciado (M004, M011).
- **RN-052** Lugares publicados ficam entre 1 e capacidade legal (M011).
- **RN-053** Corredores e tarifas são dados da base (M001, M004).
- **RN-054 (D5)** `departure_at` é obrigatório, futuro e limitado por janela
  máxima configurável; o critério de backfill de viagens antigas deve ser
  documentado. **Proposta — aguarda confirmação do responsável.**

## 3. Viagens, pedidos e capacidade

### Estados alvo (D5)

`solicitada` (aberta, zero aceites) → `aceite` (uma ou mais reservas; continua
aberta) → `a_caminho` (fecha entradas) → `embarque` → `em_andamento` →
`concluida`.

Qualquer estado antes de `concluida` pode passar a `cancelada`, sujeito ao actor
e às condições da tabela abaixo. Viagens concluídas/canceladas não reabrem.

| Actor | Origem → destino | Condições | Efeitos | Notificação | Auditoria |
|---|---|---|---|---|---|
| Passageiro | pedido `pendente` → `cancelada` | Dono do pedido; pedido ainda pendente | Sem alteração de lugares | Motorista (alvo) | Evento de cancelamento |
| Motorista dono | pedido `pendente` → `aceite` | Motorista e passageiro activos; viagem aberta; lugares suficientes; antes da partida | Reserva criada; decrementa lugares; primeiro aceite muda viagem a `aceite` | Passageiro | Aceitação, preço e lugares |
| Motorista dono | pedido `pendente` → `rejeitada` | Pedido ainda pendente | Sem reserva/capacidade consumida | Passageiro | Rejeição |
| Passageiro dono | reserva aceite → cancelada | Apenas antes de `a_caminho` | Liberta lugares; sem taxa; se não restarem reservas, viagem volta a `solicitada` | Motorista | Cancelamento |
| Motorista dono | `solicitada`/`aceite` → `a_caminho` | Viagem aberta; fecha entradas atomicamente | Pedidos pendentes cancelados | Passageiros afectados | Transição |
| Motorista dono | `a_caminho` → `embarque` | Estado esperado | Abre processo de embarque | Passageiros aceites | Transição |
| Motorista dono | `embarque` → `em_andamento` | Estado esperado; passageiros embarcados/no-show registados | Impede novas reservas | Passageiros embarcados | Início |
| Motorista dono | `em_andamento` → `concluida` | Estado esperado | Pagamentos apenas de passageiros embarcados; pendentes cancelados | Passageiros envolvidos | Totais e conclusão |
| Motorista dono/admin | Qualquer estado pré-conclusão → `cancelada` | Motivo obrigatório; actor autorizado; estado não terminal | Pedidos pendentes cancelados; reservas e histórico preservados; sem taxa v1 | Passageiros afectados | Motivo e actor |

A tabela expressa o alvo D5, não descreve integralmente as RPCs existentes.
Actualmente, M008 aceita apenas viagem `solicitada` e não altera o estado da
viagem; M011/M014 permitem que `start_trip` salte para `em_andamento`.

- **RN-060** Descoberta actual filtra viagens `solicitada`, lugares positivos,
  motorista activo e veículo verificado (M015). **Alvo D5:** também aceita
  estado `aceite`, exige partida futura e corredor correspondente.
- **RN-061** Correspondência actual usa nomes normalizados (M015), enquanto
  publicação usa `lower(trim())` (M011). **Parcial**; `route_id` será a identidade.
- **RN-062/RN-063** Proximidade e desvios não estão implementados. Parâmetros de
  raio/desvio não são lidos pela descoberta; matching geográfico fica fora desta
  ronda.
- **RN-064** Ordenação actual por criação descendente (M015), não por partida.
- **RN-070** Só passageiro activo pode pedir viagem (M008).
- **RN-071** M008 limita o pedido a 1–20 lugares e capacidade disponível.
- **RN-072** Não pode haver pedido activo duplicado para a mesma viagem/passageiro
  (M008). **Alvo D6:** no máximo 3 pedidos pendentes por passageiro no total.
- **RN-073** Aceitação actual bloqueia linhas e exige estado `solicitada`
  (M008); precisa aceitar `solicitada` ou `aceite` mantendo a viagem aberta.
- **RN-074** Só o motorista dono deve aceitar/rejeitar (M008).
- **RN-075** Cliente não deve poder mutar directamente pedidos, reservas, viagens
  ou pagamentos; RPCs validadas no servidor.
- **RN-076 (D6)** Passageiro não pode ter reservas aceite em janelas de ocupação
  sobrepostas. Como o modelo actual só contém partida, a proposta configurável é
  `passenger_trip_occupancy_minutes = 120`; necessita confirmação. **Proposta —
  aguarda confirmação do responsável.**
- **RN-077 (D4)** Passageiro usa o corredor completo; origem/destino em texto
  livre não definem paragens. **Proposta — aguarda confirmação do responsável.**

## 4. Preços e pagamentos

- **RN-080 (D1)** Preço fixo por lugar: `floor((total / lugares_publicados) /
  rounding_step_kz) * rounding_step_kz`; proposta inicial de passo: 50 Kz.
  Servidor calcula e persiste preço por lugar no pedido.
- **RN-081 (D1)** Reserva guarda `individual_fare_kz = preço_por_lugar ×
  lugares_aceites`; conclusão usa o valor guardado. Nunca recalcula preço nem
  cobra mais do que foi mostrado.
- **RN-082/RN-083/RN-084 (D1)** Devolução, tecto variável e histórico da fórmula
  por passageiros confirmados são **não aplicáveis na v1**. Uma alternativa
  futura consta de `PRODUCT_DECISIONS.md`.
- **RN-100** Pagamento v1 é em dinheiro ao motorista após a viagem (M012).
- **RN-101 (D1/D5)** Só passageiros com `boarded_at` preenchido geram pagamento;
  amount é o `individual_fare_kz` persistido. Sem passageiros embarcados, viagem
  pode concluir sem pagamento.
- **RN-102** Só motorista dono confirma pagamento em dinheiro pela RPC
  `mark_payment_paid` (M012); alvo também exige viagem concluída e conta activa.
- **RN-103** Estados de pagamento alvo: `pendente`, `pago`, `em_disputa`,
  `falhado`, `reembolsado`; hoje `status` é texto sem constraint (M007).
- **RN-104** Ganhos são soma de pagamentos pagos, não valores fixos (M016);
  retorno SQL deve ser `bigint`.
- **RN-105** Pagamento visível apenas ao passageiro envolvido, motorista dono e
  admin autorizado (M008).
- **RN-106** Pagamentos, reservas e auditoria não são apagados para eliminar
  identidade; FKs preservam histórico.

Exemplo D1: total 3.000 Kz/4 lugares = 750 Kz por lugar. A (2 lugares) paga
1.500; B (1) paga 750; C (1) paga 750. Soma 3.000. Se apenas A viajar, A paga
1.500 e o motorista recebe 1.500. Lugares vazios e diferença de arredondamento
ficam a cargo do motorista. **Proposta — aguarda confirmação do responsável.**

## 5. Cancelamentos, ausência e notificações

- **RN-090 (D2)** Cancelamento de pedido pendente é permitido ao passageiro dono;
  reserva aceite pode ser cancelada sem taxa apenas até `a_caminho`.
- **RN-091** Motorista dono/admin pode cancelar viagem não terminal com motivo.
- **RN-092** Cancelamento notifica todas as pessoas afectadas, incluindo pedidos
  pendentes (alvo; actual M014 notifica apenas reservas).
- **RN-093** Cancelamento fica registado; `fee_kz` deve ser zero na v1.
- **RN-094/RN-095/RN-096 (D2)** Não há taxa monetária. Campos
  `late_cancel_fee_kz` e `driver_cancel_passenger_fee_kz` ficam reservados e sem
  uso. Janelas antigas de cancelamento não se aplicam.
- **RN-097 (D2)** `no_show` não paga e incrementa contador. Ao atingir
  `no_show_review_threshold = 3` em `no_show_review_window_days = 30`, sinaliza
  revisão admin sem suspensão automática.
- **RN-098 (D2)** Cancelamento de motorista após aceitação é registado; sinalização
  depende de `driver_cancel_review_threshold`, que não tem valor aprovado.
- **RN-120/RN-121** Notificações internas persistidas devem cobrir pedidos,
  aceitação/rejeição/cancelamento, transições, ausência, pagamentos e estados de
  conta/veículo. Hoje a app só tem lógica parcial; serviço de notificações não
  fornece lista real.
- **RN-122** Push remoto fica fora desta ronda.

## 6. Administração e privacidade

- **RN-110** Admin aprova/rejeita motoristas e veículos com auditoria (M010);
  verificação telefónica será RPC separada e auditada (D3).
- **RN-111** Alteração de estado de conta deve ser auditada; admin não pode
  suspender-se nem suspender o último administrador.
- **RN-112** Admin pode cancelar viagem conforme RN-091.
- **RN-113/RN-114** Relatórios e gestão administrativa de corredores/tarifas
  estão incompletos; tarifas devem ter vigência/histórico, sem apagar versões.
- **RN-130** Descoberta expõe apenas dados mínimos; matrícula só depois da
  aceitação (alvo; actual M015 devolve driver_id e matrícula).
- **RN-133** Avatares são privados, até 2 MB, formatos JPEG/PNG/WebP (M012).
- **RN-134** Consentimento deve guardar versão, origem e timestamp de servidor
  via RPC. Metadados `raw_user_meta_data` não são prova suficiente. Textos
  jurídicos finais aguardam advogado.
- **RN-135** Pedido de eliminação bloqueia viagens activas, reservas aceites e
  pagamentos pendentes; caso contrário anonimiza dados pessoais e preserva
  financeiro, viagens, passageiros e auditoria (alvo).
- **RN-136** Perfil próprio não pode alterar campos de estado, verificação,
  consentimento ou revisão administrativa; alteração de telefone invalida
  `phone_verified`.
- **RN-137** Alterações a matrícula/capacidade/marca/modelo invalidam aprovação
  de veículo e exigem nova revisão.

## 7. Configuração e assuntos pendentes

Configurações comerciais devem viver no servidor (`app_settings` ou configuração
relacionada com a tarifa), nunca em constantes de UI. São necessárias, no
mínimo: passo de arredondamento, limite de pedidos pendentes, janela de
ocupação, limiar/janela de ausência, limiar de cancelamento de motorista e janela
máxima de publicação. Valores ainda não fornecidos não podem ser inventados como
defaults de produção.

Documentos de motorista, avaliações, denúncias, emergência, pagamento
electrónico, push remoto, validação jurídica da Lei n.º 22/11 e licenciamento do
regulador permanecem **pendentes**. Matching por paragens ordenadas e preço por
troço é uma fase futura, sem PostGIS nesta ronda.

## 8. Base técnica e plataforma

Aplicação mobile Expo SDK 58, Expo Router, TypeScript, React Native Maps,
Expo Location, SecureStore, Supabase, Zustand, React Hook Form e Zod. O estado
observado em `package.json` ainda inclui scripts e dependências web directas,
em conflito com o âmbito mobile-only. A autenticação usa Supabase Auth; os
serviços isolam RPCs e consultas com RLS. Não há servidor web/Next.js como alvo.

As migrations 001–017 são históricas e não devem ser editadas; correcções usam
migrations incrementais novas. Nenhuma operação deve aplicar migrations a
produção nesta ronda.
