import { useState } from 'react';
import { useRouter, usePathname } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { signOutUser } from '../../services/auth/authService';
import { preferencesStorage } from '../../services/supabase/deviceStorage';
import type { WebPortalHeaderProps } from './WebPortalHeader';

export default function WebPortalHeaderWeb({
  variant = 'portal',
  onOpenSection,
}: WebPortalHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, setProfile, isDemoMode, setDemoMode } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = (href: string) => {
    setMobileMenuOpen(false);
    router.push(href as never);
  };

  const handleAnchorOrNav = (sectionId: string, fallbackRoute: string) => {
    setMobileMenuOpen(false);
    if (onOpenSection && typeof document !== 'undefined') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    router.push(fallbackRoute as never);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await signOutUser();
    await preferencesStorage.removeItem('kambago_pending_verification_email');
    setProfile(null);
    router.replace('/(auth)/welcome');
  };

  const portalNavItems =
    profile?.role === 'driver'
      ? [
          { label: 'Painel Motorista', href: '/(driver)' },
          { label: 'Viagens', href: '/(driver)/trips' },
          { label: 'Ganhos', href: '/(driver)/earnings' },
          { label: 'Perfil', href: '/profile' },
        ]
      : profile?.role === 'admin'
        ? [
            { label: 'Administração', href: '/admin' },
            { label: 'Passageiro', href: '/(passenger)' },
            { label: 'Perfil', href: '/profile' },
          ]
        : [
            { label: 'Pedir Corrida', href: '/(passenger)' },
            { label: 'Minhas Viagens', href: '/(passenger)/trips' },
            { label: 'Atividade', href: '/(passenger)/activity' },
            { label: 'Perfil', href: '/profile' },
          ];

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        backgroundColor: 'rgba(255, 255, 255, 0.96)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid #E5E7EB',
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          padding: '0 20px',
          height: 68,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        {/* Zone 1: Brand lockup (pure, no decorative pills/subtext) */}
        <button
          type="button"
          onClick={() => navigate(profile ? (profile.role === 'driver' ? '/(driver)' : profile.role === 'admin' ? '/admin' : '/(passenger)') : '/')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: '#E53935',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 17,
              letterSpacing: -0.5,
            }}
          >
            K
          </span>
          <span
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: '#191919',
              letterSpacing: -0.4,
            }}
          >
            KambaGo
          </span>
        </button>

        {/* Zone 2: Center single-line nav links (desktop) */}
        <nav
          className="kambago-desktop-nav"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            flexWrap: 'nowrap',
            overflow: 'hidden',
          }}
          aria-label="Navegação principal"
        >
          {profile && variant === 'portal' ? (
            portalNavItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href.replace('/(', '/')));
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigate(item.href)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '6px 2px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    fontSize: 14,
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? '#C62828' : '#191919',
                    borderBottom: isActive ? '2px solid #E53935' : '2px solid transparent',
                  }}
                >
                  {item.label}
                </button>
              );
            })
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('passageiro', '/')}
                style={navLinkStyle}
              >
                Passageiro
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('motorista', '/')}
                style={navLinkStyle}
              >
                Motorista
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('como-funciona', '/')}
                style={navLinkStyle}
              >
                Como Funciona
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('corredores', '/')}
                style={navLinkStyle}
              >
                Corredores
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('seguranca', '/')}
                style={navLinkStyle}
              >
                Segurança
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Right actions */}
        <div
          className="kambago-desktop-actions"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexShrink: 0,
          }}
        >
          {profile ? (
            <>
              <span
                style={{
                  fontSize: 13,
                  color: '#52525B',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {profile.fullName.split(' ')[0]}
                {isDemoMode ? ' · Demo' : ''}
              </span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                style={{
                  padding: '9px 14px',
                  borderRadius: 10,
                  border: '1px solid #E5E7EB',
                  backgroundColor: '#FFFFFF',
                  color: '#191919',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Sair
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setDemoMode(!isDemoMode);
                }}
                title="Alternar entre conta real Supabase e Modo Demonstração Local"
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: isDemoMode ? '1px solid #C62828' : '1px solid #E5E7EB',
                  backgroundColor: isDemoMode ? '#FEF2F2' : '#FFFFFF',
                  color: isDemoMode ? '#C62828' : '#52525B',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {isDemoMode ? 'Modo Demo: Ativo' : 'Modo Demo'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/(auth)/login')}
                style={{
                  padding: '9px 14px',
                  borderRadius: 10,
                  border: '1px solid #E5E7EB',
                  backgroundColor: '#FFFFFF',
                  color: '#191919',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => navigate('/(auth)/register')}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: '#E53935',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Criar conta
              </button>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="kambago-mobile-toggle"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          style={{
            display: 'none',
            padding: '8px 12px',
            borderRadius: 10,
            border: '1px solid #E5E7EB',
            backgroundColor: '#FFFFFF',
            color: '#191919',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {mobileMenuOpen ? 'Fechar' : 'Menu'}
        </button>
      </div>

      {/* Responsive CSS media rule */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media (max-width: 860px) {
              .kambago-desktop-nav, .kambago-desktop-actions { display: none !important; }
              .kambago-mobile-toggle { display: inline-flex !important; align-items: center; }
            }
          `,
        }}
      />

      {mobileMenuOpen && (
        <div
          style={{
            borderTop: '1px solid #E5E7EB',
            backgroundColor: '#FFFFFF',
            padding: '16px 20px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {profile && variant === 'portal' ? (
            portalNavItems.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => navigate(item.href)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid #E5E7EB',
                  backgroundColor: '#F9FAFB',
                  color: '#191919',
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                {item.label}
              </button>
            ))
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('passageiro', '/')}
                style={mobileNavBtnStyle}
              >
                Passageiro · Pedir corrida
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('motorista', '/')}
                style={mobileNavBtnStyle}
              >
                Motorista · Conduzir em Luanda
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('como-funciona', '/')}
                style={mobileNavBtnStyle}
              >
                Como Funciona
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('corredores', '/')}
                style={mobileNavBtnStyle}
              >
                Corredores de Luanda
              </button>
              <button
                type="button"
                onClick={() => handleAnchorOrNav('seguranca', '/')}
                style={mobileNavBtnStyle}
              >
                Segurança e Verificação
              </button>
            </>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
            {profile ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: 12,
                  border: '1px solid #C62828',
                  backgroundColor: '#FFFFFF',
                  color: '#C62828',
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                Terminar sessão ({profile.fullName.split(' ')[0]})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/(auth)/login')}
                  style={{
                    flex: 1,
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: '1px solid #D1D5DB',
                    backgroundColor: '#FFFFFF',
                    color: '#191919',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/(auth)/register')}
                  style={{
                    flex: 1,
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: '#E53935',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Criar conta
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

const navLinkStyle = {
  background: 'none',
  border: 'none',
  padding: '6px 2px',
  cursor: 'pointer',
  whiteSpace: 'nowrap' as const,
  fontSize: 14,
  fontWeight: 600,
  color: '#191919',
};

const mobileNavBtnStyle = {
  textAlign: 'left' as const,
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid #E5E7EB',
  backgroundColor: '#F9FAFB',
  color: '#191919',
  fontWeight: 600,
  fontSize: 14,
  cursor: 'pointer',
};
