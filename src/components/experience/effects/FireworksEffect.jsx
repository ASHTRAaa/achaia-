import { useEffect, useRef } from "react";
import { clampNumber } from "../experienceSchema.js";

const FIREWORK_PALETTES = [
  ["#fbbf24", "#fde68a", "#f59e0b"],
  ["#60a5fa", "#a78bfa", "#38bdf8"],
  ["#fb7185", "#fda4af", "#fde047"],
  ["#34d399", "#a7f3d0", "#fef08a"],
];

export default function FireworksEffect({ config = {}, reducedMotion = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const intensity = clampNumber(config.intensity, 0.3, 1.5, 0.85);
    const speed = clampNumber(config.speed, 0.4, 2.2, 1);
    const opacity = clampNumber(config.opacity, 0.15, 1, 0.85);
    const particleSize = clampNumber(config.size, 1.5, 5, 2.4);
    const accent = typeof config.color === "string" && config.color ? config.color : null;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const sparks = [];
    const rockets = [];
    let spawnTimer = 0;

    const explode = (x, y, colors) => {
      const count = Math.round(28 * intensity + 14);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const vel = (Math.random() * 2.8 + 1.2) * speed;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * vel,
          vy: Math.sin(angle) * vel,
          life: 1,
          decay: 0.014 + Math.random() * 0.012,
          r: particleSize * (0.7 + Math.random() * 0.6),
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      // Cap total sparks for consistent mobile performance
      if (sparks.length > 360) {
        sparks.splice(0, sparks.length - 360);
      }
    };

    const launchRocket = () => {
      const palette = accent
        ? [accent, "#fde68a", "#ffffff"]
        : FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
      rockets.push({
        x: width * (0.12 + Math.random() * 0.76),
        y: height + 10,
        targetY: height * (0.14 + Math.random() * 0.34),
        vy: -(5.4 + Math.random() * 2.2) * speed,
        colors: palette,
      });
    };

    let rafId = 0;
    let paused = document.hidden;

    const render = () => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);

      spawnTimer += 1;
      const interval = Math.max(36, Math.round(92 / intensity));
      if (spawnTimer >= interval) {
        spawnTimer = 0;
        launchRocket();
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy;
        ctx.globalAlpha = opacity * 0.9;
        ctx.fillStyle = r.colors[0];
        ctx.beginPath();
        ctx.arc(r.x, r.y, particleSize * 0.9, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY) {
          explode(r.x, r.y, r.colors);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.04 * speed;
        s.vx *= 0.985;
        s.life -= s.decay;

        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = s.life * opacity;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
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

    launchRocket();
    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [config.color, config.intensity, config.opacity, config.size, config.speed, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: Number(config.layerOrder) || 4 }}
    />
  );
}

