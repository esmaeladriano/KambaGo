# Plano e resultados de testes de segurança

## Matrizes

Testar explicitamente visitante, passageiro A, passageiro B, motorista pendente, motorista ativo, motorista suspenso e administrador nas operações:

- Login, registo, reenvio OTP e verificação de e-mail.
- Alteração de papel e estado de conta.
- Aprovação/rejeição de motorista e veículo.
- Criação, início, conclusão e cancelamento de viagem.
- Aceite/rejeição/cancelamento de pedido.
- Alteração direta de `trips`, `trip_requests`, `payments` e `profiles`.

## Testes locais

- O resultado de 12 ficheiros/43 testes abaixo é histórico e não foi reexecutado
  nesta ronda. Ver `TEST_REPORT.md` para o estado actual.
- O teste comportamental da migration 018 está em
  `supabase/tests/015_shared_trip_business_rules.sql`.
- Para reproduzir concorrência real com o último lugar, preparar uma viagem com
  exactamente um lugar e dois pedidos pendentes de um lugar para o mesmo
  motorista. Executar:

  ```bash
  CONNECTION_URL='postgresql://...' \
  DRIVER_ID='<uuid-do-motorista>' \
  TRIP_ID='<uuid-da-viagem>' \
  REQUEST_ID_A='<uuid-do-pedido-a>' \
  REQUEST_ID_B='<uuid-do-pedido-b>' \
  bash supabase/tests/concurrency_accept_trip_request.sh
  ```

- O script verifica a pré-condição, usa duas ligações PostgreSQL simultâneas e
  só passa se exactamente uma aceitação vencer, o pedido aceite for um e os
  lugares disponíveis terminarem em zero. Não imprime a URL nem detalhes do
  erro PostgreSQL.
- A protecção depende de bloqueio de linha do pedido e da viagem dentro de
  `accept_trip_request`.

## Ferramentas

- Gitleaks: não disponível no ambiente.
- Opengrep: não disponível no ambiente.
- OWASP ZAP: apenas plano para staging; nenhum scan ativo foi executado.
