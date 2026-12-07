import { LUANDA_CORRIDOR_PRESETS, roundToKambaGoStep } from '../../constants/luandaCorridors';
import { ptAO } from '../../locales/pt-AO';
import type {
  AccountStatus,
  AuthActionResult,
  EmailVerifyPayload,
  LoginPayload,
  RegisterPayload,
  UserProfile,
} from '../../types/auth';
import { resolveStatusAfterEmailVerification } from '../../utils/accountState';
import { normalizeAngolanPhone } from '../../utils/validation';
import type {
  AdminStats,
  AdminTrip,
  AdminUser,
  PendingDriver,
  PendingVehicle,
} from '../admin/adminService';
import type { AppNotification } from '../notifications/notificationsService';
import type {
  AcceptedTripVehicle,
  ActiveRoute,
  AvailableTrip,
  DriverPaymentRow,
  DriverTripRow,
  PaidEarnings,
  TripPassengerRow,
  TripRequestRow,
  TripSearchParams,
} from '../trips/tripsService';

export const DEMO_OTP_CODE = '123456';

interface DemoAccountRecord {
  profile: UserProfile;
  password: string;
  driverReviewStatus: string;
  verificationCode: string;
}

interface DemoVehicleRecord {
  id: string;
  driver_id: string;
  plate: string;
  brand: string;
  model: string | null;
  legal_capacity: number;
  is_verified: boolean;
}

interface DemoTripRecord extends DriverTripRow {
  driver_id: string;
}

interface DemoPaymentRecord extends DriverPaymentRow {
  driver_id: string;
  method: string;
  is_legacy_duplicate: boolean;
}

interface DemoState {
  currentUserId: string | null;
  lastRecoveryEmail: string | null;
  accounts: DemoAccountRecord[];
  vehicles: DemoVehicleRecord[];
  routes: ActiveRoute[];
  trips: DemoTripRecord[];
  tripRequests: TripRequestRow[];
  tripPassengers: TripPassengerRow[];
  payments: DemoPaymentRecord[];
  notifications: Array<AppNotification & { user_id: string }>;
}

function futureIso(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function buildInitialDemoState(): DemoState {
  const now = new Date().toISOString();
  const basePrefs = {
    avatarPath: null,
    avatarSignedUrl: null,
    dataSaverEnabled: false,
    inttRegistrationNumber: null,
    inttVerificationStatus:
      'pendente_confirmacao' as UserProfile['inttVerificationStatus'],
    consentTermsAt: now,
    consentPrivacyAt: now,
    expoPushToken: null,
    createdAt: now,
    updatedAt: now,
  };

  return {
    currentUserId: null,
    lastRecoveryEmail: null,
    accounts: [
      {
        profile: {
          ...basePrefs,
          id: 'demo-passenger-1',
          fullName: 'Joana Mateus',
          phone: '+244923111222',
          email: 'passageiro@kambago.ao',
          role: 'passenger',
          accountStatus: 'ativa',
          phoneVerified: false,
          emailVerified: true,
          isAvailable: false,
        },
        password: 'Password123',
        driverReviewStatus: 'nao_aplicavel',
        verificationCode: DEMO_OTP_CODE,
      },
      {
        profile: {
          ...basePrefs,
          id: 'demo-driver-1',
          fullName: 'Carlos António',
          phone: '+244923444555',
          email: 'motorista@kambago.ao',
          role: 'driver',
          accountStatus: 'ativa',
          phoneVerified: true,
          emailVerified: true,
          isAvailable: true,
          inttRegistrationNumber: 'INTT-LD-2026-041',
        },
        password: 'Password123',
        driverReviewStatus: 'aprovado',
        verificationCode: DEMO_OTP_CODE,
      },
      {
        profile: {
          ...basePrefs,
          id: 'demo-driver-2',
          fullName: 'Hélder Baptista',
          phone: '+244924777888',
          email: 'motorista.pendente@kambago.ao',
          role: 'driver',
          accountStatus: 'pendente',
          phoneVerified: false,
          emailVerified: true,
          isAvailable: false,
        },
        password: 'Password123',
        driverReviewStatus: 'pendente',
        verificationCode: DEMO_OTP_CODE,
      },
      {
        profile: {
          ...basePrefs,
          id: 'demo-admin-1',
          fullName: 'Equipa Operações Luanda',
          phone: '+244923000111',
          email: 'admin@kambago.ao',
          role: 'admin',
          accountStatus: 'ativa',
          phoneVerified: true,
          emailVerified: true,
          isAvailable: false,
        },
        password: 'Password123',
        driverReviewStatus: 'nao_aplicavel',
        verificationCode: DEMO_OTP_CODE,
      },
      {
        profile: {
          ...basePrefs,
          id: 'demo-suspended-1',
          fullName: 'Conta Suspensa Exemplo',
          phone: '+244923999000',
          email: 'suspenso@kambago.ao',
          role: 'passenger',
          accountStatus: 'suspensa',
          phoneVerified: false,
          emailVerified: true,
          isAvailable: false,
        },
        password: 'Password123',
        driverReviewStatus: 'nao_aplicavel',
        verificationCode: DEMO_OTP_CODE,
      },
    ],
    vehicles: [
      {
        id: 'veh-demo-1',
        driver_id: 'demo-driver-1',
        plate: 'LD-45-78-AO',
        brand: 'Toyota',
        model: 'Corolla Sedan',
        legal_capacity: 4,
        is_verified: true,
      },
      {
        id: 'veh-demo-2',
        driver_id: 'demo-driver-2',
        plate: 'LD-34-56-AO',
        brand: 'Hyundai',
        model: 'Accent',
        legal_capacity: 4,
        is_verified: false,
      },
    ],
    routes: LUANDA_CORRIDOR_PRESETS.map((preset) => ({
      id: preset.id,
      code: preset.code,
      origin_name: preset.originName,
      destination_name: preset.destinationName,
    })),
    trips: [
      {
        id: 'trip-demo-zango-1',
        route_id: 'corridor-zango-mutamba',
        driver_id: 'demo-driver-1',
        status: 'solicitada',
        origin_name: 'Zango',
        destination_name: 'Mutamba',
        departure_at: futureIso(2),
        total_estimated_kz: 4000,
        available_seats: 3,
        published_seats: 4,
      },
      {
        id: 'trip-demo-talatona-1',
        route_id: 'corridor-talatona-mutamba',
        driver_id: 'demo-driver-1',
        status: 'aceite',
        origin_name: 'Talatona',
        destination_name: 'Mutamba',
        departure_at: futureIso(4),
        total_estimated_kz: 3000,
        available_seats: 2,
        published_seats: 4,
      },
      {
        id: 'trip-demo-kilamba-1',
        route_id: 'corridor-kilamba-maianga',
        driver_id: 'demo-driver-1',
        status: 'solicitada',
        origin_name: 'Kilamba',
        destination_name: 'Maianga',
        departure_at: futureIso(6),
        total_estimated_kz: 3400,
        available_seats: 4,
        published_seats: 4,
      },
      {
        id: 'trip-demo-viana-1',
        route_id: 'corridor-viana-mutamba',
        driver_id: 'demo-driver-1',
        status: 'concluida',
        origin_name: 'Viana',
        destination_name: 'Mutamba',
        departure_at: futureIso(-18),
        total_estimated_kz: 3200,
        available_seats: 1,
        published_seats: 4,
      },
    ],
    tripRequests: [
      {
        id: 'req-demo-1',
        trip_id: 'trip-demo-talatona-1',
        passenger_id: 'demo-passenger-1',
        status: 'aceite',
        seats_requested: 2,
        origin_name: 'Talatona',
        destination_name: 'Mutamba',
        price_per_seat_kz: 750,
        estimated_fare_kz: 1500,
        created_at: futureIso(-1),
      },
      {
        id: 'req-demo-2',
        trip_id: 'trip-demo-zango-1',
        passenger_id: 'demo-passenger-1',
        status: 'pendente',
        seats_requested: 1,
        origin_name: 'Zango',
        destination_name: 'Mutamba',
        price_per_seat_kz: 1000,
        estimated_fare_kz: 1000,
        created_at: futureIso(-0.5),
      },
    ],
    tripPassengers: [
      {
        id: 'tp-demo-1',
        trip_id: 'trip-demo-talatona-1',
        passenger_id: 'demo-passenger-1',
        seats: 2,
        individual_fare_kz: 1500,
        status: 'aceite',
        boarded_at: null,
      },
      {
        id: 'tp-demo-hist-1',
        trip_id: 'trip-demo-viana-1',
        passenger_id: 'demo-passenger-1',
        seats: 2,
        individual_fare_kz: 1600,
        status: 'embarcado',
        boarded_at: futureIso(-18),
      },
    ],
    payments: [
      {
        id: 'pay-demo-paid-1',
        trip_id: 'trip-demo-viana-1',
        driver_id: 'demo-driver-1',
        passenger_id: 'demo-passenger-1',
        amount_kz: 1600,
        status: 'pago',
        method: 'dinheiro',
        is_legacy_duplicate: false,
        created_at: futureIso(-17),
      },
      {
        id: 'pay-demo-pend-1',
        trip_id: 'trip-demo-viana-1',
        driver_id: 'demo-driver-1',
        passenger_id: 'demo-suspended-1',
        amount_kz: 800,
        status: 'pendente',
        method: 'dinheiro',
        is_legacy_duplicate: false,
        created_at: futureIso(-16),
      },
    ],
    notifications: [
      {
        id: 'notif-demo-1',
        user_id: 'demo-passenger-1',
        title: 'Reserva confirmada em Talatona → Mutamba',
        body: 'O motorista Carlos António aceitou 2 lugar(es) por 1.500 Kz. Viatura Toyota Corolla · LD-45-78-AO.',
        type: 'request_accepted',
        is_read: false,
        created_at: futureIso(-1),
      },
      {
        id: 'notif-demo-2',
        user_id: 'demo-driver-1',
        title: 'Novo pedido no corredor Zango → Mutamba',
        body: 'Um passageiro solicitou 1 lugar (1.000 Kz). Revê os pedidos pendentes no painel.',
        type: 'trip_request',
        is_read: false,
        created_at: futureIso(-0.5),
      },
    ],
  };
}

const DEMO_STORAGE_KEY = 'kambago_demo_state_v1';

function hasBrowserStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function loadDemoState(): DemoState {
  const initial = buildInitialDemoState();
  if (!hasBrowserStorage()) return initial;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.routes)) {
      return initial;
    }
    return {
      ...initial,
      ...parsed,
    };
  } catch {
    return initial;
  }
}

function persistDemoState(): void {
  if (!hasBrowserStorage()) return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

let state: DemoState = loadDemoState();

export function resetDemoState(): void {
  state = buildInitialDemoState();
  persistDemoState();
}

export function getDemoCurrentProfileSync(): UserProfile | null {
  const account = findCurrentAccount();
  return account ? { ...account.profile } : null;
}

function findCurrentAccount(): DemoAccountRecord | null {
  if (!state.currentUserId) return null;
  return state.accounts.find((a) => a.profile.id === state.currentUserId) ?? null;
}

function pushNotification(userId: string, title: string, body: string, type: string): void {
  state.notifications.unshift({
    id: `notif-demo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    user_id: userId,
    title,
    body,
    type,
    is_read: false,
    created_at: new Date().toISOString(),
  });
}

export function demoQuickSwitchProfile(role: 'passenger' | 'driver' | 'admin'): UserProfile | null {
  const emailByRole: Record<typeof role, string> = {
    passenger: 'passageiro@kambago.ao',
    driver: 'motorista@kambago.ao',
    admin: 'admin@kambago.ao',
  };
  const account = state.accounts.find((a) => a.profile.email === emailByRole[role]);
  if (!account) return null;
  state.currentUserId = account.profile.id;
  persistDemoState();
  return account.profile;
}

export function demoRegisterUser(
  payload: RegisterPayload
): AuthActionResult<{ userId: string }> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const normalizedPhone = normalizeAngolanPhone(payload.phone);

  if (!/^\+2449\d{8}$/.test(normalizedPhone)) {
    return { ok: false, status: 'validation_error', message: ptAO.validation.phoneInvalid };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, status: 'validation_error', message: ptAO.validation.emailInvalid };
  }
  if (!payload.acceptedLegalTerms) {
    return { ok: false, status: 'validation_error', message: ptAO.validation.required };
  }

  const existing = state.accounts.find((a) => a.profile.email === normalizedEmail);
  if (existing) {
    return {
      ok: false,
      status: 'error',
      message: ptAO.auth.feedback.emailAlreadyRegistered,
      requiresEmailVerification: true,
    };
  }

  const now = new Date().toISOString();
  const userId = `demo-user-${state.accounts.length + 1}`;
  state.accounts.push({
    profile: {
      id: userId,
      fullName: payload.fullName.trim(),
      phone: normalizedPhone,
      email: normalizedEmail,
      role: payload.role,
      accountStatus: 'pendente',
      phoneVerified: false,
      emailVerified: false,
      avatarPath: null,
      avatarSignedUrl: null,
      dataSaverEnabled: false,
      isAvailable: false,
      inttRegistrationNumber: null,
      inttVerificationStatus: 'pendente_confirmacao',
      consentTermsAt: now,
      consentPrivacyAt: now,
      expoPushToken: null,
      createdAt: now,
      updatedAt: now,
    },
    password: payload.password,
    driverReviewStatus: payload.role === 'driver' ? 'pendente' : 'nao_aplicavel',
    verificationCode: DEMO_OTP_CODE,
  });

  if (payload.role === 'driver') {
    state.vehicles.push({
      id: `veh-demo-${state.vehicles.length + 1}`,
      driver_id: userId,
      plate: `LD-${10 + state.vehicles.length}-90-AO`,
      brand: 'Kia',
      model: 'Rio',
      legal_capacity: 4,
      is_verified: false,
    });
  }

  persistDemoState();

  return {
    ok: true,
    status: 'success',
    message: `${ptAO.auth.feedback.registerSuccess} (Demo: usa o código ${DEMO_OTP_CODE})`,
    data: { userId },
  };
}

export function demoVerifyEmailCode(
  payload: EmailVerifyPayload
): AuthActionResult<UserProfile> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const account = state.accounts.find((a) => a.profile.email === normalizedEmail);
  if (!account) {
    return { ok: false, status: 'error', message: 'Conta não encontrada para este e-mail.' };
  }
  if (payload.code.trim() !== account.verificationCode) {
    return {
      ok: false,
      status: 'error',
      message: `Código inválido ou expirado. Em Modo Demonstração usa ${DEMO_OTP_CODE}.`,
    };
  }

  const nextStatus = resolveStatusAfterEmailVerification(
    account.profile.accountStatus,
    account.profile.role
  );
  account.profile = {
    ...account.profile,
    emailVerified: true,
    accountStatus: nextStatus,
    updatedAt: new Date().toISOString(),
  };
  state.currentUserId = account.profile.id;
  persistDemoState();

  const message =
    account.profile.accountStatus === 'suspensa'
      ? ptAO.auth.feedback.emailVerifyAccountSuspended
      : account.profile.role === 'driver' && account.profile.accountStatus === 'pendente'
        ? ptAO.auth.feedback.emailVerifySuccessDriverPending
        : ptAO.auth.feedback.emailVerifySuccessPassengerActive;

  return {
    ok: true,
    status: 'success',
    message,
    data: account.profile,
  };
}

export function demoResendEmailCode(email: string): AuthActionResult {
  const normalizedEmail = email.trim().toLowerCase();
  const account = state.accounts.find((a) => a.profile.email === normalizedEmail);
  if (!account) {
    return { ok: false, status: 'error', message: 'E-mail não encontrado.' };
  }
  account.verificationCode = DEMO_OTP_CODE;
  persistDemoState();
  return {
    ok: true,
    status: 'success',
    message: `${ptAO.auth.feedback.emailCodeResent} (Demo: ${DEMO_OTP_CODE})`,
  };
}

export function demoLoginUser(payload: LoginPayload): AuthActionResult<UserProfile> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, status: 'validation_error', message: ptAO.validation.emailInvalid };
  }

  const account = state.accounts.find((a) => a.profile.email === normalizedEmail);
  if (!account || account.password !== payload.password) {
    return {
      ok: false,
      status: 'error',
      message: 'Credenciais inválidas. Verifica o teu e-mail e palavra-passe.',
    };
  }

  if (!account.profile.emailVerified) {
    return {
      ok: false,
      status: 'error',
      message: ptAO.auth.feedback.loginEmailNotConfirmed,
      data: account.profile,
      requiresEmailVerification: true,
    };
  }

  state.currentUserId = account.profile.id;
  persistDemoState();
  return {
    ok: true,
    status: 'success',
    message: ptAO.auth.feedback.loginSuccess,
    data: account.profile,
  };
}

export function demoRequestPasswordReset(email: string): AuthActionResult<{ resetUrl: string }> {
  const trimmedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { ok: false, status: 'validation_error', message: ptAO.validation.emailInvalid };
  }
  state.lastRecoveryEmail = trimmedEmail;
  persistDemoState();
  const resetPath = `/reset-password?code=demo-recovery&type=recovery&email=${encodeURIComponent(trimmedEmail)}`;
  return {
    ok: true,
    status: 'success',
    message: ptAO.auth.feedback.forgotSent,
    data: { resetUrl: resetPath },
  };
}

export function demoUpdateRecoveredPassword(
  email: string | undefined,
  newPassword: string
): AuthActionResult {
  const targetEmail = (email ?? state.lastRecoveryEmail ?? '').trim().toLowerCase();
  if (!targetEmail) {
    return { ok: false, status: 'error', message: 'Sessão de recuperação inválida.' };
  }
  const account = state.accounts.find((a) => a.profile.email === targetEmail);
  if (!account) {
    return { ok: false, status: 'error', message: 'Conta de demonstração não encontrada.' };
  }
  account.password = newPassword;
  state.lastRecoveryEmail = null;
  persistDemoState();
  return {
    ok: true,
    status: 'success',
    message: ptAO.auth.feedback.resetSuccess,
  };
}

export function demoFetchMyProfile(): AuthActionResult<UserProfile> {
  const account = findCurrentAccount();
  if (!account) {
    return { ok: false, status: 'error', message: ptAO.auth.feedback.unauthenticatedBody };
  }
  return { ok: true, status: 'success', message: 'OK', data: account.profile };
}

export function demoUpdateProfilePreferences(
  userId: string,
  updates: { fullName: string; dataSaverEnabled: boolean; inttRegistrationNumber?: string }
): AuthActionResult<UserProfile> {
  const account = state.accounts.find((a) => a.profile.id === userId);
  if (!account) {
    return { ok: false, status: 'error', message: ptAO.auth.feedback.unauthenticatedBody };
  }
  account.profile = {
    ...account.profile,
    fullName: updates.fullName,
    dataSaverEnabled: updates.dataSaverEnabled,
    inttRegistrationNumber: updates.inttRegistrationNumber || null,
    updatedAt: new Date().toISOString(),
  };
  persistDemoState();
  return { ok: true, status: 'success', message: ptAO.common.save, data: account.profile };
}

export function demoDeleteAccount(): AuthActionResult {
  const account = findCurrentAccount();
  if (!account) {
    return { ok: false, status: 'error', message: ptAO.auth.feedback.unauthenticatedBody };
  }
  const hasTrips =
    state.trips.some((t) => t.driver_id === account.profile.id) ||
    state.tripPassengers.some((tp) => tp.passenger_id === account.profile.id) ||
    state.payments.some((p) => p.passenger_id === account.profile.id);
  if (hasTrips) {
    return { ok: false, status: 'error', message: ptAO.profile.deleteAccount.historyBlocked };
  }
  state.accounts = state.accounts.filter((a) => a.profile.id !== account.profile.id);
  state.currentUserId = null;
  persistDemoState();
  return { ok: true, status: 'success', message: ptAO.profile.deleteAccount.success };
}

export function demoSignOut(): void {
  state.currentUserId = null;
  persistDemoState();
}

export function demoFetchActiveRoutes(): { ok: boolean; routes: ActiveRoute[] } {
  return { ok: true, routes: state.routes };
}

export function demoFetchAvailableTrips(params: TripSearchParams): {
  ok: boolean;
  trips: AvailableTrip[];
} {
  const fromMs = new Date(params.departureFrom).getTime();
  const toMs = new Date(params.departureTo).getTime();

  const trips = state.trips
    .filter((trip) => {
      if (trip.route_id !== params.routeId) return false;
      if (!['solicitada', 'aceite'].includes(trip.status)) return false;
      if (trip.available_seats <= 0) return false;
      const depMs = new Date(trip.departure_at).getTime();
      if (Number.isFinite(fromMs) && depMs < fromMs) return false;
      if (Number.isFinite(toMs) && depMs >= toMs) return false;
      const driver = state.accounts.find((a) => a.profile.id === trip.driver_id);
      const vehicle = state.vehicles.find((v) => v.driver_id === trip.driver_id && v.is_verified);
      return driver?.profile.accountStatus === 'ativa' && Boolean(vehicle);
    })
    .map((trip) => {
      const driver = state.accounts.find((a) => a.profile.id === trip.driver_id);
      const vehicle = state.vehicles.find((v) => v.driver_id === trip.driver_id && v.is_verified);
      return {
        id: trip.id,
        route_id: trip.route_id ?? params.routeId,
        origin_name: trip.origin_name,
        destination_name: trip.destination_name,
        departure_at: trip.departure_at,
        available_seats: trip.available_seats,
        total_estimated_kz: trip.total_estimated_kz,
        price_per_seat_kz: roundToKambaGoStep(trip.total_estimated_kz / trip.published_seats),
        status: trip.status,
        driver_name: driver?.profile.fullName ?? null,
        vehicle_brand: vehicle ? `${vehicle.brand}${vehicle.model ? ` ${vehicle.model}` : ''}` : null,
      };
    });

  return { ok: true, trips };
}

export function demoRequestSharedTrip(
  tripId: string,
  destinationName: string,
  seatsRequested = 1
): { ok: boolean; message: string } {
  const current = findCurrentAccount();
  if (!current || current.profile.role !== 'passenger' || current.profile.accountStatus !== 'ativa') {
    return { ok: false, message: 'Apenas passageiros ativos podem solicitar lugares.' };
  }
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip || !['solicitada', 'aceite'].includes(trip.status)) {
    return { ok: false, message: 'Viagem indisponível.' };
  }
  if (seatsRequested < 1 || seatsRequested > trip.available_seats) {
    return { ok: false, message: `Só existem ${trip.available_seats} lugar(es) disponível(is).` };
  }
  const duplicate = state.tripRequests.find(
    (r) =>
      r.trip_id === tripId &&
      r.passenger_id === current.profile.id &&
      ['pendente', 'aceite'].includes(r.status)
  );
  if (duplicate) {
    return { ok: false, message: 'Já tens um pedido ativo para esta viagem.' };
  }

  const pricePerSeat = roundToKambaGoStep(trip.total_estimated_kz / trip.published_seats);
  state.tripRequests.unshift({
    id: `req-demo-${Date.now()}`,
    trip_id: trip.id,
    passenger_id: current.profile.id,
    status: 'pendente',
    seats_requested: seatsRequested,
    origin_name: trip.origin_name,
    destination_name: destinationName || trip.destination_name,
    price_per_seat_kz: pricePerSeat,
    estimated_fare_kz: pricePerSeat * seatsRequested,
    created_at: new Date().toISOString(),
  });

  pushNotification(
    trip.driver_id,
    `Novo pedido em ${trip.origin_name} → ${trip.destination_name}`,
    `${current.profile.fullName} pediu ${seatsRequested} lugar(es).`,
    'trip_request'
  );

  persistDemoState();
  return { ok: true, message: 'Solicitação enviada ao motorista.' };
}

export function demoFetchMyTripRequests(): { ok: boolean; requests: TripRequestRow[] } {
  const current = findCurrentAccount();
  if (!current) return { ok: true, requests: [] };
  if (current.profile.role === 'driver') {
    const driverTripIds = new Set(
      state.trips.filter((t) => t.driver_id === current.profile.id).map((t) => t.id)
    );
    return {
      ok: true,
      requests: state.tripRequests.filter((r) => driverTripIds.has(r.trip_id)),
    };
  }
  return {
    ok: true,
    requests: state.tripRequests.filter((r) => r.passenger_id === current.profile.id),
  };
}

export function demoFetchAcceptedTripVehicle(tripId: string): {
  ok: boolean;
  vehicle: AcceptedTripVehicle | null;
  message?: string;
} {
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return { ok: false, vehicle: null, message: 'Viagem não encontrada.' };
  const driver = state.accounts.find((a) => a.profile.id === trip.driver_id);
  const vehicle = state.vehicles.find((v) => v.driver_id === trip.driver_id && v.is_verified);
  if (!driver || !vehicle) {
    return { ok: false, vehicle: null, message: 'Detalhes do veículo indisponíveis.' };
  }
  return {
    ok: true,
    vehicle: {
      driver_name: driver.profile.fullName,
      vehicle_brand: vehicle.brand,
      vehicle_model: vehicle.model,
      vehicle_plate: vehicle.plate,
    },
  };
}

export function demoCancelMyTripRequest(requestId: string): { ok: boolean; message: string } {
  const req = state.tripRequests.find((r) => r.id === requestId && r.status === 'pendente');
  if (!req) return { ok: false, message: 'Pedido não encontrado.' };
  req.status = 'cancelada';
  persistDemoState();
  return { ok: true, message: 'Pedido cancelado.' };
}

export function demoCancelAcceptedRequest(requestId: string): { ok: boolean; message: string } {
  const req = state.tripRequests.find((r) => r.id === requestId && r.status === 'aceite');
  if (!req) return { ok: false, message: 'Reserva aceite não encontrada.' };
  const trip = state.trips.find((t) => t.id === req.trip_id);
  if (!trip || !['solicitada', 'aceite'].includes(trip.status)) {
    return { ok: false, message: 'Só é possível cancelar antes de o motorista estar a caminho.' };
  }
  req.status = 'cancelada';
  trip.available_seats += req.seats_requested;
  state.tripPassengers = state.tripPassengers.filter(
    (tp) => !(tp.trip_id === trip.id && tp.passenger_id === req.passenger_id)
  );
  const stillHasReservations = state.tripPassengers.some(
    (tp) => tp.trip_id === trip.id && tp.status === 'aceite'
  );
  if (!stillHasReservations) {
    trip.status = 'solicitada';
  }
  persistDemoState();
  return { ok: true, message: 'Reserva cancelada e lugares libertados (sem taxa).' };
}

export function demoSetDriverAvailability(available: boolean): { ok: boolean; message: string } {
  const current = findCurrentAccount();
  if (!current || current.profile.role !== 'driver') {
    return { ok: false, message: 'Apenas motoristas podem alterar disponibilidade.' };
  }
  if (current.profile.accountStatus !== 'ativa') {
    return {
      ok: false,
      message: 'A conta de motorista só fica ativa após aprovação administrativa.',
    };
  }
  current.profile = { ...current.profile, isAvailable: available };
  persistDemoState();
  return {
    ok: true,
    message: available ? 'Disponibilidade activada.' : 'Disponibilidade desactivada.',
  };
}

export function demoCreateTrip(
  routeId: string,
  departureAt: string,
  totalFareKz: number,
  seats: number
): { ok: boolean; message: string } {
  const current = findCurrentAccount();
  if (!current || current.profile.role !== 'driver' || current.profile.accountStatus !== 'ativa') {
    return { ok: false, message: 'Apenas motoristas ativos podem publicar viagens.' };
  }
  const route = state.routes.find((r) => r.id === routeId);
  if (!route) return { ok: false, message: 'Corredor inválido.' };
  const vehicle = state.vehicles.find((v) => v.driver_id === current.profile.id && v.is_verified);
  if (!vehicle) {
    return { ok: false, message: 'Necessitas de um veículo verificado para publicar.' };
  }
  if (!Number.isSafeInteger(totalFareKz) || totalFareKz < 500) {
    return { ok: false, message: 'Indica um preço total válido em Kz (mín. 500 Kz).' };
  }
  if (!Number.isSafeInteger(seats) || seats < 1 || seats > vehicle.legal_capacity) {
    return {
      ok: false,
      message: `Os lugares devem ficar entre 1 e ${vehicle.legal_capacity}.`,
    };
  }

  state.trips.unshift({
    id: `trip-demo-${Date.now()}`,
    route_id: route.id,
    driver_id: current.profile.id,
    status: 'solicitada',
    origin_name: route.origin_name,
    destination_name: route.destination_name,
    departure_at: departureAt,
    total_estimated_kz: totalFareKz,
    available_seats: seats,
    published_seats: seats,
  });

  persistDemoState();
  return { ok: true, message: 'Viagem criada e publicada no corredor.' };
}

export function demoFetchDriverTrips(): { ok: boolean; trips: DriverTripRow[] } {
  const current = findCurrentAccount();
  if (!current) return { ok: true, trips: [] };
  return {
    ok: true,
    trips: state.trips.filter((t) => t.driver_id === current.profile.id),
  };
}

export function demoFetchDriverTripPassengers(tripIds: string[]): {
  ok: boolean;
  passengers: TripPassengerRow[];
} {
  const idSet = new Set(tripIds);
  return {
    ok: true,
    passengers: state.tripPassengers.filter((p) => idSet.has(p.trip_id)),
  };
}

export function demoAcceptTripRequest(requestId: string): { ok: boolean; message: string } {
  const req = state.tripRequests.find((r) => r.id === requestId && r.status === 'pendente');
  if (!req) return { ok: false, message: 'Solicitação pendente não encontrada.' };
  const trip = state.trips.find((t) => t.id === req.trip_id);
  if (!trip || trip.available_seats < req.seats_requested) {
    return { ok: false, message: 'Sem lugares suficientes nesta viagem.' };
  }
  req.status = 'aceite';
  trip.available_seats -= req.seats_requested;
  if (trip.status === 'solicitada') trip.status = 'aceite';
  state.tripPassengers.push({
    id: `tp-demo-${Date.now()}`,
    trip_id: trip.id,
    passenger_id: req.passenger_id,
    seats: req.seats_requested,
    individual_fare_kz: req.estimated_fare_kz ?? req.price_per_seat_kz * req.seats_requested,
    status: 'aceite',
    boarded_at: null,
  });
  pushNotification(
    req.passenger_id,
    'Solicitação aceite pelo motorista',
    `A tua viagem ${trip.origin_name} → ${trip.destination_name} foi confirmada.`,
    'request_accepted'
  );
  persistDemoState();
  return { ok: true, message: 'Pedido aceite.' };
}

export function demoRejectTripRequest(requestId: string): { ok: boolean; message: string } {
  const req = state.tripRequests.find((r) => r.id === requestId && r.status === 'pendente');
  if (!req) return { ok: false, message: 'Solicitação pendente não encontrada.' };
  req.status = 'rejeitada';
  persistDemoState();
  return { ok: true, message: 'Pedido rejeitado.' };
}

export function demoSetTripEnRoute(tripId: string): { ok: boolean; message: string } {
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return { ok: false, message: 'Viagem não encontrada.' };
  trip.status = 'a_caminho';
  state.tripRequests.forEach((r) => {
    if (r.trip_id === tripId && r.status === 'pendente') r.status = 'cancelada';
  });
  persistDemoState();
  return { ok: true, message: 'Viagem marcada como a caminho.' };
}

export function demoOpenBoarding(tripId: string): { ok: boolean; message: string } {
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return { ok: false, message: 'Viagem não encontrada.' };
  trip.status = 'embarque';
  persistDemoState();
  return { ok: true, message: 'Embarque aberto.' };
}

export function demoMarkBoarded(tripId: string, passengerId: string): { ok: boolean; message: string } {
  const tp = state.tripPassengers.find(
    (p) => p.trip_id === tripId && p.passenger_id === passengerId
  );
  if (!tp) return { ok: false, message: 'Passageiro não encontrado.' };
  tp.status = 'embarcado';
  tp.boarded_at = new Date().toISOString();
  persistDemoState();
  return { ok: true, message: 'Embarque registado.' };
}

export function demoMarkNoShow(tripId: string, passengerId: string): { ok: boolean; message: string } {
  const tp = state.tripPassengers.find(
    (p) => p.trip_id === tripId && p.passenger_id === passengerId
  );
  if (!tp) return { ok: false, message: 'Passageiro não encontrado.' };
  tp.status = 'no_show';
  persistDemoState();
  return { ok: true, message: 'Ausência registada.' };
}

export function demoStartTrip(tripId: string): { ok: boolean; message: string } {
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return { ok: false, message: 'Viagem não encontrada.' };
  trip.status = 'em_andamento';
  persistDemoState();
  return { ok: true, message: 'Viagem iniciada.' };
}

export function demoCompleteTrip(tripId: string): { ok: boolean; message: string } {
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return { ok: false, message: 'Viagem não encontrada.' };
  trip.status = 'concluida';
  state.tripPassengers
    .filter((p) => p.trip_id === tripId && p.status === 'embarcado')
    .forEach((p) => {
      state.payments.unshift({
        id: `pay-demo-${Date.now()}-${p.id}`,
        trip_id: trip.id,
        driver_id: trip.driver_id,
        passenger_id: p.passenger_id,
        amount_kz: p.individual_fare_kz,
        status: 'pendente',
        method: 'dinheiro',
        is_legacy_duplicate: false,
        created_at: new Date().toISOString(),
      });
    });
  persistDemoState();
  return { ok: true, message: 'Viagem concluída e pagamentos gerados.' };
}

export function demoCancelTrip(tripId: string, reason: string): { ok: boolean; message: string } {
  if (!reason.trim()) return { ok: false, message: 'Indique o motivo do cancelamento.' };
  const trip = state.trips.find((t) => t.id === tripId);
  if (!trip) return { ok: false, message: 'Viagem não encontrada.' };
  trip.status = 'cancelada';
  state.tripRequests.forEach((r) => {
    if (r.trip_id === tripId && ['pendente', 'aceite'].includes(r.status)) r.status = 'cancelada';
  });
  persistDemoState();
  return { ok: true, message: 'Viagem cancelada (sem taxa na v1).' };
}

export function demoFetchPaidEarnings(): { ok: boolean; earnings: PaidEarnings } {
  const current = findCurrentAccount();
  const scoped = current?.profile.role === 'driver'
    ? state.payments.filter((p) => p.driver_id === current.profile.id && !p.is_legacy_duplicate)
    : state.payments.filter((p) => !p.is_legacy_duplicate);

  const paid = scoped.filter((p) => p.status === 'pago');
  const pending = scoped.filter((p) => p.status === 'pendente');
  return {
    ok: true,
    earnings: {
      totalKz: paid.reduce((acc, p) => acc + p.amount_kz, 0),
      paymentsCount: paid.length,
      pendingCount: pending.length,
    },
  };
}

export function demoFetchPendingDriverPayments(): {
  ok: boolean;
  payments: DriverPaymentRow[];
} {
  const current = findCurrentAccount();
  return {
    ok: true,
    payments: state.payments.filter(
      (p) =>
        p.status === 'pendente' &&
        p.method === 'dinheiro' &&
        !p.is_legacy_duplicate &&
        (!current || current.profile.role !== 'driver' || p.driver_id === current.profile.id)
    ),
  };
}

export function demoMarkPaymentPaid(paymentId: string): { ok: boolean; message: string } {
  const payment = state.payments.find((p) => p.id === paymentId && p.status === 'pendente');
  if (!payment) return { ok: false, message: 'Pagamento pendente não encontrado.' };
  payment.status = 'pago';
  persistDemoState();
  return { ok: true, message: 'Pagamento em dinheiro confirmado como pago.' };
}

export function demoFetchMyNotifications(): {
  ok: boolean;
  notifications: AppNotification[];
} {
  const current = findCurrentAccount();
  const list = current
    ? state.notifications.filter((n) => n.user_id === current.profile.id)
    : state.notifications;
  return {
    ok: true,
    notifications: list.map(({ user_id: _u, ...rest }) => rest),
  };
}

export function demoMarkNotificationRead(notificationId: string): { ok: boolean; message?: string } {
  const item = state.notifications.find((n) => n.id === notificationId);
  if (!item) return { ok: false, message: 'Notificação não encontrada.' };
  item.is_read = true;
  persistDemoState();
  return { ok: true };
}

export function demoFetchAdminQueue(): {
  ok: boolean;
  drivers: PendingDriver[];
  vehicles: PendingVehicle[];
} {
  return {
    ok: true,
    drivers: state.accounts
      .filter((a) => a.profile.role === 'driver' && a.profile.accountStatus === 'pendente')
      .map((a) => ({
        id: a.profile.id,
        full_name: a.profile.fullName,
        email: a.profile.email,
        phone: a.profile.phone,
        phone_verified: a.profile.phoneVerified,
        account_status: a.profile.accountStatus,
        driver_review_status: a.driverReviewStatus,
      })),
    vehicles: state.vehicles
      .filter((v) => !v.is_verified)
      .map((v) => ({
        id: v.id,
        driver_id: v.driver_id,
        plate: v.plate,
        brand: v.brand,
        model: v.model,
        is_verified: v.is_verified,
      })),
  };
}

export function demoFetchAdminUsers(): { ok: boolean; users: AdminUser[] } {
  return {
    ok: true,
    users: state.accounts.map((a) => ({
      id: a.profile.id,
      full_name: a.profile.fullName,
      email: a.profile.email,
      phone: a.profile.phone,
      role: a.profile.role,
      account_status: a.profile.accountStatus,
      is_available: a.profile.isAvailable,
      created_at: a.profile.createdAt,
    })),
  };
}

export function demoFetchAdminTrips(): { ok: boolean; trips: AdminTrip[] } {
  return {
    ok: true,
    trips: state.trips.map((t) => ({
      id: t.id,
      driver_id: t.driver_id,
      status: t.status,
      origin_name: t.origin_name,
      destination_name: t.destination_name,
      total_estimated_kz: t.total_estimated_kz,
      available_seats: t.available_seats,
      created_at: t.departure_at,
    })),
  };
}

export function demoFetchAdminStats(): { ok: boolean; stats: AdminStats } {
  const paidKz = state.payments
    .filter((p) => p.status === 'pago')
    .reduce((sum, p) => sum + p.amount_kz, 0);
  return {
    ok: true,
    stats: {
      totalUsers: state.accounts.length,
      totalDrivers: state.accounts.filter((a) => a.profile.role === 'driver').length,
      totalPassengers: state.accounts.filter((a) => a.profile.role === 'passenger').length,
      totalTrips: state.trips.length,
      totalRequests: state.tripRequests.length,
      totalEarningsKz: paidKz,
    },
  };
}

export function demoVerifyDriverPhone(driverId: string): { ok: boolean; message: string } {
  const acc = state.accounts.find((a) => a.profile.id === driverId && a.profile.role === 'driver');
  if (!acc) return { ok: false, message: 'Motorista não encontrado.' };
  acc.profile = { ...acc.profile, phoneVerified: true };
  persistDemoState();
  return { ok: true, message: 'Telefone do motorista verificado.' };
}

export function demoApproveDriver(driverId: string): { ok: boolean; message: string } {
  const acc = state.accounts.find((a) => a.profile.id === driverId && a.profile.role === 'driver');
  if (!acc) return { ok: false, message: 'Motorista não encontrado.' };
  acc.profile = { ...acc.profile, accountStatus: 'ativa' };
  acc.driverReviewStatus = 'aprovado';
  persistDemoState();
  return { ok: true, message: 'Motorista aprovado.' };
}

export function demoRejectDriver(driverId: string, reason: string): { ok: boolean; message: string } {
  if (!reason.trim()) return { ok: false, message: 'Indique um motivo de rejeição.' };
  const acc = state.accounts.find((a) => a.profile.id === driverId && a.profile.role === 'driver');
  if (!acc) return { ok: false, message: 'Motorista não encontrado.' };
  acc.driverReviewStatus = 'rejeitado';
  persistDemoState();
  return { ok: true, message: 'Motorista rejeitado.' };
}

export function demoApproveVehicle(vehicleId: string): { ok: boolean; message: string } {
  const v = state.vehicles.find((item) => item.id === vehicleId);
  if (!v) return { ok: false, message: 'Veículo não encontrado.' };
  v.is_verified = true;
  persistDemoState();
  return { ok: true, message: 'Veículo aprovado.' };
}

export function demoRejectVehicle(vehicleId: string, reason: string): { ok: boolean; message: string } {
  if (!reason.trim()) return { ok: false, message: 'Indique um motivo de rejeição.' };
  const v = state.vehicles.find((item) => item.id === vehicleId);
  if (!v) return { ok: false, message: 'Veículo não encontrado.' };
  v.is_verified = false;
  persistDemoState();
  return { ok: true, message: 'Veículo rejeitado.' };
}

export function demoSetAccountStatusAdmin(
  userId: string,
  status: AccountStatus
): { ok: boolean; message: string } {
  const acc = state.accounts.find((a) => a.profile.id === userId);
  if (!acc) return { ok: false, message: 'Utilizador não encontrado.' };
  if (acc.profile.role === 'admin' && status === 'suspensa') {
    return { ok: false, message: 'Não é permitido suspender o administrador ativo.' };
  }
  acc.profile = { ...acc.profile, accountStatus: status };
  persistDemoState();
  return {
    ok: true,
    message: status === 'suspensa' ? 'Conta suspensa.' : 'Conta reativada.',
  };
}
