#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${CONNECTION_URL:-}" || -z "${DRIVER_ID:-}" || -z "${TRIP_ID:-}" \
  || -z "${REQUEST_ID_A:-}" || -z "${REQUEST_ID_B:-}" ]]; then
  echo "Defina CONNECTION_URL, DRIVER_ID, TRIP_ID, REQUEST_ID_A e REQUEST_ID_B."
  exit 2
fi

uuid_pattern='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
for value in "$DRIVER_ID" "$TRIP_ID" "$REQUEST_ID_A" "$REQUEST_ID_B"; do
  if [[ ! "$value" =~ $uuid_pattern ]]; then
    echo "Os IDs de concorrência devem ser UUID válidos."
    exit 2
  fi
done

if [[ "$REQUEST_ID_A" == "$REQUEST_ID_B" ]]; then
  echo "Os dois pedidos devem ter IDs diferentes."
  exit 2
fi

ready=$(
  psql "$CONNECTION_URL" -XAt -v ON_ERROR_STOP=1 -c "
    select case when
      (select available_seats = 1 from public.trips where id = '$TRIP_ID'::uuid)
      and (
        select count(*) = 2
        from public.trip_requests
        where id in ('$REQUEST_ID_A'::uuid, '$REQUEST_ID_B'::uuid)
          and trip_id = '$TRIP_ID'::uuid
          and status = 'pendente'
          and seats_requested = 1
      )
      then 'ready' else 'invalid' end;
  "
)
if [[ "$ready" != "ready" ]]; then
  echo "Precondição inválida: a viagem deve ter um lugar e dois pedidos pendentes de um lugar."
  exit 2
fi

OUTPUT_A=$(mktemp)
OUTPUT_B=$(mktemp)
trap 'rm -f "$OUTPUT_A" "$OUTPUT_B"' EXIT

psql "$CONNECTION_URL" -v ON_ERROR_STOP=1 \
  -c "set request.jwt.claim.sub = '$DRIVER_ID'; set role authenticated; select public.accept_trip_request('$REQUEST_ID_A'::uuid);" \
  >"$OUTPUT_A" 2>&1 &
PID_A=$!
psql "$CONNECTION_URL" -v ON_ERROR_STOP=1 \
  -c "set request.jwt.claim.sub = '$DRIVER_ID'; set role authenticated; select public.accept_trip_request('$REQUEST_ID_B'::uuid);" \
  >"$OUTPUT_B" 2>&1 &
PID_B=$!

set +e
wait "$PID_A"
STATUS_A=$?
wait "$PID_B"
STATUS_B=$?
set -e

if { [[ "$STATUS_A" -eq 0 ]] && [[ "$STATUS_B" -eq 0 ]]; } \
  || { [[ "$STATUS_A" -ne 0 ]] && [[ "$STATUS_B" -ne 0 ]]; }; then
  echo "FALHOU: esperava exactamente uma aceitação bem-sucedida."
  exit 1
fi

state=$(
  psql "$CONNECTION_URL" -XAt -v ON_ERROR_STOP=1 -c "
    select t.available_seats::text || ':' || (
      select count(*)::text from public.trip_requests r
      where r.id in ('$REQUEST_ID_A'::uuid, '$REQUEST_ID_B'::uuid)
        and r.status = 'aceite'
    )
    from public.trips t
    where t.id = '$TRIP_ID'::uuid;
  "
)
if [[ "$state" != "0:1" ]]; then
  echo "FALHOU: estado final inesperado (lugares_disponíveis:pedidos_aceites=$state)."
  exit 1
fi

echo "PASSOU: exactamente um dos dois pedidos simultâneos ocupou o último lugar."
