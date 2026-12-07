import { useState } from 'react';
import {
  LUANDA_ZONES,
  estimateLuandaRide,
  type LuandaZone,
} from '../../constants/luandaCorridors';
import { formatKz } from '../../utils/accountState';
import type { LuandaInteractiveMapProps } from './LuandaInteractiveMap';

export default function LuandaInteractiveMapWeb({
  originId,
  destinationId,
  seats = 1,
  tierId = 'partilhada',
  onSelectZone,
  selectionMode = 'destination',
  compact = false,
}: LuandaInteractiveMapProps) {
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const estimate = estimateLuandaRide(originId, destinationId, seats, tierId);
  const { origin, destination } = estimate;

  const midX = (origin.x + destination.x) / 2;
  const midY = (origin.y + destination.y) / 2 - 34;
  const routePath = `M ${origin.x} ${origin.y} Q ${midX} ${midY} ${destination.x} ${destination.y}`;

  const handleZoneClick = (zone: LuandaZone) => {
    onSelectZone?.(zone.id);
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: compact ? 300 : 440,
        borderRadius: 24,
        overflow: 'hidden',
        border: '1px solid #E5E7EB',
        backgroundColor: '#F3F4F6',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top interactive strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 16px',
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E5E7EB',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              backgroundColor: '#E53935',
              display: 'inline-block',
            }}
          />
          <span style={{ fontSize: 13, fontWeight: 700, color: '#191919' }}>
            Mapa de Corredores · Luanda
          </span>
        </div>
        {onSelectZone ? (
          <span style={{ fontSize: 12, color: '#52525B', fontWeight: 500 }}>
            Clica num bairro para definir{' '}
            <strong style={{ color: '#191919' }}>
              {selectionMode === 'origin' ? 'origem' : 'destino'}
            </strong>
          </span>
        ) : (
          <span style={{ fontSize: 12, color: '#52525B', fontWeight: 500 }}>
            {origin.name} → {destination.name}
          </span>
        )}
      </div>

      {/* Interactive SVG Map Canvas */}
      <div style={{ position: 'relative', flex: 1, minHeight: compact ? 220 : 320 }}>
        <svg
          viewBox="0 0 500 380"
          preserveAspectRatio="xMidYMid slice"
          style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
          role="img"
          aria-label={`Mapa interactivo de Luanda com rota de ${origin.name} para ${destination.name}`}
        >
          <defs>
            <linearGradient id="luanda-sea" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DCEEFB" />
              <stop offset="100%" stopColor="#CBE4F8" />
            </linearGradient>
            <linearGradient id="luanda-land" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F9FAFB" />
              <stop offset="100%" stopColor="#F1F2F4" />
            </linearGradient>
            <filter id="pin-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#191919" floodOpacity="0.18" />
            </filter>
          </defs>

          {/* Landmass */}
          <rect width="500" height="380" fill="url(#luanda-land)" />

          {/* Subtle urban grid */}
          <g stroke="#E5E7EB" strokeWidth="1" opacity="0.65">
            <line x1="0" y1="75" x2="500" y2="75" />
            <line x1="0" y1="150" x2="500" y2="150" />
            <line x1="0" y1="225" x2="500" y2="225" />
            <line x1="0" y1="300" x2="500" y2="300" />
            <line x1="100" y1="0" x2="100" y2="380" />
            <line x1="200" y1="0" x2="200" y2="380" />
            <line x1="300" y1="0" x2="300" y2="380" />
            <line x1="400" y1="0" x2="400" y2="380" />
          </g>

          {/* Atlantic Ocean & Baía de Luanda */}
          <path
            d="M 0 0 L 128 0 Q 108 42 126 76 Q 102 108 98 148 Q 76 196 86 254 Q 72 315 92 380 L 0 380 Z"
            fill="url(#luanda-sea)"
          />
          {/* Ilha de Luanda peninsula */}
          <path
            d="M 96 42 Q 112 72 102 114"
            fill="none"
            stroke="#F4F1EA"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <text
            x="38"
            y="210"
            fill="#4B7FA8"
            fontSize="11"
            fontWeight="700"
            letterSpacing="1.6"
            transform="rotate(-90 38 210)"
          >
            BAÍA DE LUANDA
          </text>

          {/* Major Luanda arterial roads */}
          <g stroke="#D1D5DB" strokeWidth="3.5" fill="none" strokeLinecap="round">
            {/* Marginal -> Talatona -> Kilamba */}
            <path d="M 118 124 Q 134 185 108 238 T 170 288 T 256 332" />
            {/* Mutamba -> Maianga -> Cazenga */}
            <path d="M 118 124 L 158 162 L 266 114" />
            {/* Maianga -> Viana -> Zango */}
            <path d="M 158 162 Q 250 165 344 178 T 416 254" />
            {/* Kilamba -> Zango */}
            <path d="M 256 332 Q 345 305 416 254" />
          </g>

          {/* Active selected route curve */}
          <path
            d={routePath}
            fill="none"
            stroke="#E53935"
            strokeOpacity="0.22"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d={routePath}
            fill="none"
            stroke="#E53935"
            strokeWidth="3.5"
            strokeDasharray="7 5"
            strokeLinecap="round"
          />

          {/* Zone nodes */}
          {LUANDA_ZONES.map((zone) => {
            const isOrigin = zone.id === origin.id;
            const isDestination = zone.id === destination.id;
            const isHovered = hoveredZoneId === zone.id;
            const labelLeftSide = zone.x > 330;

            return (
              <g
                key={zone.id}
                transform={`translate(${zone.x}, ${zone.y})`}
                onClick={() => handleZoneClick(zone)}
                onMouseEnter={() => setHoveredZoneId(zone.id)}
                onMouseLeave={() => setHoveredZoneId(null)}
                style={{ cursor: onSelectZone ? 'pointer' : 'default' }}
              >
                {/* Invisible click target */}
                <circle r={18} fill="transparent" />

                {(isOrigin || isDestination) && (
                  <circle
                    r={14}
                    fill={isOrigin ? '#16A34A' : '#E53935'}
                    opacity={0.18}
                  />
                )}

                <circle
                  r={isOrigin || isDestination ? 8 : isHovered ? 7 : 5.5}
                  fill={
                    isOrigin
                      ? '#16A34A'
                      : isDestination
                        ? '#E53935'
                        : isHovered
                          ? '#191919'
                          : '#FFFFFF'
                  }
                  stroke={
                    isOrigin || isDestination ? '#FFFFFF' : '#191919'
                  }
                  strokeWidth={isOrigin || isDestination ? 2.5 : 2}
                  filter="url(#pin-shadow)"
                />

                {/* Label pill/tag */}
                <g transform={`translate(${labelLeftSide ? -12 : 12}, 4)`}>
                  <text
                    textAnchor={labelLeftSide ? 'end' : 'start'}
                    fontSize={isOrigin || isDestination ? '12' : '11'}
                    fontWeight={isOrigin || isDestination ? '800' : '600'}
                    fill={
                      isOrigin
                        ? '#15803D'
                        : isDestination
                          ? '#B91C1C'
                          : '#191919'
                    }
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {zone.name}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* Bottom Route Telemetry Card (tabular numerals, grounded to estimate) */}
        <div
          style={{
            position: 'absolute',
            left: 14,
            right: 14,
            bottom: 14,
            backgroundColor: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(8px)',
            border: '1px solid #E5E7EB',
            borderRadius: 16,
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            boxShadow: '0 8px 24px rgba(25,25,25,0.08)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 12, color: '#747474', fontWeight: 600 }}>
              {origin.name} → {destination.name}
              {estimate.matchedCorridorCode ? ` · ${estimate.matchedCorridorCode}` : ''}
            </span>
            <span
              className="kambago-tabular"
              style={{ fontSize: 14, fontWeight: 700, color: '#191919' }}
            >
              {estimate.distanceKm} km · ~{estimate.durationMin} min estimados
            </span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: '#747474', fontWeight: 600 }}>
              Categoria {estimate.tier.label} · {estimate.seats}{' '}
              {estimate.seats === 1 ? 'lugar' : 'lugares'}
            </div>
            <div
              className="kambago-mono"
              style={{ fontSize: 18, fontWeight: 700, color: '#C62828' }}
            >
              {formatKz(estimate.estimatedTotalForSeatsKz)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
