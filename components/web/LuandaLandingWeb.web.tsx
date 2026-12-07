import { useState } from 'react';
import { Image } from 'react-native';
import { useRouter } from 'expo-router';
import {
  LUANDA_CORRIDOR_PRESETS,
  LUANDA_ZONES,
  RIDE_TIER_OPTIONS,
  estimateLuandaRide,
  type RideTierId,
} from '../../constants/luandaCorridors';
import { useAuthStore } from '../../store/useAuthStore';
import { demoQuickSwitchProfile } from '../../services/demo/demoService';
import { getIntegrationReadiness } from '../../services/supabase/client';
import { formatKz } from '../../utils/accountState';
import LuandaInteractiveMapWeb from './LuandaInteractiveMap.web';
import WebPortalHeaderWeb from './WebPortalHeader.web';

const HERO_IMAGE = require('../../assets/images/web/luanda-hero.jpg');
const DRIVER_IMAGE = require('../../assets/images/web/luanda-driver.jpg');
const SHARED_IMAGE = require('../../assets/images/web/luanda-shared.jpg');

export default function LuandaLandingWeb() {
  const router = useRouter();
  const readiness = getIntegrationReadiness();
  const {
    profile,
    isDemoMode,
    setDemoMode,
    setProfile,
    quickQuote,
    setQuickQuote,
  } = useAuthStore();

  const [mapSelectMode, setMapSelectMode] = useState<'origin' | 'destination'>('destination');

  const estimate = estimateLuandaRide(
    quickQuote.originId,
    quickQuote.destinationId,
    quickQuote.seats,
    quickQuote.tierId
  );

  const handleSelectZoneFromMap = (zoneId: string) => {
    if (mapSelectMode === 'origin') {
      if (zoneId === quickQuote.destinationId) {
        setQuickQuote({ originId: zoneId, destinationId: quickQuote.originId });
      } else {
        setQuickQuote({ originId: zoneId });
      }
      setMapSelectMode('destination');
    } else {
      if (zoneId === quickQuote.originId) {
        setQuickQuote({ destinationId: zoneId, originId: quickQuote.destinationId });
      } else {
        setQuickQuote({ destinationId: zoneId });
      }
    }
  };

  const handleSwapRoute = () => {
    setQuickQuote({
      originId: quickQuote.destinationId,
      destinationId: quickQuote.originId,
    });
  };

  const handleTierSelect = (tierId: RideTierId) => {
    const tier = RIDE_TIER_OPTIONS.find((t) => t.id === tierId);
    const maxSeats = tier?.maxSeats ?? 4;
    setQuickQuote({
      tierId,
      seats: Math.min(quickQuote.seats, maxSeats),
    });
  };

  const enterDemoAs = (role: 'passenger' | 'driver' | 'admin') => {
    setDemoMode(true);
    const demoProfile = demoQuickSwitchProfile(role);
    if (demoProfile) {
      setProfile(demoProfile);
      router.push(
        (role === 'driver' ? '/(driver)' : role === 'admin' ? '/admin' : '/(passenger)') as never
      );
    }
  };

  const handleRequestRideCta = () => {
    if (profile) {
      router.push(
        (profile.role === 'driver'
          ? '/(driver)'
          : profile.role === 'admin'
            ? '/admin'
            : '/(passenger)') as never
      );
      return;
    }
    router.push('/(auth)/register' as never);
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#FFFFFF', color: '#191919' }}>
      <WebPortalHeaderWeb variant="landing" onOpenSection={() => undefined} />

      {/* Hero + Quote Split */}
      <section
        id="passageiro"
        style={{
          background: 'linear-gradient(180deg, #FAFAFB 0%, #FFFFFF 100%)',
          borderBottom: '1px solid #ECEEF2',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '36px 20px 48px',
          }}
        >
          <div style={{ marginBottom: 24 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: '#C62828',
                letterSpacing: 0.4,
                marginBottom: 10,
              }}
            >
              Luanda, Angola · Táxi Partilhado · Pagamento em Kwanzas (AOA / Kz)
            </div>
            <h1
              style={{
                fontSize: 'clamp(2.1rem, 3.8vw, 3.25rem)',
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: -0.9,
                color: '#191919',
                margin: 0,
                maxWidth: 780,
              }}
            >
              Partilha o táxi em Luanda. Mais pessoas, menos custos.
            </h1>
            <p
              style={{
                fontSize: 16,
                lineHeight: 1.6,
                color: '#52525B',
                margin: '14px 0 0',
                maxWidth: 680,
              }}
            >
              Calcula o valor por lugar antes de entrar, acompanha o motorista confirmado no teu
              corredor habitual e viaja com preço claro em Kwanzas.
            </p>
          </div>

          <div className="kambago-hero-grid">
            {/* Left: Quick Quote & Ride Request Card */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E5E7EB',
                borderRadius: 24,
                padding: 22,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
                boxShadow: '0 10px 30px rgba(25, 25, 25, 0.05)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 16, fontWeight: 800, color: '#191919' }}>
                    Cotação rápida em Luanda
                  </span>
                  <button
                    type="button"
                    onClick={handleSwapRoute}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: '1px solid #E5E7EB',
                      backgroundColor: '#F9FAFB',
                      color: '#191919',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Inverter ⇄
                  </button>
                </div>

                {/* Origin + Destination selectors */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label
                      htmlFor="hero-origin"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#52525B',
                        marginBottom: 6,
                      }}
                    >
                      <span>Origem</span>
                      <button
                        type="button"
                        onClick={() => setMapSelectMode('origin')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          fontSize: 11,
                          fontWeight: 700,
                          color: mapSelectMode === 'origin' ? '#16A34A' : '#747474',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        Mapa
                      </button>
                    </label>
                    <select
                      id="hero-origin"
                      value={quickQuote.originId}
                      onChange={(e) => {
                        const nextOrigin = e.target.value;
                        if (nextOrigin === quickQuote.destinationId) {
                          setQuickQuote({
                            originId: nextOrigin,
                            destinationId: quickQuote.originId,
                          });
                        } else {
                          setQuickQuote({ originId: nextOrigin });
                        }
                      }}
                      style={selectStyle}
                    >
                      {LUANDA_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="hero-destination"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#52525B',
                        marginBottom: 6,
                      }}
                    >
                      <span>Destino</span>
                      <button
                        type="button"
                        onClick={() => setMapSelectMode('destination')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          fontSize: 11,
                          fontWeight: 700,
                          color: mapSelectMode === 'destination' ? '#E53935' : '#747474',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        Mapa
                      </button>
                    </label>
                    <select
                      id="hero-destination"
                      value={quickQuote.destinationId}
                      onChange={(e) => {
                        const nextDest = e.target.value;
                        if (nextDest === quickQuote.originId) {
                          setQuickQuote({
                            destinationId: nextDest,
                            originId: quickQuote.destinationId,
                          });
                        } else {
                          setQuickQuote({ destinationId: nextDest });
                        }
                      }}
                      style={selectStyle}
                    >
                      {LUANDA_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Popular corridor shortcuts */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {LUANDA_CORRIDOR_PRESETS.slice(0, 4).map((preset) => {
                    const active =
                      preset.originId === quickQuote.originId &&
                      preset.destinationId === quickQuote.destinationId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setQuickQuote({
                            originId: preset.originId,
                            destinationId: preset.destinationId,
                          })
                        }
                        style={{
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: active ? '1px solid #E53935' : '1px solid #E5E7EB',
                          backgroundColor: active ? '#FEF2F2' : '#F9FAFB',
                          color: active ? '#C62828' : '#3F3F46',
                          fontSize: 12,
                          fontWeight: active ? 700 : 600,
                          cursor: 'pointer',
                        }}
                      >
                        {preset.originName} → {preset.destinationName}
                      </button>
                    );
                  })}
                </div>

                {/* Ride Tier options */}
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#52525B',
                      marginBottom: 8,
                    }}
                  >
                    Categoria da viagem
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {RIDE_TIER_OPTIONS.map((tier) => {
                      const tierEst = estimateLuandaRide(
                        quickQuote.originId,
                        quickQuote.destinationId,
                        1,
                        tier.id
                      );
                      const selected = quickQuote.tierId === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => handleTierSelect(tier.id)}
                          style={{
                            textAlign: 'left',
                            padding: '10px 10px',
                            borderRadius: 12,
                            border: selected ? '1.5px solid #E53935' : '1px solid #E5E7EB',
                            backgroundColor: selected ? '#FEF2F2' : '#FFFFFF',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 800,
                              color: selected ? '#C62828' : '#191919',
                            }}
                          >
                            {tier.label}
                          </span>
                          <span
                            className="kambago-mono"
                            style={{ fontSize: 13, fontWeight: 700, color: '#191919' }}
                          >
                            {formatKz(tierEst.pricePerSeatKz)}
                          </span>
                          <span style={{ fontSize: 11, color: '#747474' }}>por lugar</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Seats stepper + transparent calculation */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 14,
                    backgroundColor: '#F7F7F8',
                    border: '1px solid #E5E7EB',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, color: '#52525B', fontWeight: 600 }}>
                      Lugares a reservar
                    </div>
                    <div style={{ fontSize: 11, color: '#747474', marginTop: 2 }}>
                      {estimate.tier.subtitle}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <button
                      type="button"
                      aria-label="Diminuir lugares"
                      onClick={() =>
                        setQuickQuote({ seats: Math.max(1, quickQuote.seats - 1) })
                      }
                      style={stepperBtnStyle}
                    >
                      −
                    </button>
                    <span
                      className="kambago-mono"
                      style={{
                        minWidth: 20,
                        textAlign: 'center',
                        fontSize: 16,
                        fontWeight: 800,
                      }}
                    >
                      {estimate.seats}
                    </span>
                    <button
                      type="button"
                      aria-label="Aumentar lugares"
                      onClick={() =>
                        setQuickQuote({
                          seats: Math.min(estimate.tier.maxSeats, quickQuote.seats + 1),
                        })
                      }
                      style={stepperBtnStyle}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Fare Summary Box */}
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 14,
                    backgroundColor: '#191919',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, color: '#D4D4D8', fontWeight: 500 }}>
                      Total estimado · Dinheiro ao motorista
                    </div>
                    <div
                      className="kambago-tabular"
                      style={{ fontSize: 13, color: '#F4F4F5', marginTop: 4 }}
                    >
                      {formatKz(estimate.pricePerSeatKz)} × {estimate.seats}{' '}
                      {estimate.seats === 1 ? 'lugar' : 'lugares'} · ~{estimate.durationMin} min
                    </div>
                  </div>
                  <div
                    className="kambago-mono"
                    style={{ fontSize: 22, fontWeight: 700, color: '#FFFFFF', whiteSpace: 'nowrap' }}
                  >
                    {formatKz(estimate.estimatedTotalForSeatsKz)}
                  </div>
                </div>
              </div>

              {/* Primary CTA + Demo quick-launch */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  onClick={handleRequestRideCta}
                  style={{
                    width: '100%',
                    padding: '15px 18px',
                    borderRadius: 14,
                    border: 'none',
                    backgroundColor: '#E53935',
                    color: '#FFFFFF',
                    fontSize: 15,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {profile ? 'Abrir painel e pedir corrida' : 'Criar conta e pedir corrida'}
                </button>
                {!profile && (
                  <button
                    type="button"
                    onClick={() => enterDemoAs('passenger')}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 12,
                      border: '1px solid #E5E7EB',
                      backgroundColor: '#FFFFFF',
                      color: '#191919',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Explorar agora como Passageiro (Modo Demonstração)
                  </button>
                )}
              </div>
            </div>

            {/* Right: Interactive Luanda Map */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <LuandaInteractiveMapWeb
                originId={quickQuote.originId}
                destinationId={quickQuote.destinationId}
                seats={estimate.seats}
                tierId={quickQuote.tierId}
                selectionMode={mapSelectMode}
                onSelectZone={handleSelectZoneFromMap}
              />
            </div>
          </div>

          {/* Wide Editorial Mobility Banner */}
          <div className="kambago-editorial-banner">
            <div style={{ padding: '26px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#C62828', letterSpacing: 0.6 }}>
                MOBILIDADE PARTILHADA EM LUANDA
              </div>
              <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: '#191919', lineHeight: 1.25 }}>
                Uma só rota, custo dividido e matrícula confirmada antes do embarque
              </h2>
              <p style={{ fontSize: 14, color: '#52525B', margin: 0, lineHeight: 1.6 }}>
                Dos bairros periféricos ao centro da cidade — Zango, Viana, Kilamba, Talatona e
                Cazenga ligados à Mutamba e Maianga com regras transparentes em Kwanzas.
              </p>
              <div style={{ display: 'flex', gap: 18, marginTop: 4, flexWrap: 'wrap' }}>
                <div>
                  <div className="kambago-mono" style={{ fontSize: 18, fontWeight: 700, color: '#191919' }}>
                    50 Kz
                  </div>
                  <div style={{ fontSize: 12, color: '#747474' }}>Passo de arredondamento transparente</div>
                </div>
                <div>
                  <div className="kambago-mono" style={{ fontSize: 18, fontWeight: 700, color: '#191919' }}>
                    0 Kz
                  </div>
                  <div style={{ fontSize: 12, color: '#747474' }}>Taxa de cancelamento na v1</div>
                </div>
                <div>
                  <div className="kambago-mono" style={{ fontSize: 18, fontWeight: 700, color: '#191919' }}>
                    8 zonas
                  </div>
                  <div style={{ fontSize: 12, color: '#747474' }}>Bairros e corredores ativos</div>
                </div>
              </div>
            </div>
            <div style={{ position: 'relative', minHeight: 230, overflow: 'hidden' }}>
              <Image
                source={HERO_IMAGE}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
                accessibilityLabel="Táxi urbano na Marginal de Luanda ao amanhecer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Como Funciona */}
      <section id="como-funciona" style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #ECEEF2' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '64px 20px' }}>
          <div style={{ maxWidth: 640, marginBottom: 34 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#C62828', letterSpacing: 0.8 }}>
              COMO FUNCIONA NA WEB E NO TELEMÓVEL
            </div>
            <h2 style={{ fontSize: 30, fontWeight: 800, margin: '8px 0 0', letterSpacing: -0.5 }}>
              Do pedido ao pagamento em dinheiro, sem surpresas no preço
            </h2>
          </div>

          <div className="kambago-how-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[
                {
                  num: '01',
                  title: 'Cria a tua conta e confirma o e-mail',
                  body: 'Regista-te com nome, telefone (+244) e e-mail. Após validar o código de 6 dígitos, o perfil de passageiro fica ativo de imediato.',
                },
                {
                  num: '02',
                  title: 'Escolhe o corredor e reserva os teus lugares',
                  body: 'Seleciona origem e destino em Luanda, vê o valor fixo por lugar em Kz e envia a solicitação ao motorista com lugares livres.',
                },
                {
                  num: '03',
                  title: 'Recebe a matrícula e acompanha o embarque',
                  body: 'Quando o motorista aceita, vês o nome do motorista, marca do carro e matrícula antes de entrar na viatura.',
                },
                {
                  num: '04',
                  title: 'Paga em dinheiro no final da viagem',
                  body: 'O valor combinado no pedido é mantido até à conclusão da corrida. Sem cobranças escondidas nem taxas de cancelamento antecipado.',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '48px 1fr',
                    gap: 14,
                    padding: 18,
                    borderRadius: 16,
                    border: '1px solid #E5E7EB',
                    backgroundColor: '#FAFAFB',
                  }}
                >
                  <span
                    className="kambago-mono"
                    style={{ fontSize: 18, fontWeight: 700, color: '#E53935' }}
                  >
                    {step.num}
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#191919' }}>
                      {step.title}
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.55, color: '#52525B' }}>
                      {step.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                borderRadius: 20,
                overflow: 'hidden',
                border: '1px solid #E5E7EB',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#F7F7F8',
              }}
            >
              <div style={{ flex: 1, minHeight: 300 }}>
                <Image
                  source={SHARED_IMAGE}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                  accessibilityLabel="Passageiros a embarcar num táxi partilhado em Luanda"
                />
              </div>
              <div style={{ padding: 20, backgroundColor: '#FFFFFF', borderTop: '1px solid #E5E7EB' }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#191919' }}>
                  Exemplo real de partilha (regra KambaGo)
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.6, color: '#52525B' }}>
                  Num corredor de 3.000 Kz com 4 lugares, cada lugar custa 750 Kz. Se reservares 2
                  lugares pagas 1.500 Kz — mesmo que o carro siga apenas contigo, o preço anunciado
                  não sobe.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Corredores de Luanda */}
      <section id="corredores" style={{ backgroundColor: '#F7F7F8', borderBottom: '1px solid #ECEEF2' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '64px 20px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
              gap: 16,
              marginBottom: 28,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#C62828', letterSpacing: 0.8 }}>
                CORREDORES PRINCIPAIS DE LUANDA
              </div>
              <h2 style={{ fontSize: 30, fontWeight: 800, margin: '8px 0 0', letterSpacing: -0.5 }}>
                Rotas frequentes com tarifa de referência por lugar
              </h2>
            </div>
            <span style={{ fontSize: 13, color: '#52525B' }}>
              Clica num corredor para simular no mapa acima
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 14,
            }}
          >
            {LUANDA_CORRIDOR_PRESETS.map((corridor) => {
              const est = estimateLuandaRide(
                corridor.originId,
                corridor.destinationId,
                1,
                'partilhada'
              );
              const selected =
                quickQuote.originId === corridor.originId &&
                quickQuote.destinationId === corridor.destinationId;
              return (
                <button
                  key={corridor.id}
                  type="button"
                  onClick={() => {
                    setQuickQuote({
                      originId: corridor.originId,
                      destinationId: corridor.destinationId,
                      tierId: 'partilhada',
                    });
                    if (typeof document !== 'undefined') {
                      document.getElementById('passageiro')?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  style={{
                    textAlign: 'left',
                    padding: 18,
                    borderRadius: 18,
                    border: selected ? '1.5px solid #E53935' : '1px solid #E5E7EB',
                    backgroundColor: '#FFFFFF',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 16, fontWeight: 800, color: '#191919' }}>
                      {corridor.originName} → {corridor.destinationName}
                    </span>
                    <span
                      className="kambago-mono"
                      style={{ fontSize: 12, fontWeight: 700, color: '#747474' }}
                    >
                      {corridor.code}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span className="kambago-tabular" style={{ fontSize: 13, color: '#52525B' }}>
                      {corridor.distanceKm} km · ~{corridor.durationMin} min
                    </span>
                    <span
                      className="kambago-mono"
                      style={{ fontSize: 17, fontWeight: 700, color: '#C62828' }}
                    >
                      {formatKz(est.pricePerSeatKz)} / lugar
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#747474', borderTop: '1px solid #F1F2F4', paddingTop: 8 }}>
                    Valor base da viatura ({corridor.defaultSeats} lugares):{' '}
                    <strong style={{ color: '#191919' }}>{formatKz(corridor.baseTotalFareKz)}</strong>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Segurança e Motorista */}
      <section id="seguranca" style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #ECEEF2' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '64px 20px' }}>
          <div style={{ maxWidth: 680, marginBottom: 30 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#C62828', letterSpacing: 0.8 }}>
              SEGURANÇA E TRANSPARÊNCIA
            </div>
            <h2 style={{ fontSize: 30, fontWeight: 800, margin: '8px 0 0', letterSpacing: -0.5 }}>
              Verificação por e-mail e aprovação administrativa rigorosa
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
            }}
          >
            {[
              {
                title: 'Confirmação por e-mail (6 dígitos)',
                body: 'Todos os utilizadores validam o e-mail com código de 6 dígitos antes de operar na plataforma.',
              },
              {
                title: 'Motoristas e veículos revistos',
                body: 'Um motorista não fica ativo apenas ao validar o e-mail — exige aprovação administrativa e matrícula verificada.',
              },
              {
                title: 'Privacidade e proteção de dados',
                body: 'Os detalhes da viatura só são mostrados após aceitação da reserva e podes gerir os teus dados em Termos e Privacidade.',
              },
            ].map((card) => (
              <div
                key={card.title}
                style={{
                  padding: 20,
                  borderRadius: 18,
                  border: '1px solid #E5E7EB',
                  backgroundColor: '#FAFAFB',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 800, color: '#191919' }}>{card.title}</div>
                <p style={{ margin: '8px 0 0', fontSize: 14, color: '#52525B', lineHeight: 1.6 }}>
                  {card.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Motorista Section */}
      <section id="motorista" style={{ backgroundColor: '#191919', color: '#FFFFFF' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '64px 20px' }}>
          <div className="kambago-driver-grid">
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#F87171', letterSpacing: 0.8 }}>
                PARA MOTORISTAS E TAXISTAS EM LUANDA
              </div>
              <h2 style={{ fontSize: 32, fontWeight: 800, margin: 0, lineHeight: 1.15 }}>
                Conduz nos teus corredores habituais e enche os lugares vagos
              </h2>
              <p style={{ fontSize: 15, color: '#D4D4D8', lineHeight: 1.6, margin: 0 }}>
                Publica partida, corredor e número de lugares legais da tua viatura. Aceita
                reservas, gere o embarque e confirma os pagamentos recebidos em dinheiro diretamente
                no painel de motorista.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 6 }}>
                <button
                  type="button"
                  onClick={() => router.push('/(auth)/register' as never)}
                  style={{
                    padding: '13px 20px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: '#E53935',
                    color: '#FFFFFF',
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Candidatar-me como Motorista
                </button>
                <button
                  type="button"
                  onClick={() => enterDemoAs('driver')}
                  style={{
                    padding: '13px 20px',
                    borderRadius: 12,
                    border: '1px solid #52525B',
                    backgroundColor: 'transparent',
                    color: '#FFFFFF',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Testar Painel Motorista (Demo)
                </button>
              </div>
            </div>

            <div
              style={{
                borderRadius: 20,
                overflow: 'hidden',
                border: '1px solid #3F3F46',
                minHeight: 280,
              }}
            >
              <Image
                source={DRIVER_IMAGE}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
                accessibilityLabel="Motorista parceiro KambaGo em Luanda"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Sandbox / Demo Quick Switch Bar */}
      <section style={{ backgroundColor: '#F7F7F8', borderBottom: '1px solid #E5E7EB' }}>
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '28px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#191919' }}>
              Ambiente de Teste Web ({readiness.supabaseConfigured ? 'Supabase ligado + Modo Demo disponível' : 'Modo Demonstração Local'})
            </div>
            <div style={{ fontSize: 13, color: '#52525B', marginTop: 4 }}>
              {isDemoMode
                ? 'Modo Demonstração Local ativo: criação de conta usa código 123456, recuperação de senha e viagens funcionam localmente.'
                : 'Podes iniciar sessão com a tua conta Supabase ou testar instantaneamente um dos perfis de demonstração.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => enterDemoAs('passenger')} style={demoBtnStyle}>
              Demo: Passageiro
            </button>
            <button type="button" onClick={() => enterDemoAs('driver')} style={demoBtnStyle}>
              Demo: Motorista
            </button>
            <button type="button" onClick={() => enterDemoAs('admin')} style={demoBtnStyle}>
              Demo: Admin
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer style={{ backgroundColor: '#FFFFFF' }}>
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '28px 20px 40px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#191919' }}>KambaGo</div>
            <div style={{ fontSize: 13, color: '#747474', marginTop: 4 }}>
              Luanda, Angola · Partilha de táxi por corredor · Moeda: AOA (Kz)
            </div>
          </div>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => router.push('/(auth)/login' as never)}
              style={footerLinkStyle}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => router.push('/(auth)/register' as never)}
              style={footerLinkStyle}
            >
              Criar conta
            </button>
            <button
              type="button"
              onClick={() => router.push('/(auth)/forgot-password' as never)}
              style={footerLinkStyle}
            >
              Recuperar senha
            </button>
            <button
              type="button"
              onClick={() => router.push('/profile/privacy-legal' as never)}
              style={footerLinkStyle}
            >
              Termos e Privacidade
            </button>
          </div>
        </div>
      </footer>

      <style
        dangerouslySetInnerHTML={{
          __html: `
            .kambago-hero-grid {
              display: grid;
              grid-template-columns: minmax(340px, 450px) 1fr;
              gap: 20px;
              align-items: stretch;
            }
            .kambago-editorial-banner {
              margin-top: 22px;
              border-radius: 22px;
              border: 1px solid #E5E7EB;
              background-color: #FFFFFF;
              overflow: hidden;
              display: grid;
              grid-template-columns: 1.2fr 1fr;
              align-items: stretch;
            }
            .kambago-how-grid, .kambago-driver-grid {
              display: grid;
              grid-template-columns: 1.1fr 0.9fr;
              gap: 24px;
              align-items: stretch;
            }
            @media (max-width: 920px) {
              .kambago-hero-grid,
              .kambago-editorial-banner,
              .kambago-how-grid,
              .kambago-driver-grid {
                grid-template-columns: 1fr !important;
              }
            }
          `,
        }}
      />
    </div>
  );
}

const selectStyle = {
  width: '100%',
  height: 44,
  padding: '0 12px',
  borderRadius: 12,
  border: '1px solid #D1D5DB',
  backgroundColor: '#FFFFFF',
  color: '#191919',
  fontSize: 14,
  fontWeight: 600,
};

const stepperBtnStyle = {
  width: 34,
  height: 34,
  borderRadius: 10,
  border: '1px solid #D1D5DB',
  backgroundColor: '#FFFFFF',
  color: '#191919',
  fontSize: 17,
  fontWeight: 700,
  cursor: 'pointer',
};

const demoBtnStyle = {
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid #D1D5DB',
  backgroundColor: '#FFFFFF',
  color: '#191919',
  fontSize: 13,
  fontWeight: 700,
  cursor: 'pointer',
};

const footerLinkStyle = {
  background: 'none',
  border: 'none',
  padding: 0,
  fontSize: 13,
  fontWeight: 600,
  color: '#52525B',
  cursor: 'pointer',
};
