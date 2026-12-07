import type { PropsWithChildren } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { getIntegrationReadiness } from '../../services/supabase/client';
import WebPortalHeaderWeb from './WebPortalHeader.web';

export default function WebAuthShellWeb({ children }: PropsWithChildren) {
  const { isDemoMode, setDemoMode } = useAuthStore();
  const readiness = getIntegrationReadiness();

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#F7F7F8', display: 'flex', flexDirection: 'column' }}>
      <WebPortalHeaderWeb variant="auth" />
      <div
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 600,
          margin: '0 auto',
          padding: '28px 16px 48px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 14px',
            borderRadius: 12,
            backgroundColor: isDemoMode ? '#FEF2F2' : '#FFFFFF',
            border: isDemoMode ? '1px solid #FECACA' : '1px solid #E5E7EB',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 12, color: isDemoMode ? '#991B1B' : '#52525B', fontWeight: 600 }}>
            {isDemoMode
              ? 'Modo Demonstração Local ativo (código OTP: 123456 · contas de teste locais)'
              : readiness.supabaseConfigured
                ? 'Ligação ao Supabase ativa para autenticação real'
                : 'Supabase por configurar neste ambiente'}
          </div>
          <button
            type="button"
            onClick={() => setDemoMode(!isDemoMode)}
            style={{
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid #D1D5DB',
              backgroundColor: '#FFFFFF',
              color: '#191919',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {isDemoMode ? 'Usar Supabase Real' : 'Ativar Modo Demo'}
          </button>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E5E7EB',
            borderRadius: 20,
            overflow: 'hidden',
            boxShadow: '0 8px 28px rgba(25,25,25,0.05)',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
