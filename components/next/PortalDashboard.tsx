'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  createTrip,
  fetchActiveRoutes,
  fetchAvailableTrips,
  fetchDriverTrips,
  formatLocalDateInput,
  getLocalDayRange,
  parseLocalDateTime,
  requestSharedTrip,
  setDriverAvailability,
  type ActiveRoute,
  type AvailableTrip,
  type DriverTripRow,
} from '../../services/trips/tripsService';
import { fetchMyProfile, signOutUser } from '../../services/auth/authService';
import { getSupabaseClient } from '../../services/supabase/client';
import type { UserProfile, UserRole } from '../../types/auth';
import { formatKz } from '../../utils/accountState';
import { useAuthStore } from '../../store/useAuthStore';

const roleNames: Record<UserRole, string> = {
  passenger: 'Passageiro',
  driver: 'Motorista',
  admin: 'Administração',
};

const paths: Record<UserRole, string> = {
  passenger: '/passenger',
  driver: '/driver',
  admin: '/admin',
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
}

export default function PortalDashboard({ role }: { role: UserRole }) {
  const router = useRouter();
  const profile = useAuthStore((state) => state.profile);
  const setProfile = useAuthStore((state) => state.setProfile);
  const isDemoMode = useAuthStore((state) => state.isDemoMode);
  const [user, setUser] = useState<UserProfile | null>(profile);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [routes, setRoutes] = useState<ActiveRoute[]>([]);
  const [trips, setTrips] = useState<AvailableTrip[]>([]);
  const [driverTrips, setDriverTrips] = useState<DriverTripRow[]>([]);
  const [selectedRoute, setSelectedRoute] = useState('');
  const [departureDate, setDepartureDate] = useState(formatLocalDateInput());
  const [available, setAvailable] = useState(profile?.isAvailable ?? false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      if (isDemoMode && profile) {
        setUser(profile);
        setLoading(false);
        return;
      }
      const supabase = getSupabaseClient();
      if (!supabase) {
        setFeedback('Supabase por configurar neste ambiente.');
        setLoading(false);
        return;
      }
      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      if (error) {
        setFeedback(error.message);
        setLoading(false);
        return;
      }
      if (!data.session) {
        router.replace('/login');
        return;
      }
      const result = await fetchMyProfile();
      if (!active) return;
      if (!result.ok || !result.data) {
        setFeedback(result.message);
      } else {
        setProfile(result.data);
        setUser(result.data);
      }
      setLoading(false);
    };
    void loadProfile().catch((error: unknown) => {
      if (active) {
        setFeedback(errorText(error));
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [isDemoMode, profile?.id, router, setProfile]);

  useEffect(() => {
    if (user && user.role !== role) router.replace(paths[user.role]);
  }, [role, router, user]);

  useEffect(() => {
    if (!user || user.role === 'admin' || (user.role === 'driver' && user.accountStatus !== 'ativa')) return;
    let active = true;
    const load = async () => {
      const routeResult = await fetchActiveRoutes();
      if (!active) return;
      if (!routeResult.ok) {
        setFeedback(routeResult.message ?? 'Não foi possível carregar os corredores.');
      } else {
        setRoutes(routeResult.routes);
        setSelectedRoute((current) => current || routeResult.routes[0]?.id || '');
      }
      if (user.role === 'driver') {
        const tripsResult = await fetchDriverTrips();
        if (!active) return;
        if (tripsResult.ok) setDriverTrips(tripsResult.trips);
        else setFeedback(tripsResult.message ?? 'Não foi possível carregar as viagens.');
      }
    };
    void load().catch((error: unknown) => {
      if (active) setFeedback(errorText(error));
    });
    return () => { active = false; };
  }, [user]);

  const searchTrips = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const range = getLocalDayRange(departureDate);
    if (!selectedRoute || !range) {
      setFeedback('Escolhe um corredor e uma data válida.');
      return;
    }
    setFeedback('');
    try {
      const result = await fetchAvailableTrips({
        routeId: selectedRoute,
        departureFrom: range.from,
        departureTo: range.to,
      });
      if (!result.ok) {
        setTrips([]);
        setFeedback(result.message ?? 'Não foi possível pesquisar viagens.');
      } else {
        setTrips(result.trips);
      }
    } catch (error) {
      setTrips([]);
      setFeedback(errorText(error));
    }
  };

  const publishTrip = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const departureAt = parseLocalDateTime(String(data.get('date')), String(data.get('time')));
    const fare = Number(data.get('fare'));
    const seats = Number(data.get('seats'));
    try {
      const result = await createTrip(selectedRoute, departureAt ?? '', fare, seats);
      setFeedback(result.message);
      if (result.ok) {
        const refreshed = await fetchDriverTrips();
        if (refreshed.ok) setDriverTrips(refreshed.trips);
        form.reset();
      }
    } catch (error) {
      setFeedback(errorText(error));
    }
  };

  const logout = async () => {
    try {
      await signOutUser();
      setProfile(null);
      router.replace('/');
    } catch (error) {
      setFeedback(errorText(error));
    }
  };

  const requestSeat = async (trip: AvailableTrip) => {
    try {
      const result = await requestSharedTrip(trip.id, trip.destination_name, 1);
      setFeedback(result.message);
    } catch (error) {
      setFeedback(errorText(error));
    }
  };

  const toggleAvailability = async () => {
    try {
      const result = await setDriverAvailability(!available);
      setFeedback(result.message);
      if (result.ok) setAvailable(!available);
    } catch (error) {
      setFeedback(errorText(error));
    }
  };

  if (loading) {
    return <main className="page-shell"><p className="loading-message">A carregar a tua conta…</p></main>;
  }
  if (!user) {
    return <main className="page-shell"><p className="feedback feedback-error">{feedback || 'Inicia sessão para continuar.'}</p><Link className="button button-primary" href="/login">Entrar</Link></main>;
  }
  if (user.role !== role) return <main className="page-shell"><p className="loading-message">A abrir o teu painel…</p></main>;

  return (
    <main className="portal-page">
      <header className="site-header portal-header">
        <Link className="brand" href="/"><span className="brand-mark">K</span><span>KambaGo</span></Link>
        <div className="portal-user">
          <span>{user.fullName} · {roleNames[user.role]}</span>
          <button className="button button-quiet" type="button" onClick={() => void logout()}>Terminar sessão</button>
        </div>
      </header>
      <section className="portal-content">
        <p className="eyebrow">KAMBAGO · LUANDA</p>
        <h1>{role === 'passenger' ? 'Encontra a tua próxima viagem' : role === 'driver' ? 'Painel do motorista' : 'Painel de administração'}</h1>
        <p className="auth-description">Conta: <strong>{user.accountStatus}</strong></p>
        {feedback && <p className="feedback" role="status">{feedback}</p>}

        {role === 'passenger' && (
          <section className="panel">
            <h2>Pesquisar viagens</h2>
            <form className="search-form" onSubmit={(event) => void searchTrips(event)}>
              <label>Corredor<select value={selectedRoute} onChange={(event) => setSelectedRoute(event.target.value)} required>
                <option value="">Selecciona um corredor</option>
                {routes.map((route) => <option value={route.id} key={route.id}>{route.origin_name} → {route.destination_name}</option>)}
              </select></label>
              <label>Data<input type="date" value={departureDate} onChange={(event) => setDepartureDate(event.target.value)} required /></label>
              <button className="button button-primary" type="submit">Pesquisar</button>
            </form>
            <div className="trip-list">
              {trips.map((trip) => (
                <article className="trip-card" key={trip.id}>
                  <div><strong>{trip.origin_name} → {trip.destination_name}</strong><span>{new Date(trip.departure_at).toLocaleString('pt-AO')}</span></div>
                  <div><strong>{formatKz(trip.price_per_seat_kz)}</strong><span>{trip.available_seats} lugares disponíveis</span></div>
                  <button className="button button-primary" type="button" onClick={() => void requestSeat(trip)}>Pedir lugar</button>
                </article>
              ))}
              {trips.length === 0 && <p className="empty-state">Pesquisa um corredor para ver viagens disponíveis.</p>}
            </div>
          </section>
        )}

        {role === 'driver' && user.accountStatus !== 'ativa' && (
          <section className="panel notice-panel">
            <h2>Conta em análise</h2>
            <p>A publicação de viagens fica disponível depois da aprovação da conta de motorista.</p>
          </section>
        )}

        {role === 'driver' && user.accountStatus === 'ativa' && (
          <>
            <section className="panel driver-actions">
              <div><h2>Disponibilidade</h2><p>{available ? 'Estás visível para pedidos.' : 'Activa para receber pedidos.'}</p></div>
              <button className={`button ${available ? 'button-quiet' : 'button-primary'}`} type="button" onClick={() => void toggleAvailability()}>{available ? 'Ficar indisponível' : 'Ficar disponível'}</button>
            </section>
            <section className="panel">
              <h2>Publicar viagem</h2>
              <form className="search-form driver-form" onSubmit={(event) => void publishTrip(event)}>
                <label>Corredor<select value={selectedRoute} onChange={(event) => setSelectedRoute(event.target.value)} required>
                  <option value="">Selecciona um corredor</option>
                  {routes.map((route) => <option value={route.id} key={route.id}>{route.origin_name} → {route.destination_name}</option>)}
                </select></label>
                <label>Data<input name="date" type="date" defaultValue={formatLocalDateInput()} required /></label>
                <label>Hora<input name="time" type="time" required /></label>
                <label>Preço total (Kz)<input name="fare" type="number" min="1" step="1" required /></label>
                <label>Lugares<input name="seats" type="number" min="1" max="8" defaultValue="3" required /></label>
                <button className="button button-primary" type="submit">Publicar</button>
              </form>
            </section>
            <section className="panel">
              <h2>As minhas viagens</h2>
              <div className="trip-list">
                {driverTrips.map((trip) => <article className="trip-card" key={trip.id}>
                  <div><strong>{trip.origin_name} → {trip.destination_name}</strong><span>{new Date(trip.departure_at).toLocaleString('pt-AO')}</span></div>
                  <div><strong>{formatKz(trip.total_estimated_kz)}</strong><span>{trip.available_seats} lugares livres · {trip.status}</span></div>
                </article>)}
                {driverTrips.length === 0 && <p className="empty-state">Ainda não publicaste viagens.</p>}
              </div>
            </section>
          </>
        )}

        {role === 'admin' && <section className="panel"><h2>Administração</h2><p>A área administrativa completa será ligada aos fluxos de aprovação e gestão na próxima etapa da migração.</p></section>}
      </section>
    </main>
  );
}
