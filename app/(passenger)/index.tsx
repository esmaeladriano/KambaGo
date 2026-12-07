import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import {
  fetchActiveRoutes,
  fetchAvailableTrips,
  formatLocalDateInput,
  getLocalDayRange,
  requestSharedTrip,
  type AvailableTrip,
  type ActiveRoute,
} from '../../services/trips/tripsService';
import { getIntegrationReadiness } from '../../services/supabase/client';
import PassengerMap, { type PassengerMapRegion } from '../../components/PassengerMap';
import { formatKz } from '../../utils/accountState';

const LUANDA_REGION: PassengerMapRegion = {
  latitude: -8.8383,
  longitude: 13.2344,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

export default function PassengerHomeScreen() {
  const profile = useAuthStore((state) => state.profile);
  const readiness = getIntegrationReadiness();
  const [region, setRegion] = useState<PassengerMapRegion>(LUANDA_REGION);
  const [hasCurrentLocation, setHasCurrentLocation] = useState(false);
  const [routes, setRoutes] = useState<ActiveRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [departureDate, setDepartureDate] = useState(formatLocalDateInput());
  const [trips, setTrips] = useState<AvailableTrip[]>([]);
  const [feedback, setFeedback] = useState('');
  const [routesLoading, setRoutesLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [seatsToRequest, setSeatsToRequest] = useState(1);

  useEffect(() => {
    void (async () => {
      setRoutesLoading(true);
      const routesResult = await fetchActiveRoutes();
      if (routesResult.ok) {
        setRoutes(routesResult.routes);
      } else {
        setFeedback(routesResult.message ?? 'Não foi possível carregar os corredores.');
      }
      setRoutesLoading(false);

      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setFeedback('A localização não está autorizada; use o corredor para pesquisar.');
          return;
        }
        const location = await Location.getCurrentPositionAsync({});
        setRegion({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        });
        setHasCurrentLocation(true);
      } catch (error) {
        setFeedback(
          error instanceof Error
            ? `Não foi possível obter a localização: ${error.message}`
            : 'Não foi possível obter a localização.'
        );
      }
    })();
  }, []);

  const searchTrips = async () => {
    const dayRange = getLocalDayRange(departureDate);
    if (!selectedRouteId || !dayRange) {
      setTrips([]);
      setFeedback('Seleccione um corredor e indique uma data válida (AAAA-MM-DD).');
      return;
    }

    setLoading(true);
    const result = await fetchAvailableTrips({
      routeId: selectedRouteId,
      departureFrom: dayRange.from,
      departureTo: dayRange.to,
    });
    setTrips(result.trips);
    setFeedback(
      result.ok
        ? result.trips.length
          ? `${result.trips.length} viagem(ns) encontrada(s) para o corredor e data seleccionados.`
          : 'Nenhuma viagem disponível para o corredor e data seleccionados.'
        : result.message ?? 'Não foi possível procurar viagens.'
    );
    setLoading(false);
  };

  const requestTrip = async (trip: AvailableTrip) => {
    if (seatsToRequest > trip.available_seats) {
      setFeedback(`Só existem ${trip.available_seats} lugar(es) disponível(is).`);
      return;
    }
    const result = await requestSharedTrip(
      trip.id,
      trip.destination_name,
      seatsToRequest
    );
    setFeedback(result.message);
    if (result.ok) {
      setSeatsToRequest(1);
      await searchTrips();
      setFeedback(result.message);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Olá, {profile?.fullName ?? 'passageiro'}</Text>
          <Text style={styles.question}>Para onde vamos?</Text>
        </View>
      </View>

      <View style={styles.map}>
        {readiness.mapsConfigured ? (
          <PassengerMap region={region} showMarker={hasCurrentLocation && Boolean(profile)} />
        ) : (
          <View style={styles.mapPending}>
            <Text style={styles.mapPendingText}>Mapas: configuração pendente. Configure uma chave para ativar o mapa.</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
        <View style={styles.searchCard}>
          <Text style={styles.sectionLabel}>Corredor</Text>
          {routesLoading ? (
            <Text style={styles.feedback}>A carregar corredores...</Text>
          ) : routes.length === 0 ? (
            <Text style={styles.feedback}>Não existem corredores activos disponíveis.</Text>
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
                      styles.routeOptionText,
                      selectedRouteId === route.id && styles.routeOptionTextSelected,
                    ]}
                  >
                    {route.origin_name} → {route.destination_name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <Text style={styles.sectionLabel}>Data da partida (AAAA-MM-DD)</Text>
          <TextInput
            style={styles.locationInput}
            value={departureDate}
            onChangeText={setDepartureDate}
            placeholder="2026-12-31"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
        </View>

        <View style={styles.seatsRow}>
          <Text style={styles.seatsLabel}>Lugares:</Text>
          <Pressable
            style={styles.seatsButton}
            onPress={() => setSeatsToRequest((s) => Math.max(1, s - 1))}
            disabled={seatsToRequest <= 1}
          >
            <Text style={styles.seatsButtonText}>−</Text>
          </Pressable>
          <Text style={styles.seatsValue}>{seatsToRequest}</Text>
          <Pressable
            style={styles.seatsButton}
            onPress={() => setSeatsToRequest((s) => Math.min(20, s + 1))}
            disabled={seatsToRequest >= 20}
          >
            <Text style={styles.seatsButtonText}>+</Text>
          </Pressable>
        </View>

        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        <Pressable
          style={styles.button}
          disabled={loading || routesLoading || !selectedRouteId}
          onPress={() => void searchTrips()}
        >
          <Text style={styles.buttonText}>
            {loading ? 'A procurar...' : 'Encontrar viagem'}
          </Text>
        </Pressable>

        {trips.map((trip) => {
          return (
            <View key={trip.id} style={styles.tripCard}>
              <View style={styles.tripHeader}>
                <Text style={styles.tripTitle}>
                  {trip.origin_name} → {trip.destination_name}
                </Text>
                <Text style={styles.tripPrice}>
                  {formatKz(trip.price_per_seat_kz)} / lugar
                </Text>
              </View>
              <Text style={styles.tripMeta}>
                Partida: {new Date(trip.departure_at).toLocaleString('pt-AO')}
              </Text>
              <Text style={styles.tripMeta}>
                {trip.available_seats} lugar(es) disponível(is)
              </Text>
              {trip.driver_name && (
                <Text style={styles.tripDriver}>
                  Motorista: {trip.driver_name}
                  {trip.vehicle_brand ? ` · ${trip.vehicle_brand}` : ''}
                </Text>
              )}
              <View style={styles.tripActions}>
                <Text style={styles.seatsHint}>
                  Máximo disponível: {trip.available_seats}
                </Text>
                <Pressable
                  style={styles.requestButton}
                  onPress={() => void requestTrip(trip)}
                  disabled={seatsToRequest > trip.available_seats}
                >
                  <Text style={styles.requestText}>Solicitar</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KAMBAGO_COLORS.background },
  header: { position: 'absolute', zIndex: 2, top: 48, left: 16, right: 16 },
  greeting: { color: KAMBAGO_COLORS.textSecondary, fontSize: 14 },
  question: { color: KAMBAGO_COLORS.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 2 },
  map: { height: '48%' },
  mapPending: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: KAMBAGO_COLORS.surfaceMuted, padding: 24 },
  mapPendingText: { color: KAMBAGO_COLORS.warning, textAlign: 'center', lineHeight: 20, fontWeight: '700' },
  panel: { flex: 1, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -16 },
  panelContent: { padding: 20, gap: 10 },
  searchCard: {
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 14,
    gap: 8,
  },
  sectionLabel: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '700' },
  routeList: { gap: 8 },
  routeOption: {
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 10,
    padding: 11,
  },
  routeOptionSelected: {
    borderColor: KAMBAGO_COLORS.primaryDark,
    backgroundColor: KAMBAGO_COLORS.surfaceMuted,
  },
  routeOptionText: { color: KAMBAGO_COLORS.textSecondary, fontWeight: '600' },
  routeOptionTextSelected: { color: KAMBAGO_COLORS.primaryDark },
  locationInput: { minHeight: 44, paddingHorizontal: 12, color: KAMBAGO_COLORS.textPrimary },
  seatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
  },
  seatsLabel: { color: KAMBAGO_COLORS.textSecondary, fontWeight: '700', fontSize: 14 },
  seatsButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: KAMBAGO_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatsButtonText: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '800', fontSize: 16 },
  seatsValue: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '800', fontSize: 16, marginHorizontal: 4 },
  feedback: { color: KAMBAGO_COLORS.textSecondary, lineHeight: 20 },
  button: { backgroundColor: KAMBAGO_COLORS.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '800', fontSize: 16 },
  tripCard: { borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 14, padding: 14, gap: 8, backgroundColor: '#FFFFFF' },
  tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  tripTitle: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '700', fontSize: 16 },
  tripPrice: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '800', fontSize: 16 },
  tripMeta: { color: KAMBAGO_COLORS.textSecondary, fontSize: 14 },
  tripDriver: { color: KAMBAGO_COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  tripActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  seatsHint: { color: KAMBAGO_COLORS.textSecondary, fontSize: 12 },
  requestButton: { backgroundColor: KAMBAGO_COLORS.primaryDark, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  requestText: { color: '#FFFFFF', fontWeight: '700' },
});
