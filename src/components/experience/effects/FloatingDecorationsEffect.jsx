import { clampNumber, sanitizeAssetUrl } from "../experienceSchema.js";

function pseudoRandom(seed) {
  const x = Math.sin(seed * 4517 + 19381) * 192837;
  return x - Math.floor(x);
}

const DEFAULT_SYMBOLS = ["✦", "✧", "◈", "◇"];

export default function FloatingDecorationsEffect({ config = {}, reducedMotion = false }) {
  const density = Math.round(clampNumber(config.density, 3, 24, 8));
  const speed = clampNumber(config.speed, 0.3, 2.5, 0.8);
  const size = clampNumber(config.size, 18, 72, 32);
  const opacity = clampNumber(config.opacity, 0.15, 1, 0.85);
  const color = typeof config.color === "string" && config.color ? config.color : "#f5c451";
  const safeAssetUrl = sanitizeAssetUrl(config.assetUrl);

  const items = Array.from({ length: density }, (_, idx) => ({
    id: idx,
    left: `${(pseudoRandom(idx + 11) * 92 + 4).toFixed(2)}%`,
    top: `${(pseudoRandom(idx + 77) * 86 + 6).toFixed(2)}%`,
    scale: (0.7 + pseudoRandom(idx + 131) * 0.6).toFixed(2),
    rotate: Math.round((pseudoRandom(idx + 191) - 0.5) * 30),
    delay: `${(pseudoRandom(idx + 241) * 4).toFixed(2)}s`,
    duration: `${((5.5 + pseudoRandom(idx + 311) * 3.5) / speed).toFixed(2)}s`,
    symbol: DEFAULT_SYMBOLS[idx % DEFAULT_SYMBOLS.length],
  }));

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: Number(config.layerOrder) || 3 }}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={reducedMotion ? "absolute" : "absolute achaia-exp-float"}
          style={{
            left: item.left,
            top: item.top,
            opacity,
            transform: `rotate(${item.rotate}deg) scale(${item.scale})`,
            animationDuration: item.duration,
            animationDelay: item.delay,
          }}
        >
          {safeAssetUrl ? (
            <img
              src={safeAssetUrl}
              alt=""
              draggable={false}
              style={{ width: `${size}px`, height: `${size}px`, objectFit: "contain" }}
            />
          ) : (
            <span
              style={{
                fontSize: `${size}px`,
                lineHeight: 1,
                color,
                textShadow: `0 0 12px ${color}`,
                userSelect: "none",
              }}
            >
              {config.symbol || item.symbol}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
