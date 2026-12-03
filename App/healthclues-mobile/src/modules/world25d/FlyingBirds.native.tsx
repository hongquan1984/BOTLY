import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { G, Path, Circle } from 'react-native-svg';

export interface ImageFrame {
  width: number;
  height: number;
  left: number;
  top: number;
}

interface FlyingBirdsProps {
  imageFrame: ImageFrame;
}

interface DistantBirdConfig {
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  wingSpan: number;
  color: string;
  opacity: number;
}

const DISTANT_BIRDS: DistantBirdConfig[] = [
  {
    centerX: 0.52,
    centerY: 0.11,
    radiusX: 0.28,
    radiusY: 0.05,
    speed: 0.045,
    phase: 0.0,
    wingSpan: 11,
    color: '#ffffff',
    opacity: 0.92,
  },
  {
    centerX: 0.50,
    centerY: 0.12,
    radiusX: 0.26,
    radiusY: 0.048,
    speed: 0.045,
    phase: 0.18,
    wingSpan: 9,
    color: '#ffffff',
    opacity: 0.85,
  },
  {
    centerX: 0.54,
    centerY: 0.10,
    radiusX: 0.27,
    radiusY: 0.052,
    speed: 0.045,
    phase: -0.15,
    wingSpan: 8.5,
    color: '#ffffff',
    opacity: 0.82,
  },
  {
    centerX: 0.78,
    centerY: 0.08,
    radiusX: 0.12,
    radiusY: 0.04,
    speed: 0.055,
    phase: 1.2,
    wingSpan: 9.5,
    color: '#ffffff',
    opacity: 0.88,
  },
  {
    centerX: 0.77,
    centerY: 0.09,
    radiusX: 0.11,
    radiusY: 0.038,
    speed: 0.055,
    phase: 1.5,
    wingSpan: 8,
    color: '#ffffff',
    opacity: 0.80,
  },
  {
    centerX: 0.30,
    centerY: 0.14,
    radiusX: 0.16,
    radiusY: 0.045,
    speed: 0.038,
    phase: 3.14,
    wingSpan: 10,
    color: '#ffffff',
    opacity: 0.86,
  },
];

export function FlyingBirds({ imageFrame }: FlyingBirdsProps) {
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    let animId = 0;
    const loop = () => {
      setTicks((prev) => prev + 1);
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  if (imageFrame.width <= 0 || imageFrame.height <= 0) return null;

  const viewW = imageFrame.width;
  const viewH = imageFrame.height * 0.38;
  const time = ticks * 0.016;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          left: imageFrame.left,
          top: imageFrame.top,
          width: viewW,
          height: viewH,
        },
      ]}
    >
      <Svg width={viewW} height={viewH} viewBox={`0 0 ${viewW} ${viewH}`}>
        {DISTANT_BIRDS.map((bird, i) => {
          const currentPhase = bird.phase + bird.speed * time;
          const normX = bird.centerX + bird.radiusX * Math.cos(currentPhase);
          const normY = bird.centerY + bird.radiusY * Math.sin(currentPhase);

          const px = normX * viewW;
          const py = (normY / 0.38) * viewH;

          const vx = -bird.radiusX * Math.sin(currentPhase);
          const vy = (bird.radiusY * Math.cos(currentPhase)) / 0.38;
          const headingDeg = (Math.atan2(vy, vx) * 180) / Math.PI;

          // Wing flap (periodic flap & glide)
          const isGliding = (time + i) % 5 > 2.2;
          const flapY = isGliding ? 0 : Math.sin(time * 12 + i * 2) * (bird.wingSpan * 0.45);
          const span = bird.wingSpan;

          return (
            <G
              key={'distant-bird-' + i}
              transform={`translate(${px}, ${py}) rotate(${headingDeg})`}
              opacity={bird.opacity}
            >
              {/* Left wing arch */}
              <Path
                d={`M0,0 Q${-span * 0.5},${flapY - 1} ${-span},${flapY}`}
                stroke={bird.color}
                strokeWidth={1.4}
                fill="none"
              />
              {/* Right wing arch */}
              <Path
                d={`M0,0 Q${span * 0.5},${flapY - 1} ${span},${flapY}`}
                stroke={bird.color}
                strokeWidth={1.4}
                fill="none"
              />
              {/* Tiny body dot */}
              <Circle cx={0} cy={0} r={1.2} fill={bird.color} />
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    pointerEvents: 'none',
    zIndex: 12,
  },
});
