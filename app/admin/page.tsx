import type { Metadata } from 'next';
import PortalDashboard from '../../components/next/PortalDashboard';

export const metadata: Metadata = { title: 'Administração' };

export default function AdminPage() {
  return <PortalDashboard role="admin" />;
}
