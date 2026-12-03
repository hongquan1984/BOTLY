import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { WorldEngine, POIData } from './WorldEngine'

export interface FloatingPinsProps {
  engineRef: React.MutableRefObject<WorldEngine | null>
  onPOIClick: (id: string) => void
  language?: 'vi' | 'en'
  highlightId?: string | null
  poiData?: POIData[]
}

const POI_STYLE_MAP: Record<string, { iconBg: string; iconBorder: string }> = {
  herbal: {
    iconBg: '#DCFCE7',
    iconBorder: '#16A34A'
  },
  detective: {
    iconBg: '#DBEAFE',
    iconBorder: '#2563EB'
  },
  well: {
    iconBg: '#CFFAFE',
    iconBorder: '#0891B2'
  },
  sound: {
    iconBg: '#FCE7F3',
    iconBorder: '#DB2777'
  }
}

const FALLBACK_POIS: POIData[] = [
  {
    id: 'herbal',
    labelVi: 'Nhà Thảo Mộc',
    labelEn: 'Herbal House',
    subtitleVi: 'Thảo Dược',
    subtitleEn: 'Herbalism',
    emoji: '🌿',
    position: new THREE.Vector3(-2.4, 3.0, -1.6)
  },
  {
    id: 'detective',
    labelVi: 'Vọng Lâu Phá Án',
    labelEn: 'Detective Pavilion',
    subtitleVi: 'Điều Tra',
    subtitleEn: 'Investigation',
    emoji: '🔍',
    position: new THREE.Vector3(2.8, 3.6, -2.0)
  },
  {
    id: 'well',
    labelVi: 'Suối Nguồn',
    labelEn: 'Source Well',
    subtitleVi: 'Hồi Nước',
    subtitleEn: 'Hydration',
    emoji: '💧',
    position: new THREE.Vector3(0.2, 2.3, 3.0)
  },
  {
    id: 'sound',
    labelVi: 'Vườn Âm Thanh',
    labelEn: 'Sound Garden',
    subtitleVi: 'Thư Giãn',
    subtitleEn: 'Relaxation',
    emoji: '🎵',
    position: new THREE.Vector3(-4.0, 2.5, 1.2)
  }
]

export const FloatingPins: React.FC<FloatingPinsProps> = ({
  engineRef,
  onPOIClick,
  language = 'vi',
  highlightId = null,
  poiData
}) => {
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const items = poiData && poiData.length > 0 ? poiData : FALLBACK_POIS

  useEffect(() => {
    let animId: number
    const updatePins = () => {
      const engine = engineRef.current
      if (engine) {
        const activePOIs = engine.getPOIs().length > 0 ? engine.getPOIs() : items
        const winW = typeof window !== 'undefined' ? window.innerWidth : 400
        const winH = typeof window !== 'undefined' ? window.innerHeight : 800

        for (const poi of activePOIs) {
          const el = pinRefs.current[poi.id]
          if (!el) continue

          const screenPos = engine.getScreenPosition(poi.position)
          if (screenPos) {
            // Clamped with 85px safe margin on both sides to prevent text cutoff on 390x844
            const clampedX = Math.max(85, Math.min(winW - 85, screenPos.x))
            const clampedY = Math.max(70, Math.min(winH - 85, screenPos.y - 12))

            el.style.display = 'inline-flex'
            el.style.left = `${clampedX}px`
            el.style.top = `${clampedY}px`
          } else {
            el.style.display = 'none'
          }
        }
      }
      animId = requestAnimationFrame(updatePins)
    }

    animId = requestAnimationFrame(updatePins)
    return () => cancelAnimationFrame(animId)
  }, [engineRef, items])

  return (
    <>
      <style>
        {`
          @keyframes speechFloat {
            0% { transform: translate(-50%, -100%) translateY(0px); }
            50% { transform: translate(-50%, -100%) translateY(-5px); }
            100% { transform: translate(-50%, -100%) translateY(0px); }
          }
          .world3d-speech-pin {
            position: fixed;
            display: none;
            align-items: center;
            gap: 8px;
            padding: 6px 12px 6px 8px;
            border-radius: 16px;
            background: rgba(255, 255, 255, 0.94);
            border: 1px solid rgba(255, 255, 255, 0.8);
            backdrop-filter: blur(14px);
            -webkit-backdrop-filter: blur(14px);
            color: #0F172A;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(0, 0, 0, 0.08);
            cursor: pointer;
            z-index: 25;
            pointer-events: auto;
            user-select: none;
            transform: translate(-50%, -100%);
            animation: speechFloat 2.4s ease-in-out infinite;
            transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.2s ease;
            white-space: nowrap;
          }
          .world3d-speech-pin::after {
            content: '';
            position: absolute;
            bottom: -7px;
            left: 50%;
            transform: translateX(-50%);
            width: 0;
            height: 0;
            border-left: 7px solid transparent;
            border-right: 7px solid transparent;
            border-top: 8px solid rgba(255, 255, 255, 0.94);
          }
          .world3d-speech-pin.highlighted {
            border-color: #F59E0B;
            box-shadow: 0 0 16px rgba(245, 158, 11, 0.6), 0 8px 24px rgba(15, 23, 42, 0.2);
          }
          .world3d-speech-pin:active {
            transform: translate(-50%, -100%) scale(0.96);
            box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
          }
        `}
      </style>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 25
        }}
      >
        {items.map((poi, idx) => {
          const styleCfg = POI_STYLE_MAP[poi.id] || {
            iconBg: '#F1F5F9',
            iconBorder: '#64748B'
          }
          const label = language === 'en' ? poi.labelEn : poi.labelVi
          const subtitle = language === 'en' ? poi.subtitleEn : poi.subtitleVi
          const isHighlighted = highlightId === poi.id

          return (
            <button
              key={poi.id}
              ref={(el) => {
                pinRefs.current[poi.id] = el
              }}
              className={`world3d-speech-pin ${isHighlighted ? 'highlighted' : ''}`}
              style={{
                animationDelay: `${idx * 0.45}s`
              }}
              onClick={() => onPOIClick(poi.id)}
              aria-label={`${label} - ${subtitle}`}
            >
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: styleCfg.iconBg,
                  border: `1.5px solid ${styleCfg.iconBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  flexShrink: 0
                }}
              >
                {poi.emoji}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  lineHeight: 1.15
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#0F172A',
                    letterSpacing: '-0.2px'
                  }}
                >
                  {label}
                </span>
                <span
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 600,
                    color: '#64748B',
                    letterSpacing: '0.1px'
                  }}
                >
                  {subtitle}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}

export default FloatingPins
