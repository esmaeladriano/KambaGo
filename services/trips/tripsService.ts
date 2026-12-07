import { getSupabaseClient } from '../supabase/client';
import { useAuthStore } from '../../store/useAuthStore';
import {
  demoAcceptTripRequest,
  demoCancelAcceptedRequest,
  demoCancelMyTripRequest,
  demoCancelTrip,
  demoCompleteTrip,
  demoCreateTrip,
  demoFetchAcceptedTripVehicle,
  demoFetchActiveRoutes,
  demoFetchAvailableTrips,
  demoFetchDriverTripPassengers,
  demoFetchDriverTrips,
  demoFetchMyTripRequests,
  demoFetchPaidEarnings,
  demoFetchPendingDriverPayments,
  demoMarkBoarded,
  demoMarkNoShow,
  demoMarkPaymentPaid,
  demoOpenBoarding,
  demoRejectTripRequest,
  demoRequestSharedTrip,
  demoSetDriverAvailability,
  demoSetTripEnRoute,
  demoStartTrip,
} from '../demo/demoService';

export interface ActiveRoute {
  id: string;
  code: string;
  origin_name: string;
  destination_name: string;
}

export interface AvailableTrip {
  id: string;
  route_id: string;
  origin_name: string;
  destination_name: string;
  departure_at: string;
  available_seats: number;
  total_estimated_kz: number;
  price_per_seat_kz: number;
  status: string;
  driver_name: string | null;
  vehicle_brand: string | null;
}

export interface TripSearchParams {
  routeId: string;
  departureFrom: string;
  departureTo: string;
}

export function getLocalDayRange(dateText: string): {
  from: string;
  to: string;
} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const from = new Date(year, month - 1, day);
  if (
    from.getFullYear() !== year ||
    from.getMonth() !== month - 1 ||
    from.getDate() !== day
  ) {
    return null;
  }

  const to = new Date(from);
  to.setDate(to.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function parseLocalDateTime(dateText: string, timeText: string): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeText);
  if (!dateMatch || !timeMatch) return null;

  const [, yearText, monthText, dayText] = dateMatch;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const departure = new Date(year, month - 1, day, hour, minute);
  if (
    departure.getFullYear() !== year ||
    departure.getMonth() !== month - 1 ||
    departure.getDate() !== day ||
    departure.getHours() !== hour ||
    departure.getMinutes() !== minute
  ) {
    return null;
  }
  return departure.toISOString();
}

export function formatLocalDateInput(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function fetchActiveRoutes(): Promise<{
  ok: boolean;
  routes: ActiveRoute[];
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchActiveRoutes();
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, routes: [], message: 'Supabase não configurado.' };
  }

  const { data, error } = await supabase
    .from('routes')
    .select('id,code,origin_name,destination_name')
    .eq('is_active', true)
    .order('origin_name', { ascending: true });

  if (error) return { ok: false, routes: [], message: error.message };
  return { ok: true, routes: (data ?? []) as ActiveRoute[] };
}

interface DiscoverAvailableTripRow {
  trip_id: string;
  route_id: string;
  origin_name: string;
  destination_name: string;
  departure_at: string;
  available_seats: number;
  total_estimated_kz: number;
  price_per_seat_kz: number;
  status: string;
  driver_name: string | null;
  vehicle_brand: string | null;
}

export async function fetchAvailableTrips(
  params: TripSearchParams
): Promise<{
  ok: boolean;
  trips: AvailableTrip[];
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchAvailableTrips(params);
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, trips: [], message: 'Supabase não configurado.' };
  }
  if (!params.routeId || !params.departureFrom || !params.departureTo) {
    return { ok: false, trips: [], message: 'Corredor e data de partida são obrigatórios.' };
  }

  const { data, error } = await supabase.rpc('discover_available_trips', {
    p_route_id: params.routeId,
    p_departure_from: params.departureFrom,
    p_departure_to: params.departureTo,
  });

  if (error) return { ok: false, trips: [], message: error.message };
  return {
    ok: true,
    trips: ((data ?? []) as DiscoverAvailableTripRow[]).map((trip) => ({
      id: trip.trip_id,
      route_id: trip.route_id,
      origin_name: trip.origin_name,
      destination_name: trip.destination_name,
      departure_at: trip.departure_at,
      available_seats: trip.available_seats,
      total_estimated_kz: trip.total_estimated_kz,
      price_per_seat_kz: trip.price_per_seat_kz,
      status: trip.status,
      driver_name: trip.driver_name,
      vehicle_brand: trip.vehicle_brand,
    })),
  };
}

export async function requestSharedTrip(
  tripId: string,
  destinationName: string,
  seatsRequested = 1
): Promise<{ ok: boolean; message: string }> {
  if (useAuthStore.getState().isDemoMode) {
    return demoRequestSharedTrip(tripId, destinationName, seatsRequested);
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, message: 'Supabase não configurado.' };

  const { error } = await supabase.rpc('request_shared_trip', {
    p_trip_id: tripId,
    p_destination_name: destinationName,
    p_seats_requested: seatsRequested,
  });
  return error
    ? { ok: false, message: error.message }
    : { ok: true, message: 'Solicitação enviada ao motorista.' };
}

export async function setDriverAvailability(
  available: boolean
): Promise<{ ok: boolean; message: string }> {
  if (useAuthStore.getState().isDemoMode) {
    return demoSetDriverAvailability(available);
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, message: 'Supabase não configurado.' };
  const { error } = await supabase.rpc('set_driver_availability', {
    p_available: available,
  });
  return error
    ? { ok: false, message: error.message }
    : {
        ok: true,
        message: available ? 'Disponibilidade activada.' : 'Disponibilidade desactivada.',
      };
}

export async function createTrip(
  routeId: string,
  departureAt: string,
  totalFareKz: number,
  seats: number
): Promise<{ ok: boolean; message: string }> {
  if (useAuthStore.getState().isDemoMode) {
    return demoCreateTrip(routeId, departureAt, totalFareKz, seats);
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, message: 'Supabase não configurado.' };
  if (!routeId || !departureAt) {
    return { ok: false, message: 'Corredor e horário de partida são obrigatórios.' };
  }
  if (!Number.isSafeInteger(totalFareKz) || totalFareKz <= 0) {
    return { ok: false, message: 'O preço total deve ser um valor inteiro positivo.' };
  }
  if (!Number.isSafeInteger(seats) || seats < 1) {
    return { ok: false, message: 'O número de lugares deve ser um inteiro positivo.' };
  }

  const { error } = await supabase.rpc('create_trip', {
    p_route_id: routeId,
    p_departure_at: departureAt,
    total_fare_kz: totalFareKz,
    seats,
  });
  return error
    ? { ok: false, message: error.message }
    : { ok: true, message: 'Viagem criada.' };
}

export interface DriverTripRow {
  id: string;
  route_id: string | null;
  status: string;
  origin_name: string;
  destination_name: string;
  departure_at: string;
  total_estimated_kz: number;
  available_seats: number;
  published_seats: number;
}

export async function fetchDriverTrips(): Promise<{
  ok: boolean;
  trips: DriverTripRow[];
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchDriverTrips();
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, trips: [], message: 'Supabase não configurado.' };
  const { data, error } = await supabase
    .from('trips')
    .select('id,route_id,status,origin_name,destination_name,departure_at,total_estimated_kz,available_seats,published_seats')
    .order('departure_at', { ascending: true });
  if (error) return { ok: false, trips: [], message: error.message };
  return { ok: true, trips: (data ?? []) as DriverTripRow[] };
}

export interface TripPassengerRow {
  id: string;
  trip_id: string;
  passenger_id: string;
  seats: number;
  individual_fare_kz: number;
  status: string;
  boarded_at: string | null;
}

export interface AcceptedTripVehicle {
  vehicle_plate: string;
  vehicle_brand: string;
  vehicle_model: string | null;
  driver_name: string;
}

export async function fetchAcceptedTripVehicle(
  tripId: string
): Promise<{
  ok: boolean;
  vehicle: AcceptedTripVehicle | null;
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchAcceptedTripVehicle(tripId);
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, vehicle: null, message: 'Supabase não configurado.' };
  }
  const { data, error } = await supabase.rpc('get_accepted_trip_vehicle', {
    p_trip_id: tripId,
  });
  if (error) return { ok: false, vehicle: null, message: error.message };
  const vehicle = (data ?? [])[0] as AcceptedTripVehicle | undefined;
  return vehicle
    ? { ok: true, vehicle }
    : { ok: false, vehicle: null, message: 'Detalhes do veículo ainda não estão disponíveis.' };
}

export async function fetchDriverTripPassengers(
  tripIds: string[]
): Promise<{
  ok: boolean;
  passengers: TripPassengerRow[];
  message?: string;
}> {
  if (tripIds.length === 0) return { ok: true, passengers: [] };
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchDriverTripPassengers(tripIds);
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, passengers: [], message: 'Supabase não configurado.' };
  }
  const { data, error } = await supabase
    .from('trip_passengers')
    .select('id,trip_id,passenger_id,seats,individual_fare_kz,status,boarded_at')
    .in('trip_id', tripIds)
    .order('trip_id', { ascending: true });
  if (error) return { ok: false, passengers: [], message: error.message };
  return { ok: true, passengers: (data ?? []) as TripPassengerRow[] };
}

async function callTripRpc(
  rpc: string,
  parameters: Record<string, string>,
  successMessage: string
): Promise<{ ok: boolean; message: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, message: 'Supabase não configurado.' };
  const { error } = await supabase.rpc(rpc, parameters);
  return error
    ? { ok: false, message: error.message }
    : { ok: true, message: successMessage };
}

export function startTrip(tripId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoStartTrip(tripId));
  return callTripRpc('start_trip', { p_trip_id: tripId }, 'Viagem iniciada.');
}

export function setTripEnRoute(tripId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoSetTripEnRoute(tripId));
  return callTripRpc('set_trip_en_route', { p_trip_id: tripId }, 'Viagem marcada como a caminho.');
}

export function openBoarding(tripId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoOpenBoarding(tripId));
  return callTripRpc('open_boarding', { p_trip_id: tripId }, 'Embarque aberto.');
}

export function markPassengerBoarded(tripId: string, passengerId: string) {
  if (useAuthStore.getState().isDemoMode) {
    return Promise.resolve(demoMarkBoarded(tripId, passengerId));
  }
  return callTripRpc(
    'mark_boarded',
    { p_trip_id: tripId, p_passenger_id: passengerId },
    'Embarque registado.'
  );
}

export function markPassengerNoShow(tripId: string, passengerId: string) {
  if (useAuthStore.getState().isDemoMode) {
    return Promise.resolve(demoMarkNoShow(tripId, passengerId));
  }
  return callTripRpc(
    'mark_no_show',
    { p_trip_id: tripId, p_passenger_id: passengerId },
    'Ausência registada.'
  );
}

export function completeTrip(tripId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoCompleteTrip(tripId));
  return callTripRpc('complete_trip', { p_trip_id: tripId }, 'Viagem concluída.');
}

export async function cancelTrip(
  tripId: string,
  reason: string
): Promise<{ ok: boolean; message: string }> {
  if (useAuthStore.getState().isDemoMode) {
    return demoCancelTrip(tripId, reason);
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, message: 'Supabase não configurado.' };
  if (!reason.trim()) return { ok: false, message: 'Indique o motivo do cancelamento.' };
  const { error } = await supabase.rpc('cancel_trip', {
    p_trip_id: tripId,
    p_reason: reason.trim(),
  });
  return error
    ? { ok: false, message: error.message }
    : { ok: true, message: 'Viagem cancelada.' };
}

export function acceptTripRequest(requestId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoAcceptTripRequest(requestId));
  return callTripRpc(
    'accept_trip_request',
    { p_request_id: requestId },
    'Pedido aceite.'
  );
}

export function rejectTripRequest(requestId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoRejectTripRequest(requestId));
  return callTripRpc(
    'reject_trip_request',
    { p_request_id: requestId },
    'Pedido rejeitado.'
  );
}

export function cancelMyTripRequest(requestId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoCancelMyTripRequest(requestId));
  return callTripRpc(
    'cancel_my_trip_request',
    { p_request_id: requestId },
    'Pedido cancelado.'
  );
}

export function cancelAcceptedRequest(requestId: string) {
  if (useAuthStore.getState().isDemoMode) return Promise.resolve(demoCancelAcceptedRequest(requestId));
  return callTripRpc(
    'cancel_accepted_request',
    { p_request_id: requestId },
    'Reserva cancelada e lugares libertados.'
  );
}

export interface TripRequestRow {
  id: string;
  trip_id: string;
  passenger_id: string;
  status: string;
  seats_requested: number;
  destination_name: string | null;
  origin_name: string | null;
  estimated_fare_kz: number | null;
  price_per_seat_kz: number;
  created_at: string;
}

export async function fetchMyTripRequests(): Promise<{
  ok: boolean;
  requests: TripRequestRow[];
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchMyTripRequests();
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, requests: [], message: 'Supabase não configurado.' };
  }
  const { data, error } = await supabase
    .from('trip_requests')
    .select('id,trip_id,passenger_id,status,seats_requested,destination_name,origin_name,estimated_fare_kz,price_per_seat_kz,created_at')
    .order('created_at', { ascending: false });
  if (error) return { ok: false, requests: [], message: error.message };
  return { ok: true, requests: (data ?? []) as TripRequestRow[] };
}

export interface PaidEarnings {
  totalKz: number;
  paymentsCount: number;
  pendingCount: number;
}

export function parsePostgresBigint(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) ? value : null;
  }
  if (typeof value !== 'string' || !/^-?\d+$/.test(value)) {
    return null;
  }

  const parsed = BigInt(value);
  if (
    parsed > BigInt(Number.MAX_SAFE_INTEGER) ||
    parsed < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    return null;
  }
  return Number(parsed);
}

const EMPTY_EARNINGS: PaidEarnings = {
  totalKz: 0,
  paymentsCount: 0,
  pendingCount: 0,
};

export async function fetchPaidEarnings(): Promise<{
  ok: boolean;
  earnings: PaidEarnings;
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchPaidEarnings();
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, earnings: EMPTY_EARNINGS, message: 'Supabase não configurado.' };
  }
  const { data, error } = await supabase.rpc('fetch_driver_earnings');
  if (error) return { ok: false, earnings: EMPTY_EARNINGS, message: error.message };

  const row = (data ?? [])[0] as {
    total_kz: unknown;
    payments_count: unknown;
    pending_count: unknown;
  } | undefined;
  if (!row) {
    return { ok: false, earnings: EMPTY_EARNINGS, message: 'A resposta de ganhos está vazia.' };
  }

  const totalKz = parsePostgresBigint(row.total_kz);
  const paymentsCount = parsePostgresBigint(row.payments_count);
  const pendingCount = parsePostgresBigint(row.pending_count);
  if (totalKz === null || paymentsCount === null || pendingCount === null) {
    return {
      ok: false,
      earnings: EMPTY_EARNINGS,
      message: 'A resposta de ganhos contém valores inválidos ou fora do intervalo seguro.',
    };
  }
  return { ok: true, earnings: { totalKz, paymentsCount, pendingCount } };
}

export interface DriverPaymentRow {
  id: string;
  trip_id: string;
  passenger_id: string;
  amount_kz: number;
  status: string;
  created_at: string;
}

export async function fetchPendingDriverPayments(): Promise<{
  ok: boolean;
  payments: DriverPaymentRow[];
  message?: string;
}> {
  if (useAuthStore.getState().isDemoMode) {
    return demoFetchPendingDriverPayments();
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, payments: [], message: 'Supabase não configurado.' };
  }
  const { data, error } = await supabase
    .from('payments')
    .select('id,trip_id,passenger_id,amount_kz,status,created_at')
    .eq('status', 'pendente')
    .eq('method', 'dinheiro')
    .eq('is_legacy_duplicate', false)
    .order('created_at', { ascending: false });
  if (error) return { ok: false, payments: [], message: error.message };
  return { ok: true, payments: (data ?? []) as DriverPaymentRow[] };
}

export function markPaymentPaid(paymentId: string) {
  if (useAuthStore.getState().isDemoMode) {
    return Promise.resolve(demoMarkPaymentPaid(paymentId));
  }
  return callTripRpc(
    'mark_payment_paid',
    { p_payment_id: paymentId },
    'Pagamento confirmado como pago.'
  );
}
