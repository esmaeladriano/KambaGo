import { View, Text, StyleSheet } from 'react-native';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { estimateLuandaRide, type RideTierId } from '../../constants/luandaCorridors';
import { formatKz } from '../../utils/accountState';

export interface LuandaInteractiveMapProps {
  originId: string;
  destinationId: string;
  seats?: number;
  tierId?: RideTierId;
  onSelectZone?: (zoneId: string) => void;
  selectionMode?: 'origin' | 'destination';
  compact?: boolean;
}

export default function LuandaInteractiveMap({
  originId,
  destinationId,
  seats = 1,
  tierId = 'partilhada',
}: LuandaInteractiveMapProps) {
  const estimate = estimateLuandaRide(originId, destinationId, seats, tierId);

  return (
    <View style={styles.container}>
      <Text style={styles.route}>
        {estimate.origin.name} → {estimate.destination.name}
      </Text>
      <Text style={styles.meta}>
        {estimate.distanceKm} km · {estimate.durationMin} min · {formatKz(estimate.pricePerSeatKz)} / lugar
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    backgroundColor: KAMBAGO_COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  route: { fontSize: 16, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  meta: { fontSize: 13, color: KAMBAGO_COLORS.textSecondary },
});
