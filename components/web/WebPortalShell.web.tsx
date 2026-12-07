import { useAuthStore } from '../../store/useAuthStore';
import { ptAO } from '../../locales/pt-AO';
import type { WebPortalShellProps } from './WebPortalShell';
import WebPortalHeaderWeb from './WebPortalHeader.web';

export default function WebPortalShellWeb({
  children,
  sectionTitle,
  subtitle,
}: WebPortalShellProps) {
  const { profile, isDemoMode, setDemoMode } = useAuthStore();

  const statusColor =
    profile?.accountStatus === 'ativa'
      ? '#15803D'
      : profile?.accountStatus === 'suspensa'
        ? '#B91C1C'
        : '#B45309';

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F7F7F8', display: 'flex', flexDirection: 'column' }}>
      <WebPortalHeaderWeb variant={profile ? 'portal' : 'auth'} />

      {(sectionTitle || profile) && (
        <div style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #E5E7EB' }}>
          <div
            style={{
              maxWidth: 1180,
              margin: '0 auto',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: '#747474', fontWeight: 600 }}>
                KambaGo · Luanda{profile ? ` · ${ptAO.profile.roles[profile.role]}` : ''}
              </div>
              {sectionTitle && (
                <h1 style={{ fontSize: 22, fontWeight: 800, margin: '4px 0 0', color: '#191919' }}>
                  {sectionTitle}
                </h1>
              )}
              {subtitle && (
                <p style={{ fontSize: 13, color: '#52525B', margin: '4px 0 0' }}>{subtitle}</p>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              {profile && (
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: statusColor,
                    padding: '6px 12px',
                    borderRadius: 10,
                    backgroundColor: '#F9FAFB',
                    border: '1px solid #E5E7EB',
                  }}
                >
                  Conta: {ptAO.profile.statuses[profile.accountStatus].label}
                </div>
              )}
              {isDemoMode && (
                <button
                  type="button"
                  onClick={() => setDemoMode(false)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 10,
                    border: '1px solid #FECACA',
                    backgroundColor: '#FEF2F2',
                    color: '#991B1B',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Modo Demo Ativo
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1180,
          margin: '0 auto',
          padding: '20px 16px 40px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {children}
      </main>
    </div>
  );
}
