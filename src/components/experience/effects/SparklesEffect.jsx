import { clampNumber } from "../experienceSchema.js";

function pseudoRandom(seed) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export default function SparklesEffect({ config = {}, reducedMotion = false }) {
  const density = Math.round(clampNumber(config.density, 6, 48, 22));
  const speed = clampNumber(config.speed, 0.3, 3, 1);
  const size = clampNumber(config.size, 8, 28, 14);
  const opacity = clampNumber(config.opacity, 0.15, 1, 0.85);
  const color = typeof config.color === "string" && config.color ? config.color : "#fde68a";

  const items = Array.from({ length: density }, (_, idx) => ({
    id: idx,
    left: `${(pseudoRandom(idx + 1) * 96 + 2).toFixed(2)}%`,
    top: `${(pseudoRandom(idx + 101) * 92 + 4).toFixed(2)}%`,
    scale: (0.55 + pseudoRandom(idx + 201) * 0.85).toFixed(2),
    delay: `${(pseudoRandom(idx + 301) * 3.5).toFixed(2)}s`,
    duration: `${((1.8 + pseudoRandom(idx + 401) * 2.2) / speed).toFixed(2)}s`,
  }));

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: Number(config.layerOrder) || 2 }}
    >
      {items.map((item) => (
        <svg
          key={item.id}
          viewBox="0 0 24 24"
          fill={color}
          className={reducedMotion ? "absolute" : "absolute achaia-exp-sparkle"}
          style={{
            left: item.left,
            top: item.top,
            width: `${size * Number(item.scale)}px`,
            height: `${size * Number(item.scale)}px`,
            opacity: reducedMotion ? opacity * 0.55 : opacity,
            animationDuration: item.duration,
            animationDelay: item.delay,
            filter: `drop-shadow(0 0 6px ${color})`,
          }}
        >
          <path d="M12 0L14.7 9.3L24 12L14.7 14.7L12 24L9.3 14.7L0 12L9.3 9.3L12 0Z" />
        </svg>
      ))}
    </div>
  );
}
