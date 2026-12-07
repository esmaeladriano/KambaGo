import type { Metadata } from 'next';
import PortalDashboard from '../../components/next/PortalDashboard';

export const metadata: Metadata = { title: 'Motorista' };

export default function DriverPage() {
  return <PortalDashboard role="driver" />;
}
