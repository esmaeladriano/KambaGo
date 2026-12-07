export type RideTierId = 'partilhada' | 'padrao' | 'conforto';

export interface LuandaZone {
  id: string;
  name: string;
  district: string;
  x: number;
  y: number;
  latitude: number;
  longitude: number;
  popular: boolean;
}

export interface LuandaCorridorPreset {
  id: string;
  code: string;
  originId: string;
  destinationId: string;
  originName: string;
  destinationName: string;
  distanceKm: number;
  durationMin: number;
  baseTotalFareKz: number;
  defaultSeats: number;
}

export interface RideTierOption {
  id: RideTierId;
  label: string;
  subtitle: string;
  multiplier: number;
  maxSeats: number;
}

export const LUANDA_ZONES: LuandaZone[] = [
  {
    id: 'mutamba',
    name: 'Mutamba',
    district: 'Ingombota · Baixa',
    x: 118,
    y: 124,
    latitude: -8.8147,
    longitude: 13.2302,
    popular: true,
  },
  {
    id: 'maianga',
    name: 'Maianga',
    district: 'Centro Urbano',
    x: 158,
    y: 162,
    latitude: -8.8364,
    longitude: 13.2372,
    popular: true,
  },
  {
    id: 'cazenga',
    name: 'Cazenga',
    district: 'Zona Norte',
    x: 266,
    y: 114,
    latitude: -8.8409,
    longitude: 13.2974,
    popular: true,
  },
  {
    id: 'morro-bento',
    name: 'Morro Bento',
    district: 'Samba · Sul',
    x: 108,
    y: 238,
    latitude: -8.9022,
    longitude: 13.1965,
    popular: true,
  },
  {
    id: 'talatona',
    name: 'Talatona',
    district: 'Luanda Sul',
    x: 170,
    y: 288,
    latitude: -8.9182,
    longitude: 13.1978,
    popular: true,
  },
  {
    id: 'kilamba',
    name: 'Kilamba',
    district: 'Centralidade Sul',
    x: 256,
    y: 332,
    latitude: -8.9995,
    longitude: 13.2715,
    popular: true,
  },
  {
    id: 'viana',
    name: 'Viana',
    district: 'Corredor Leste',
    x: 344,
    y: 178,
    latitude: -8.9036,
    longitude: 13.3712,
    popular: true,
  },
  {
    id: 'zango',
    name: 'Zango',
    district: 'Viana · Zango 0–4',
    x: 416,
    y: 254,
    latitude: -9.0352,
    longitude: 13.4375,
    popular: true,
  },
];

export const LUANDA_CORRIDOR_PRESETS: LuandaCorridorPreset[] = [
  {
    id: 'corridor-zango-mutamba',
    code: 'ZGO-MTB',
    originId: 'zango',
    destinationId: 'mutamba',
    originName: 'Zango',
    destinationName: 'Mutamba',
    distanceKm: 28,
    durationMin: 48,
    baseTotalFareKz: 4000,
    defaultSeats: 4,
  },
  {
    id: 'corridor-talatona-mutamba',
    code: 'TLT-MTB',
    originId: 'talatona',
    destinationId: 'mutamba',
    originName: 'Talatona',
    destinationName: 'Mutamba',
    distanceKm: 16,
    durationMin: 30,
    baseTotalFareKz: 3000,
    defaultSeats: 4,
  },
  {
    id: 'corridor-kilamba-maianga',
    code: 'KLB-MNG',
    originId: 'kilamba',
    destinationId: 'maianga',
    originName: 'Kilamba',
    destinationName: 'Maianga',
    distanceKm: 21,
    durationMin: 36,
    baseTotalFareKz: 3400,
    defaultSeats: 4,
  },
  {
    id: 'corridor-viana-mutamba',
    code: 'VNA-MTB',
    originId: 'viana',
    destinationId: 'mutamba',
    originName: 'Viana',
    destinationName: 'Mutamba',
    distanceKm: 20,
    durationMin: 38,
    baseTotalFareKz: 3200,
    defaultSeats: 4,
  },
  {
    id: 'corridor-morro-mutamba',
    code: 'MRB-MTB',
    originId: 'morro-bento',
    destinationId: 'mutamba',
    originName: 'Morro Bento',
    destinationName: 'Mutamba',
    distanceKm: 12,
    durationMin: 24,
    baseTotalFareKz: 2400,
    defaultSeats: 4,
  },
  {
    id: 'corridor-cazenga-mutamba',
    code: 'CZG-MTB',
    originId: 'cazenga',
    destinationId: 'mutamba',
    originName: 'Cazenga',
    destinationName: 'Mutamba',
    distanceKm: 11,
    durationMin: 25,
    baseTotalFareKz: 2200,
    defaultSeats: 4,
  },
];

export const RIDE_TIER_OPTIONS: RideTierOption[] = [
  {
    id: 'partilhada',
    label: 'Partilhada',
    subtitle: 'Divide o táxi por lugar no mesmo corredor',
    multiplier: 1,
    maxSeats: 4,
  },
  {
    id: 'padrao',
    label: 'Padrão',
    subtitle: 'Viagem direta com tarifa fixa anunciada',
    multiplier: 1.25,
    maxSeats: 4,
  },
  {
    id: 'conforto',
    label: 'Conforto',
    subtitle: 'Viatura climatizada e menos paragens',
    multiplier: 1.5,
    maxSeats: 3,
  },
];

const ROUNDING_STEP_KZ = 50;

export function roundToKambaGoStep(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return ROUNDING_STEP_KZ;
  return Math.max(ROUNDING_STEP_KZ, Math.floor(value / ROUNDING_STEP_KZ) * ROUNDING_STEP_KZ);
}

export function findLuandaZone(id: string): LuandaZone {
  return LUANDA_ZONES.find((zone) => zone.id === id) ?? LUANDA_ZONES[0];
}

export interface LuandaRideEstimate {
  origin: LuandaZone;
  destination: LuandaZone;
  tier: RideTierOption;
  distanceKm: number;
  durationMin: number;
  totalVehicleFareKz: number;
  pricePerSeatKz: number;
  estimatedTotalForSeatsKz: number;
  seats: number;
  matchedCorridorCode: string | null;
}

export function estimateLuandaRide(
  originId: string,
  destinationId: string,
  seats = 1,
  tierId: RideTierId = 'partilhada'
): LuandaRideEstimate {
  const origin = findLuandaZone(originId);
  const destination = findLuandaZone(
    destinationId === originId
      ? LUANDA_ZONES.find((z) => z.id !== originId)?.id ?? 'mutamba'
      : destinationId
  );
  const tier = RIDE_TIER_OPTIONS.find((t) => t.id === tierId) ?? RIDE_TIER_OPTIONS[0];
  const clampedSeats = Math.max(1, Math.min(tier.maxSeats, Math.round(seats)));

  const preset = LUANDA_CORRIDOR_PRESETS.find(
    (c) =>
      (c.originId === origin.id && c.destinationId === destination.id) ||
      (c.originId === destination.id && c.destinationId === origin.id)
  );

  const dx = (origin.x - destination.x) / 14;
  const dy = (origin.y - destination.y) / 14;
  const computedDistanceKm = Math.max(6, Math.round(Math.hypot(dx, dy) * 1.45));
  const distanceKm = preset ? preset.distanceKm : computedDistanceKm;
  const durationMin = preset
    ? preset.durationMin
    : Math.max(14, Math.round(distanceKm * 1.65 + 6));

  const baseVehicleFareKz = preset
    ? preset.baseTotalFareKz
    : Math.max(2000, Math.round((900 + distanceKm * 115) / 100) * 100);

  const totalVehicleFareKz =
    Math.round((baseVehicleFareKz * tier.multiplier) / ROUNDING_STEP_KZ) * ROUNDING_STEP_KZ;

  // Regra RN-080: partilha usa piso de 50 Kz por lugar anunciado (4 lugares base).
  // Em Padrão/Conforto, ajusta-se proporcionalmente mantendo transparência antes de confirmar.
  const referenceCapacity = tier.id === 'conforto' ? 3 : 4;
  const pricePerSeatKz =
    tier.id === 'partilhada'
      ? roundToKambaGoStep(totalVehicleFareKz / referenceCapacity)
      : roundToKambaGoStep(totalVehicleFareKz / Math.max(2, referenceCapacity - 1));

  return {
    origin,
    destination,
    tier,
    distanceKm,
    durationMin,
    totalVehicleFareKz,
    pricePerSeatKz,
    estimatedTotalForSeatsKz: pricePerSeatKz * clampedSeats,
    seats: clampedSeats,
    matchedCorridorCode: preset?.code ?? null,
  };
}
