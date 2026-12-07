import LuandaInteractiveMap from './web/LuandaInteractiveMap';

export interface PassengerMapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export default function PassengerMap(props: {
  region: PassengerMapRegion;
  showMarker: boolean;
  originId?: string;
  destinationId?: string;
  onSelectZone?: (zoneId: string) => void;
}) {
  return (
    <LuandaInteractiveMap
      originId={props.originId ?? 'zango'}
      destinationId={props.destinationId ?? 'mutamba'}
      onSelectZone={props.onSelectZone}
      compact
    />
  );
}
