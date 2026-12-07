import type { Metadata } from 'next';
import PortalDashboard from '../../components/next/PortalDashboard';

export const metadata: Metadata = { title: 'Passageiro' };

export default function PassengerPage() {
  return <PortalDashboard role="passenger" />;
}
