# KambaGo — Decisões de produto

Este documento regista propostas para a versão v1. Cada decisão aguarda
confirmação do responsável. Até confirmação, a implementação aplica o padrão
conservador descrito em cada item e mantém os valores em configuração do
servidor, nunca como constantes comerciais no cliente.

## D1 — Modelo de preço v1: preço fixo por lugar

**Proposta — aguarda confirmação do responsável**

- Fórmula: `floor((total_estimated_kz / published_seats) / rounding_step_kz) * rounding_step_kz`.
- `rounding_step_kz` é configurável; proposta inicial: 50 Kz.
- O servidor calcula e persiste `price_per_seat_kz` em cada pedido e persiste
  `individual_fare_kz = price_per_seat_kz * seats_accepted` na reserva.
- O passageiro paga o preço por lugar multiplicado pelos lugares efectivamente
  aceites. O valor por lugar fica imutável depois do pedido; nunca se cobra
  acima do preço apresentado ao passageiro.
- Lugares vazios e a diferença causada pelo arredondamento ficam a cargo do
  motorista.
- Não há devolução nem tecto variável na v1. RN-082, RN-083 e RN-084 passam a
  **não aplicável** no modelo v1.

Exemplo obrigatório: total de 3.000 Kz e 4 lugares publicados resultam em
750 Kz/lugar. Passageiro A pede 2 lugares: 1.500 Kz; B pede 1: 750 Kz; C pede
1: 750 Kz. Total: 3.000 Kz. Se apenas A viajar, A paga 1.500 Kz e o motorista
recebe 1.500 Kz.

Alternativa futura, não implementar nesta ronda: dividir o total pelos lugares
confirmados e aplicar um tecto pelo valor mostrado, devolvendo qualquer diferença.

## D2 — Cancelamentos e ausências v1: sem taxa monetária

**Proposta — aguarda confirmação do responsável**

- O pagamento é presencial em dinheiro; não existe cobrança automática.
- Cancelamento do passageiro é gratuito até ao fecho de entradas (`a_caminho`).
  Depois desse ponto fica registado como cancelamento tardio, sem taxa.
- Uma ausência (`no_show`) não gera pagamento; incrementa contador de ausências.
- Ao atingir `no_show_review_threshold = 3` ocorrências num período configurável
  de 30 dias, a conta fica sinalizada para revisão do administrador; não há
  suspensão automática.
- Cancelamento de viagem pelo motorista após uma ou mais aceitações é registado.
  Ao atingir o parâmetro configurável `driver_cancel_review_threshold`, a conta
  é sinalizada para revisão, sem suspensão automática.
- `late_cancel_fee_kz` e `driver_cancel_passenger_fee_kz` ficam reservadas e sem
  uso nesta versão. Valores antigos em `fare_rules` não são cobrados.
- Para reservas aceites, o cancelamento pelo passageiro só é permitido antes de
  `a_caminho`; depois disso só motorista/admin pode cancelar a viagem.

Parâmetros propostos no servidor: `no_show_review_threshold = 3`,
`no_show_review_window_days = 30` e `driver_cancel_review_threshold` (o valor
deste último não foi indicado e fica sem valor operacional até configuração
explícita). A ausência de valor bloqueia a sinalização automática de cancelamento
de motorista; os eventos continuam registados.

## D3 — Verificação de telefone

**Proposta — aguarda confirmação do responsável**

- Não há fornecedor de SMS nesta ronda.
- Telefone do motorista é verificado manualmente por administrador, com registo
  de actor, alvo, timestamp do servidor e auditoria.
- Para passageiros, a verificação de e-mail é suficiente.
- Número não verificado não reserva unicidade global; apenas números verificados
  têm de ser únicos.
- Não são inventadas verificações retroactivas para registos antigos.

## D4 — Percurso v1: corredor completo

**Proposta — aguarda confirmação do responsável**

- O passageiro percorre sempre a origem e o destino completos do corredor da
  viagem.
- Não há embarque/descida em paragens intermédias nem preço por troço.
- O destino enviado pelo cliente deve corresponder ao destino do corredor
  associado à viagem.
- Matching geográfico por paragens ordenadas não faz parte desta ronda.

## D5 — Estados e abertura de reservas

**Proposta — aguarda confirmação do responsável**

Transição normal:

`solicitada` (aberta, 0 aceites) → `aceite` (≥1 aceite, continua aberta) →
`a_caminho` (fecha entradas) → `embarque` → `em_andamento` → `concluida`.

Uma viagem pode passar para `cancelada` em qualquer estado anterior a
`concluida`, sujeito às permissões descritas em D2. Não é permitido reabrir
viagens concluídas/canceladas.

Uma viagem está aberta a novos pedidos apenas quando:

- `status IN ('solicitada', 'aceite')`;
- `available_seats > 0`; e
- `departure_at > now()` no servidor.

O primeiro pedido aceite muda `solicitada` para `aceite`, mas não fecha a
viagem. A aceitação de pedidos adicionais mantém `aceite`. A transição para
`a_caminho` fecha atomicamente novos pedidos e cancela/notifica pedidos
pendentes.

## D6 — Limites configuráveis

**Proposta — aguarda confirmação do responsável**

- Máximo de 3 pedidos pendentes por passageiro, em todas as viagens.
- Um passageiro não pode ter duas viagens com reservas aceites cujas janelas de
  ocupação se sobreponham.
- Motorista pode ter no máximo uma viagem activa por veículo, nos estados
  `solicitada`, `aceite`, `a_caminho`, `embarque` ou `em_andamento`.
- O limite de pedidos pendentes é configuração do servidor, não validação
  exclusiva da app.

O pedido não define duração de ocupação da viagem, necessária para comparar
sobreposição quando apenas `departure_at` existe. Proposta conservadora,
configurável: `passenger_trip_occupancy_minutes = 120`; os testes e o código
devem usar o valor de `app_settings`, nunca embutir 120 no cliente ou nas RPCs.
Este valor deve ser confirmado pelo responsável antes de operação real.

## D7 — Eliminação de contas com histórico

**Proposta — aguarda confirmação do responsável**

- Uma conta com veículos, viagens, paragens, pedidos, reservas, pagamentos,
  cancelamentos ou incidentes associados não é eliminada automaticamente.
- O pedido é bloqueado e encaminhado para revisão do suporte; os registos e o
  histórico financeiro são preservados.
- Uma conta sem esses registos pode remover a identidade Auth e o perfil,
  mantendo um evento de auditoria sem `actor_id` activo.
- Não há anonimização, pseudonimização nem eliminação selectiva do histórico
  nesta fase. A forma e os prazos de retenção carecem de decisão e validação
  jurídica.

## Fora de âmbito — pendente

Os seguintes assuntos ficam **pendentes** e não serão apresentados como
funcionalidade implementada nesta ronda:

- Documentos de motorista: carta, livrete, seguro, inspecção e BI.
- Avaliações, denúncias e botão de emergência.
- Pagamento electrónico e notificações push remotas.
- Texto jurídico final e validação por advogado da Lei n.º 22/11 de Protecção
  de Dados.
- Requisitos de licenciamento junto do regulador de transporte.

## Próxima fase, não implementar nesta ronda

Matching por `route_stops`: passageiro escolhe paragem de subida e de descida;
uma viagem é compatível apenas se a subida preceder a descida no corredor. Preço
e lugares passam a ser calculados por troço. Não introduzir PostGIS nem
bibliotecas novas nesta ronda.
