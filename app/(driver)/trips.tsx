import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KAMBAGO_COLORS } from '../../constants/theme';
import {
  cancelTrip,
  completeTrip,
  createTrip,
  fetchActiveRoutes,
  fetchDriverTripPassengers,
  fetchDriverTrips,
  formatLocalDateInput,
  markPassengerBoarded,
  markPassengerNoShow,
  openBoarding,
  parseLocalDateTime,
  setTripEnRoute,
  startTrip,
  type ActiveRoute,
  type DriverTripRow,
  type TripPassengerRow,
} from '../../services/trips/tripsService';
import { formatKz } from '../../utils/accountState';
import WebPortalShell from '../../components/web/WebPortalShell';

const TRIP_STATUS_LABELS: Record<string, string> = {
  solicitada: 'Aberta',
  aceite: 'Reservada',
  a_caminho: 'A caminho',
  embarque: 'Embarque',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

function getDefaultDepartureDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return formatLocalDateInput(tomorrow);
}

export default function DriverTripsScreen() {
  const [routes, setRoutes] = useState<ActiveRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [departureDate, setDepartureDate] = useState(getDefaultDepartureDate());
  const [departureTime, setDepartureTime] = useState('08:00');
  const [fare, setFare] = useState('');
  const [seats, setSeats] = useState('');
  const [reason, setReason] = useState('');
  const [trips, setTrips] = useState<DriverTripRow[]>([]);
  const [passengers, setPassengers] = useState<TripPassengerRow[]>([]);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState('');

  const refreshTrips = async () => {
    setLoading(true);
    const tripsResult = await fetchDriverTrips();
    if (!tripsResult.ok) {
      setTrips([]);
      setPassengers([]);
      setFeedback(tripsResult.message ?? 'Não foi possível carregar as viagens.');
      setLoading(false);
      return;
    }

    setTrips(tripsResult.trips);
    const passengerResult = await fetchDriverTripPassengers(
      tripsResult.trips.map((trip) => trip.id)
    );
    if (passengerResult.ok) {
      setPassengers(passengerResult.passengers);
      setFeedback('');
    } else {
      setPassengers([]);
      setFeedback(passengerResult.message ?? 'Não foi possível carregar as reservas.');
    }
    setLoading(false);
  };

  useEffect(() => {
    void (async () => {
      const routesResult = await fetchActiveRoutes();
      if (routesResult.ok) {
        setRoutes(routesResult.routes);
      } else {
        setFeedback(routesResult.message ?? 'Não foi possível carregar os corredores.');
      }
      await refreshTrips();
    })();
  }, []);

  const runTripAction = async (
    tripId: string,
    action: () => Promise<{ ok: boolean; message: string }>
  ) => {
    setActionId(tripId);
    setFeedback('');
    const result = await action();
    setActionId('');
    setFeedback(result.message);
    if (result.ok) {
      await refreshTrips();
      setFeedback(result.message);
    }
  };

  const publishTrip = async () => {
    const departureAt = parseLocalDateTime(departureDate, departureTime);
    if (!selectedRouteId) {
      setFeedback('Seleccione um corredor activo.');
      return;
    }
    if (!departureAt) {
      setFeedback('Indique uma data e hora válidas (AAAA-MM-DD e HH:MM).');
      return;
    }

    setActionId('create');
    setFeedback('');
    const result = await createTrip(
      selectedRouteId,
      departureAt,
      Number(fare),
      Number(seats)
    );
    setActionId('');
    setFeedback(result.message);
    if (result.ok) {
      setFare('');
      setSeats('');
      await refreshTrips();
      setFeedback(result.message);
    }
  };

  const passengersForTrip = (tripId: string) =>
    passengers.filter((passenger) => passenger.trip_id === tripId);

  return (
    <WebPortalShell
      sectionTitle="Publicação e Ciclo de Viagens"
      subtitle="Publica viagens em corredores de Luanda, regista embarques e acompanha o ciclo completo até à conclusão."
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>Viagens</Text>
          <Pressable onPress={() => void refreshTrips()} disabled={loading}>
            <Text style={styles.refresh}>Actualizar</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Publicar viagem</Text>
          <Text style={styles.label}>Corredor activo</Text>
          {routes.length === 0 ? (
            <Text style={styles.body}>Não existem corredores activos disponíveis.</Text>
          ) : (
            <View style={styles.routeList}>
              {routes.map((route) => (
                <Pressable
                  key={route.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedRouteId === route.id }}
                  style={[
                    styles.routeOption,
                    selectedRouteId === route.id && styles.routeOptionSelected,
                  ]}
                  onPress={() => setSelectedRouteId(route.id)}
                >
                  <Text
                    style={[
                      styles.routeText,
                      selectedRouteId === route.id && styles.routeTextSelected,
                    ]}
                  >
                    {route.origin_name} → {route.destination_name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <Text style={styles.label}>Data da partida (AAAA-MM-DD)</Text>
          <TextInput
            style={styles.input}
            value={departureDate}
            onChangeText={setDepartureDate}
            placeholder="2026-12-31"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
          <Text style={styles.label}>Hora da partida (HH:MM)</Text>
          <TextInput
            style={styles.input}
            value={departureTime}
            onChangeText={setDepartureTime}
            placeholder="08:00"
            keyboardType="numbers-and-punctuation"
          />
          <TextInput
            style={styles.input}
            value={fare}
            onChangeText={setFare}
            placeholder="Preço total (Kz)"
            keyboardType="number-pad"
          />
          <TextInput
            style={styles.input}
            value={seats}
            onChangeText={setSeats}
            placeholder="Lugares publicados"
            keyboardType="number-pad"
          />
          <Pressable
            style={styles.button}
            disabled={actionId !== '' || !selectedRouteId}
            onPress={() => void publishTrip()}
          >
            <Text style={styles.buttonText}>
              {actionId === 'create' ? 'A publicar...' : 'Publicar viagem'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Motivo do cancelamento</Text>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Indique o motivo antes de cancelar"
          />
        </View>

        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        {loading ? <Text style={styles.body}>A carregar viagens...</Text> : null}
        {!loading && trips.length === 0 ? (
          <Text style={styles.body}>Ainda não publicou viagens.</Text>
        ) : null}

        {trips.map((trip) => {
          const tripPassengers = passengersForTrip(trip.id);
          const hasUnresolvedPassengers = tripPassengers.some(
            (passenger) => passenger.status === 'aceite'
          );
          const isTerminal = ['concluida', 'cancelada'].includes(trip.status);
          return (
            <View key={trip.id} style={styles.card}>
              <Text style={styles.section}>
                {trip.origin_name} → {trip.destination_name}
              </Text>
              <Text style={styles.body}>
                {TRIP_STATUS_LABELS[trip.status] ?? trip.status} ·{' '}
                {new Date(trip.departure_at).toLocaleString('pt-AO')}
              </Text>
              <Text style={styles.body}>
                {trip.available_seats}/{trip.published_seats} lugar(es) disponível(is)
                · Total: {formatKz(trip.total_estimated_kz)}
              </Text>

              {tripPassengers.map((passenger) => (
                <View key={passenger.id} style={styles.passengerRow}>
                  <View style={styles.passengerDetails}>
                    <Text style={styles.body}>
                      Reserva · {passenger.seats} lugar(es) ·{' '}
                      {formatKz(passenger.individual_fare_kz)}
                    </Text>
                    <Text style={styles.body}>
                      {passenger.status === 'aceite'
                        ? 'A aguardar embarque'
                        : passenger.status === 'embarcado'
                          ? 'Embarcado'
                          : passenger.status === 'no_show'
                            ? 'Ausente'
                            : 'Cancelada'}
                    </Text>
                  </View>
                  {trip.status === 'embarque' && passenger.status === 'aceite' ? (
                    <View style={styles.passengerActions}>
                      <Pressable
                        style={styles.smallButton}
                        disabled={actionId !== ''}
                        onPress={() =>
                          void runTripAction(trip.id, () =>
                            markPassengerBoarded(trip.id, passenger.passenger_id)
                          )
                        }
                      >
                        <Text style={styles.buttonText}>Embarcou</Text>
                      </Pressable>
                      <Pressable
                        style={styles.smallReject}
                        disabled={actionId !== ''}
                        onPress={() =>
                          void runTripAction(trip.id, () =>
                            markPassengerNoShow(trip.id, passenger.passenger_id)
                          )
                        }
                      >
                        <Text style={styles.buttonText}>Ausente</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ))}

              <View style={styles.tripActions}>
                {['solicitada', 'aceite'].includes(trip.status) ? (
                  <Pressable
                    style={styles.button}
                    disabled={actionId !== '' || !hasUnresolvedPassengers}
                    onPress={() =>
                      void runTripAction(trip.id, () => setTripEnRoute(trip.id))
                    }
                  >
                    <Text style={styles.buttonText}>
                      {hasUnresolvedPassengers
                        ? 'Fechar entradas · A caminho'
                        : 'Aceite uma reserva antes de fechar entradas'}
                    </Text>
                  </Pressable>
                ) : null}
                {trip.status === 'a_caminho' ? (
                  <Pressable
                    style={styles.button}
                    disabled={actionId !== ''}
                    onPress={() =>
                      void runTripAction(trip.id, () => openBoarding(trip.id))
                    }
                  >
                    <Text style={styles.buttonText}>Abrir embarque</Text>
                  </Pressable>
                ) : null}
                {trip.status === 'embarque' ? (
                  <Pressable
                    style={styles.button}
                    disabled={actionId !== '' || hasUnresolvedPassengers}
                    onPress={() =>
                      void runTripAction(trip.id, () => startTrip(trip.id))
                    }
                  >
                    <Text style={styles.buttonText}>
                      {hasUnresolvedPassengers
                        ? 'Registe todos os embarques/ausências'
                        : 'Iniciar viagem'}
                    </Text>
                  </Pressable>
                ) : null}
                {trip.status === 'em_andamento' ? (
                  <Pressable
                    style={styles.button}
                    disabled={actionId !== ''}
                    onPress={() =>
                      void runTripAction(trip.id, () => completeTrip(trip.id))
                    }
                  >
                    <Text style={styles.buttonText}>Concluir viagem</Text>
                  </Pressable>
                ) : null}
                {!isTerminal ? (
                  <Pressable
                    style={styles.reject}
                    disabled={actionId !== '' || !reason.trim()}
                    onPress={() =>
                      void runTripAction(trip.id, () => cancelTrip(trip.id, reason))
                    }
                  >
                    <Text style={styles.buttonText}>Cancelar viagem</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </WebPortalShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KAMBAGO_COLORS.background },
  content: { padding: 4, gap: 12 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  refresh: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 16, padding: 14, gap: 8 },
  section: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '800', fontSize: 16 },
  label: { color: KAMBAGO_COLORS.textSecondary, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 12, padding: 12, color: KAMBAGO_COLORS.textPrimary },
  routeList: { gap: 8 },
  routeOption: { borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 10, padding: 11 },
  routeOptionSelected: { borderColor: KAMBAGO_COLORS.primaryDark, backgroundColor: KAMBAGO_COLORS.surfaceMuted },
  routeText: { color: KAMBAGO_COLORS.textSecondary, fontWeight: '600' },
  routeTextSelected: { color: KAMBAGO_COLORS.primaryDark },
  button: { backgroundColor: KAMBAGO_COLORS.primaryDark, borderRadius: 12, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 13 },
  reject: { backgroundColor: KAMBAGO_COLORS.danger, borderRadius: 12, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 13 },
  smallButton: { backgroundColor: KAMBAGO_COLORS.success, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  smallReject: { backgroundColor: KAMBAGO_COLORS.danger, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', textAlign: 'center' },
  feedback: { color: KAMBAGO_COLORS.danger, lineHeight: 20 },
  body: { color: KAMBAGO_COLORS.textSecondary, lineHeight: 20 },
  passengerRow: { borderTopWidth: 1, borderTopColor: KAMBAGO_COLORS.border, paddingTop: 8, gap: 8 },
  passengerDetails: { gap: 2 },
  passengerActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  tripActions: { gap: 8, marginTop: 4 },
});
