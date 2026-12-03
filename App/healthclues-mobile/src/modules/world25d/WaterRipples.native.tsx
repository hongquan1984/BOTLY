import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { G, Path, Circle } from 'react-native-svg';

export interface ImageFrame {
  width: number;
  height: number;
  left: number;
  top: number;
}

interface WaterRipplesProps {
  imageFrame: ImageFrame;
}

const LANTERN_COLS = [0.22, 0.38, 0.54, 0.70, 0.86];
const SPARKLE_POINTS = [
  { x: 0.30, y: 0.45 },
  { x: 0.45, y: 0.38 },
  { x: 0.58, y: 0.55 },
  { x: 0.38, y: 0.62 },
  { x: 0.68, y: 0.48 },
  { x: 0.52, y: 0.35 },
  { x: 0.75, y: 0.52 },
  { x: 0.25, y: 0.52 },
];

export function WaterRipples({ imageFrame }: WaterRipplesProps) {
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

  const boxW = imageFrame.width * 0.30;
  const boxH = imageFrame.height * 0.08;
  const time = ticks * 0.016;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          left: imageFrame.left + imageFrame.width * 0.52,
          top: imageFrame.top + imageFrame.height * 0.44,
          width: boxW,
          height: boxH,
        },
      ]}
    >
      <Svg width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`}>
        {/* Golden lantern reflection streaks */}
        {LANTERN_COLS.map((lx, i) => {
          const x = lx * boxW;
          const wave = Math.sin(time * 3 + i * 2) * 3;
          return (
            <G key={'lantern-ref-' + i} opacity={0.22 + 0.08 * Math.sin(time * 2 + i)}>
              <Path
                d={`M${x + wave - 6},6 L${x + wave + 6},6 M${x - wave - 8},${boxH * 0.45} L${x - wave + 8},${boxH * 0.45} M${x + wave - 9},${boxH * 0.75} L${x + wave + 9},${boxH * 0.75}`}
                stroke="#ffd978"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            </G>
          );
        })}

        {/* Turquoise flowing surface caustics */}
        {[0.25, 0.50, 0.75].map((rowY, idx) => {
          const y = rowY * boxH;
          const wave1 = Math.sin(time * 2 + idx) * 2;
          return (
            <Path
              key={'wave-row-' + idx}
              d={`M0,${y + wave1} Q${boxW * 0.25},${y - 2 + wave1} ${boxW * 0.5},${y + wave1} T${boxW},${y - wave1}`}
              stroke="#76f2e6"
              strokeWidth={1.3}
              fill="none"
              opacity={0.16 + 0.06 * Math.sin(time + idx)}
            />
          );
        })}

        {/* Twinkling diamond sparkles */}
        {SPARKLE_POINTS.map((sp, i) => {
          const brightness = Math.max(0, Math.sin(time * 3 + i * 1.5));
          const sx = sp.x * boxW;
          const sy = sp.y * boxH;
          return (
            <Circle
              key={'sparkle-' + i}
              cx={sx}
              cy={sy}
              r={1.8 * brightness}
              fill="#ffffff"
              opacity={brightness * 0.85}
            />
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
    zIndex: 11,
  },
});
