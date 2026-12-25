import { useEffect, useRef } from "react";
import { clampNumber } from "../experienceSchema.js";

export default function ParticlesEffect({
  config = {},
  golden = false,
  reducedMotion = false,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const density = Math.round(clampNumber(config.density, 8, 140, golden ? 55 : 42));
    const speed = clampNumber(config.speed, 0.2, 3.5, 0.8);
    const maxSize = clampNumber(config.size, 1.5, 10, golden ? 4.5 : 4);
    const opacity = clampNumber(config.opacity, 0.1, 1, 0.8);
    const defaultColor = golden ? "#f5c451" : "#60a5fa";
    const color = typeof config.color === "string" && config.color ? config.color : defaultColor;
    const direction = config.direction || "up";
    const intensity = clampNumber(config.intensity, 0.2, 1.5, golden ? 1 : 0.7);

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const palette = golden
      ? [color, "#fde68a", "#fbbf24", "#fff7d6"]
      : [color, "#a78bfa", "#38bdf8", "#f472b6"];

    const particles = Array.from({ length: density }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * maxSize + 1,
      vx: (Math.random() - 0.5) * 0.55 * speed,
      vy:
        direction === "down"
          ? (Math.random() * 0.5 + 0.25) * speed
          : direction === "drift"
          ? (Math.random() - 0.5) * 0.4 * speed
          : -(Math.random() * 0.65 + 0.25) * speed,
      pulse: Math.random() * Math.PI * 2,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));

    const drawParticle = (p, twinkle) => {
      const alpha = Math.max(0.12, twinkle) * opacity;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (golden || intensity > 0.75) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = Math.min(18, 6 * intensity + p.r * 2);
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    };

    if (reducedMotion) {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) drawParticle(p, 0.6);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      return undefined;
    }

    let rafId = 0;
    let paused = document.hidden;

    const render = () => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.pulse += 0.03 * speed;
        p.x += p.vx + Math.sin(p.pulse * 0.6) * 0.2;
        p.y += p.vy;

        if (p.y < -20) {
          p.y = height + 16;
          p.x = Math.random() * width;
        }
        if (p.y > height + 20) {
          p.y = -16;
          p.x = Math.random() * width;
        }
        if (p.x < -20) p.x = width + 16;
        if (p.x > width + 20) p.x = -16;

        drawParticle(p, 0.55 + Math.sin(p.pulse) * 0.45);
      }

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      rafId = window.requestAnimationFrame(render);
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) rafId = window.requestAnimationFrame(render);
      else window.cancelAnimationFrame(rafId);
    };

    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [config.color, config.density, config.direction, config.intensity, config.opacity, config.size, config.speed, golden, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: Number(config.layerOrder) || 2 }}
    />
  );
}

