import React, { useEffect, useRef } from 'react';

export interface ImageFrame {
  width: number;
  height: number;
  left: number;
  top: number;
}

interface WaterRipplesProps {
  imageFrame: ImageFrame;
}

// Sparkle glimmers strictly confined to center of lake pool
interface WaterSparkle {
  relX: number; // [0, 1] relative to center lake box
  relY: number; // [0, 1]
  size: number;
  phase: number;
  speed: number;
  color: string;
}

export function WaterRipples({ imageFrame }: WaterRipplesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || imageFrame.width <= 0 || imageFrame.height <= 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Center lake basin strictly under the bridge arches and above the quest pavilion:
    // X: from 0.52 to 0.82 (width ~ 0.30)
    // Y: from 0.44 to 0.52 (height ~ 0.08)
    const boxW = Math.round(imageFrame.width * 0.30);
    const boxH = Math.round(imageFrame.height * 0.08);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = boxW * dpr;
    canvas.height = boxH * dpr;
    ctx.scale(dpr, boxH > 0 ? dpr : 1);

    // Subtle lantern reflections from bridge arches above
    const lanternCols = [0.22, 0.38, 0.54, 0.70, 0.86];

    // Gentle sparkles strictly inside the central lake pool
    const sparkles: WaterSparkle[] = [
      { relX: 0.30, relY: 0.45, size: 3.2, phase: 0.4, speed: 2.2, color: '#ffffff' },
      { relX: 0.45, relY: 0.38, size: 3.8, phase: 1.2, speed: 2.6, color: '#ffd978' },
      { relX: 0.58, relY: 0.55, size: 3.0, phase: 2.1, speed: 2.0, color: '#76f2e6' },
      { relX: 0.38, relY: 0.62, size: 3.5, phase: 3.0, speed: 2.4, color: '#ffd978' },
      { relX: 0.68, relY: 0.48, size: 3.6, phase: 0.8, speed: 2.5, color: '#ffffff' },
      { relX: 0.52, relY: 0.35, size: 4.0, phase: 1.8, speed: 2.3, color: '#76f2e6' },
      { relX: 0.75, relY: 0.52, size: 3.2, phase: 2.7, speed: 2.7, color: '#ffd978' },
      { relX: 0.25, relY: 0.52, size: 3.0, phase: 3.5, speed: 2.1, color: '#ffffff' },
    ];

    let animId = 0;
    let disposed = false;

    const render = (now: number) => {
      if (disposed) return;
      animId = requestAnimationFrame(render);

      const time = now * 0.001; // seconds

      ctx.clearRect(0, 0, boxW, boxH);

      // Clip everything strictly inside a smooth oval/ellipse fitting the center water basin
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(boxW * 0.5, boxH * 0.5, boxW * 0.45, boxH * 0.42, 0, 0, Math.PI * 2);
      ctx.clip();

      // 1. Shimmering Golden Lantern Light Reflections
      for (const lx of lanternCols) {
        const colX = lx * boxW;
        const colWidth = 12 + 4 * Math.sin(time * 2 + lx * 10);
        
        ctx.save();
        for (let y = 4; y < boxH - 4; y += 4) {
          const depthFactor = y / boxH;
          const wave = Math.sin(time * 2.8 + y * 0.15 + lx * 5) * 3;
          const alpha = (0.15 + 0.08 * Math.sin(time * 2.2 + y * 0.1)) * (1 - depthFactor * 0.35);
          
          ctx.strokeStyle = `rgba(255, 228, 140, ${Math.max(0, alpha)})`;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          
          ctx.beginPath();
          ctx.moveTo(colX + wave - colWidth * 0.5, y);
          ctx.lineTo(colX + wave + colWidth * 0.5, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Cyan & Turquoise Flowing Caustic Wavelets
      ctx.save();
      const waveRows = 4;
      for (let r = 0; r < waveRows; r++) {
        const baseY = 6 + (r + 0.5) * ((boxH - 12) / waveRows);
        const alpha = 0.14 + 0.07 * Math.sin(time * 1.8 + r * 1.5);
        
        ctx.strokeStyle = `rgba(118, 242, 230, ${alpha})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        
        for (let x = 0; x <= boxW; x += 10) {
          const y =
            baseY +
            Math.sin(x * 0.03 + time * 1.6 + r * 1.3) * 1.8 +
            Math.cos(x * 0.06 - time * 1.2) * 1.0;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 3. Sparkling Water Diamond Stars (subtle twinkles strictly in center)
      ctx.save();
      for (const sp of sparkles) {
        const brightness = Math.max(0, Math.sin(time * sp.speed + sp.phase));
        if (brightness < 0.12) continue;

        const x = sp.relX * boxW + Math.sin(time + sp.phase) * 2;
        const y = sp.relY * boxH + Math.cos(time + sp.phase) * 1;
        const currentSize = sp.size * brightness;

        ctx.globalAlpha = brightness * 0.85;
        ctx.fillStyle = sp.color;

        // 4-pointed diamond sparkle
        ctx.beginPath();
        ctx.moveTo(x, y - currentSize);
        ctx.lineTo(x + currentSize * 0.35, y);
        ctx.lineTo(x, y + currentSize);
        ctx.lineTo(x - currentSize * 0.35, y);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x - currentSize, y);
        ctx.lineTo(x, y + currentSize * 0.35);
        ctx.lineTo(x + currentSize, y);
        ctx.lineTo(x - currentSize * 0.35, y);
        ctx.closePath();
        ctx.fill();

        // Inner glowing white core
        ctx.beginPath();
        ctx.arc(x, y, currentSize * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();

      ctx.restore(); // Restore elliptical clip
    };

    animId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
    };
  }, [imageFrame.width, imageFrame.height, imageFrame.left, imageFrame.top]);

  if (imageFrame.width <= 0 || imageFrame.height <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        left: imageFrame.left + imageFrame.width * 0.52,
        top: imageFrame.top + imageFrame.height * 0.44,
        width: imageFrame.width * 0.30,
        height: imageFrame.height * 0.08,
        pointerEvents: 'none',
        zIndex: 11,
      }}
    />
  );
}
