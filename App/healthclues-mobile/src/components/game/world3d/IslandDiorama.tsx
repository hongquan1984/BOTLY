import React, { useEffect, useRef } from 'react'
import { WorldEngine } from './WorldEngine'

export interface IslandDioramaProps {
  onPOIClick?: (id: string) => void
  engineRef: React.MutableRefObject<WorldEngine | null>
  onReady?: () => void
}

export const IslandDiorama: React.FC<IslandDioramaProps> = ({ onPOIClick, engineRef, onReady }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new WorldEngine(canvas, onPOIClick, onReady)
    engineRef.current = engine

    return () => {
      engine.dispose()
      if (engineRef.current === engine) {
        engineRef.current = null
      }
    }
  }, [onPOIClick, engineRef, onReady])

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: '#0D1B2A'
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          position: 'absolute',
          top: 0,
          left: 0,
          outline: 'none',
          touchAction: 'none'
        }}
      />
    </div>
  )
}

export default IslandDiorama
