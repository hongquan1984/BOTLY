import React, { useEffect, useRef } from 'react';

export interface ImageFrame {
  width: number;
  height: number;
  left: number;
  top: number;
}

interface FlyingBirdsProps {
  imageFrame: ImageFrame;
}

interface DistantBird {
  // Normalized center of orbit or trajectory
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  speed: number;
  phase: number;
  wingSpan: number; // in pixels (small: 7 - 12px)
  color: string;
  opacity: number;
  // Flap cycle control
  flapFreq: number;
  glideTimer: number;
  isGliding: boolean;
}

export function FlyingBirds({ imageFrame }: FlyingBirdsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || imageFrame.width <= 0 || imageFrame.height <= 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Viewport covers upper 38% of the world map (distant sky, misty peaks, clouds)
    const viewW = Math.round(imageFrame.width);
    const viewH = Math.round(imageFrame.height * 0.38);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = viewW * dpr;
    canvas.height = viewH * dpr;
    ctx.scale(dpr, dpr);

    // 6 small distant birds in 2 subtle groups soaring across background (pure white)
    const birds: DistantBird[] = [
      // Group A: Soaring across distant waterfall & misty castle in center sky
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
        flapFreq: 11,
        glideTimer: 0,
        isGliding: false,
      },
      {
        centerX: 0.50,
        centerY: 0.12,
        radiusX: 0.26,
        radiusY: 0.048,
        speed: 0.045,
        phase: 0.18, // slightly behind leader
        wingSpan: 9,
        color: '#ffffff',
        opacity: 0.85,
        flapFreq: 12,
        glideTimer: 1.2,
        isGliding: false,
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
        flapFreq: 12.5,
        glideTimer: 2.1,
        isGliding: false,
      },
      // Group B: Circling high around the distant peaks near Điện Thiền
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
        flapFreq: 12,
        glideTimer: 0.5,
        isGliding: false,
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
        flapFreq: 13,
        glideTimer: 1.8,
        isGliding: false,
      },
      // Group C: Distant loner gliding high above Thảo Mộc pines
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
        flapFreq: 10.5,
        glideTimer: 0.8,
        isGliding: false,
      },
    ];

    let animId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const render = (now: number) => {
      if (disposed) return;
      animId = requestAnimationFrame(render);

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      ctx.clearRect(0, 0, viewW, viewH);

      for (const bird of birds) {
        // Advance position along trajectory
        bird.phase += bird.speed * dt;

        // Parametric position in normalized coordinates
        const normX = bird.centerX + bird.radiusX * Math.cos(bird.phase);
        const normY = bird.centerY + bird.radiusY * Math.sin(bird.phase);

        // Convert to canvas pixels
        const px = normX * viewW;
        const py = (normY / 0.38) * viewH;

        // Tangent velocity vector to determine heading
        const vx = -bird.radiusX * Math.sin(bird.phase);
        const vy = (bird.radiusY * Math.cos(bird.phase)) / 0.38;
        const heading = Math.atan2(vy, vx);

        // Flap / Glide state machine: 2.2s flap, then 3.2s glide
        bird.glideTimer += dt;
        if (!bird.isGliding && bird.glideTimer > 2.2) {
          bird.isGliding = true;
          bird.glideTimer = 0;
        } else if (bird.isGliding && bird.glideTimer > 3.2) {
          bird.isGliding = false;
          bird.glideTimer = 0;
        }

        // Wing flap angle
        let wingFlap = 0;
        if (!bird.isGliding) {
          wingFlap = Math.sin(now * 0.001 * bird.flapFreq + bird.phase * 5) * 0.75;
        } else {
          // Slight thermal wobble while gliding
          wingFlap = Math.sin(now * 0.001 * 2) * 0.08;
        }

        // Draw delicate silhouette of distant bird
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(heading);
        ctx.globalAlpha = bird.opacity;
        ctx.strokeStyle = '#ffffff';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
        ctx.shadowBlur = 2;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const span = bird.wingSpan;
        const flapOffset = wingFlap * (span * 0.55);

        // Classic distant bird arched silhouette:
        // Left wing arch
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-span * 0.5, flapOffset - 1, -span, flapOffset);
        // Little wing tip feather line
        ctx.lineTo(-span * 0.85, flapOffset + 1.2);
        ctx.stroke();

        // Right wing arch
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(span * 0.5, flapOffset - 1, span, flapOffset);
        ctx.lineTo(span * 0.85, flapOffset + 1.2);
        ctx.stroke();

        // Tiny body center dot
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.6, 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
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
        left: imageFrame.left,
        top: imageFrame.top,
        width: imageFrame.width,
        height: imageFrame.height * 0.38,
        pointerEvents: 'none',
        zIndex: 12,
      }}
    />
  );
}
