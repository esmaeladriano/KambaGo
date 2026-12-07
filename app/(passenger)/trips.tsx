import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KAMBAGO_COLORS } from '../../constants/theme';
import {
  cancelAcceptedRequest,
  cancelMyTripRequest,
  fetchAcceptedTripVehicle,
  fetchMyTripRequests,
  type AcceptedTripVehicle,
  type TripRequestRow,
} from '../../services/trips/tripsService';
import { formatKz } from '../../utils/accountState';
import WebPortalShell from '../../components/web/WebPortalShell';

export default function PassengerTripsScreen() {
  const [requests, setRequests] = useState<TripRequestRow[]>([]);
  const [acceptedVehicles, setAcceptedVehicles] = useState<
    Record<string, AcceptedTripVehicle>
  >({});
  const [loading, setLoading] = useState(true);
  const [actionRequestId, setActionRequestId] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    const result = await fetchMyTripRequests();
    setRequests(result.requests);
    if (!result.ok) {
      setAcceptedVehicles({});
      setFeedback(result.message ?? 'Não foi possível carregar os pedidos.');
      setLoading(false);
      return;
    }

    const acceptedRequests = result.requests.filter((request) => request.status === 'aceite');
    const vehicleResults = await Promise.all(
      acceptedRequests.map(async (request) => ({
        tripId: request.trip_id,
        result: await fetchAcceptedTripVehicle(request.trip_id),
      }))
    );
    const vehicles: Record<string, AcceptedTripVehicle> = {};
    for (const { tripId, result: vehicleResult } of vehicleResults) {
      if (vehicleResult.ok && vehicleResult.vehicle) {
        vehicles[tripId] = vehicleResult.vehicle;
      }
    }
    setAcceptedVehicles(vehicles);
    setFeedback(
      vehicleResults.find(({ result: vehicleResult }) => !vehicleResult.ok)?.result.message ?? ''
    );
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const cancelRequest = async (request: TripRequestRow) => {
    setActionRequestId(request.id);
    setFeedback('');
    const result = request.status === 'aceite'
      ? await cancelAcceptedRequest(request.id)
      : await cancelMyTripRequest(request.id);
    setActionRequestId('');
    setFeedback(result.message);
    if (result.ok) {
      await load();
      setFeedback(result.message);
    }
  };

  const statusLabel: Record<string, string> = {
    pendente: 'Pendente',
    aceite: 'Confirmada',
    rejeitada: 'Rejeitada',
    cancelada: 'Cancelada',
  };

  return (
    <WebPortalShell
      sectionTitle="Minhas viagens e reservas"
      subtitle="Acompanha o estado dos teus pedidos e consulta a matrícula do veículo confirmado."
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>Minhas viagens</Text>
          <Pressable onPress={() => void load()} disabled={loading}>
            <Text style={styles.refresh}>Actualizar</Text>
          </Pressable>
        </View>
        {loading ? <Text style={styles.body}>A carregar pedidos...</Text> : null}
        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        {!loading && !feedback && requests.length === 0 ? (
          <Text style={styles.body}>Nenhum pedido solicitado.</Text>
        ) : null}
        {requests.map((request) => (
          <View key={request.id} style={styles.card}>
            <Text style={styles.name}>
              {request.origin_name ?? 'Origem'} → {request.destination_name ?? 'Destino'}
            </Text>
            <Text style={styles.body}>
              Estado: {statusLabel[request.status] ?? request.status}
            </Text>
            <Text style={styles.body}>
              {request.seats_requested} lugar(es)
              {request.price_per_seat_kz > 0
                ? ` · ${formatKz(request.price_per_seat_kz)} por lugar`
                : ' · Preço histórico indisponível'}
            </Text>
            {request.estimated_fare_kz !== null ? (
              <Text style={styles.body}>
                Total reservado: {formatKz(request.estimated_fare_kz)}
              </Text>
            ) : null}
            {request.status === 'aceite' && acceptedVehicles[request.trip_id] ? (
              <Text style={styles.body}>
                Motorista: {acceptedVehicles[request.trip_id].driver_name} ·{' '}
                {acceptedVehicles[request.trip_id].vehicle_brand}
                {acceptedVehicles[request.trip_id].vehicle_model
                  ? ` ${acceptedVehicles[request.trip_id].vehicle_model}`
                  : ''}
                {' · Matrícula: '}
                {acceptedVehicles[request.trip_id].vehicle_plate}
              </Text>
            ) : null}
            {request.status === 'pendente' || request.status === 'aceite' ? (
              <Pressable
                style={styles.cancel}
                disabled={loading || actionRequestId === request.id}
                onPress={() => void cancelRequest(request)}
              >
                <Text style={styles.cancelText}>
                  {actionRequestId === request.id
                    ? 'A cancelar...'
                    : request.status === 'aceite'
                      ? 'Cancelar reserva'
                      : 'Cancelar pedido'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ))}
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
  body: { color: KAMBAGO_COLORS.textSecondary, lineHeight: 20 },
  feedback: { color: KAMBAGO_COLORS.danger, lineHeight: 20 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 14, padding: 14, gap: 8 },
  name: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '700' },
  cancel: { alignSelf: 'flex-start', backgroundColor: KAMBAGO_COLORS.danger, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  cancelText: { color: '#FFFFFF', fontWeight: '700' },
});
