import { useEffect, useRef } from "react";
import { clampNumber } from "../experienceSchema.js";

export default function SnowfallEffect({ config = {}, reducedMotion = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const baseDensity = Math.round(clampNumber(config.density, 10, 180, 62));
    const speed = clampNumber(config.speed, 0.2, 4, 0.85);
    const maxSize = clampNumber(config.size, 1.5, 10, 3.6);
    const opacity = clampNumber(config.opacity, 0.1, 1, 0.78);
    const color = typeof config.color === "string" && config.color ? config.color : "#f5f5f3";
    const direction = config.direction || "down-right";
    const windBase = direction === "down-left" ? -0.42 : direction === "down" ? 0 : 0.36;

    const getDensityForWidth = (w) =>
      w < 768 ? Math.max(12, Math.round(baseDensity * 0.55)) : baseDensity;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const createFlake = (randomY = true) => {
      // Gentle depth tiers for organic variation in size, speed & drift
      const depth = Math.random();
      // Slightly soften distribution away from the central headline column
      let x = Math.random() * width;
      if (Math.random() < 0.38 && x > width * 0.25 && x < width * 0.75) {
        x = Math.random() < 0.5 ? Math.random() * width * 0.26 : width * (0.74 + Math.random() * 0.26);
      }
      return {
        x,
        y: randomY ? Math.random() * height : -10 - Math.random() * 24,
        r: Math.max(1, (0.35 + depth * 0.65) * maxSize),
        vy: (0.32 + depth * 0.82) * speed,
        vx: (Math.random() - 0.5) * 0.42 + windBase * (0.55 + depth * 0.7) * speed,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.008 + Math.random() * 0.014,
        swayAmp: 0.18 + Math.random() * 0.34,
        alpha: 0.38 + depth * 0.58,
      };
    };

    const flakes = Array.from({ length: getDensityForWidth(width) }, () => createFlake(true));

    // Softly dim flakes that pass directly over the central headline/text band
    const getTextSafeAlpha = (f) => {
      const inCenterX = f.x > width * 0.24 && f.x < width * 0.76;
      const inCenterY = f.y > height * 0.18 && f.y < height * 0.72;
      const safeFactor = inCenterX && inCenterY ? 0.48 : 1;
      return f.alpha * opacity * safeFactor;
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      for (const f of flakes) {
        ctx.globalAlpha = getTextSafeAlpha(f) * 0.65;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    if (reducedMotion) {
      drawStatic();
      return undefined;
    }

    let rafId = 0;
    let paused = document.hidden;

    const render = () => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.wobble += f.wobbleSpeed;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.wobble) * f.swayAmp;

        if (f.y > height + f.r * 2) {
          flakes[i] = createFlake(false);
          continue;
        }
        if (f.x > width + f.r * 2) f.x = -f.r;
        if (f.x < -f.r * 2) f.x = width + f.r;

        ctx.globalAlpha = getTextSafeAlpha(f);
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const targetCount = getDensityForWidth(width);
      while (flakes.length > targetCount) flakes.pop();
      while (flakes.length < targetCount) flakes.push(createFlake(true));
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        rafId = window.requestAnimationFrame(render);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [config.color, config.density, config.direction, config.opacity, config.size, config.speed, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: Number(config.layerOrder) || 1 }}
    />
  );
}
