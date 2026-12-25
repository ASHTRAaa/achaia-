import { useEffect, useRef } from "react";
import { clampNumber } from "../experienceSchema.js";

const DEFAULT_COLORS = ["#f59e0b", "#ec4899", "#3b82f6", "#10b981", "#a855f7", "#fde047"];

export default function ConfettiEffect({ config = {}, reducedMotion = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const density = Math.round(clampNumber(config.density, 15, 160, 65));
    const speed = clampNumber(config.speed, 0.3, 3.5, 1);
    const size = clampNumber(config.size, 4, 14, 8);
    const opacity = clampNumber(config.opacity, 0.15, 1, 0.9);
    const accent = typeof config.color === "string" && config.color ? config.color : null;
    const colors = accent ? [accent, ...DEFAULT_COLORS.slice(0, 4)] : DEFAULT_COLORS;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const pieces = Array.from({ length: density }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      w: size * (0.65 + Math.random() * 0.65),
      h: size * (0.35 + Math.random() * 0.35),
      vy: (Math.random() * 1.4 + 0.9) * speed,
      vx: (Math.random() - 0.5) * 1.2 * speed,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.12 * speed,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const draw = (p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    };

    if (reducedMotion) {
      ctx.clearRect(0, 0, width, height);
      pieces.slice(0, Math.min(25, pieces.length)).forEach(draw);
      return undefined;
    }

    let rafId = 0;
    let paused = document.hidden;

    const render = () => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;

        if (p.y > height + 20) {
          p.y = -20;
          p.x = Math.random() * width;
        }
        if (p.x > width + 20) p.x = -20;
        if (p.x < -20) p.x = width + 20;

        draw(p);
      }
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
  }, [config.color, config.density, config.opacity, config.size, config.speed, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: Number(config.layerOrder) || 3 }}
    />
  );
}

