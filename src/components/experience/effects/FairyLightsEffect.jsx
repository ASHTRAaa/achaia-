import { clampNumber } from "../experienceSchema.js";

const DEFAULT_BULB_PALETTE = ["#F5C451", "#315EFB", "#E11D48", "#10B981"];

export default function FairyLightsEffect({ config = {}, reducedMotion = false }) {
  const count = Math.round(clampNumber(config.density, 8, 28, 18));
  const speed = clampNumber(config.speed, 0.3, 2.5, 1);
  const size = clampNumber(config.size, 4, 12, 6.5);
  const opacity = clampNumber(config.opacity, 0.2, 1, 0.92);
  const accent = typeof config.color === "string" && config.color.trim() ? config.color.trim() : null;
  const palette = accent
    ? [accent, "#FDE68A", "#315EFB", "#E11D48"]
    : DEFAULT_BULB_PALETTE;

  const width = 1440;
  const segment = width / (count + 1);
  const points = Array.from({ length: count }, (_, idx) => {
    const x = segment * (idx + 1);
    const wave = Math.sin((idx / Math.max(1, count - 1)) * Math.PI * 3) * 10 + 18;
    return {
      idx,
      x,
      y: Math.round(wave * 10) / 10,
      color: palette[idx % palette.length],
      duration: `${((2.6 + (idx % 5) * 0.55) / speed).toFixed(2)}s`,
      delay: `${((idx % 7) * 0.42).toFixed(2)}s`,
    };
  });

  // Build smooth quadratic wire path across bulbs
  let wirePath = `M 0 10`;
  points.forEach((pt, idx) => {
    const prevX = idx === 0 ? 0 : points[idx - 1].x;
    const midX = (prevX + pt.x) / 2;
    wirePath += ` Q ${midX.toFixed(1)} ${(pt.y + 8).toFixed(1)} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  });
  wirePath += ` T ${width} 10`;

  return (
    <div
      aria-hidden="true"
      className="fixed top-[60px] sm:top-[68px] left-0 right-0 pointer-events-none overflow-hidden select-none"
      style={{
        zIndex: Number(config.layerOrder) || 6,
        opacity,
      }}
    >
      <svg
        viewBox={`0 0 ${width} 64`}
        preserveAspectRatio="xMidYMin slice"
        className="w-full h-14 sm:h-16"
        fill="none"
      >
        {/* Subtle wire cable */}
        <path
          d={wirePath}
          stroke="rgba(245,245,243,0.22)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Twinkling holiday bulbs */}
        {points.map((pt) => (
          <g
            key={pt.idx}
            className={reducedMotion ? undefined : "achaia-exp-bulb"}
            style={
              reducedMotion
                ? undefined
                : { animationDuration: pt.duration, animationDelay: pt.delay }
            }
          >
            {/* Bulb socket */}
            <rect
              x={pt.x - 2.4}
              y={pt.y - 1.5}
              width="4.8"
              height="4.5"
              rx="1"
              fill="#3F3F46"
            />
            {/* Ambient halo */}
            <circle
              cx={pt.x}
              cy={pt.y + size + 1.5}
              r={size * 2.15}
              fill={pt.color}
              fillOpacity="0.22"
            />
            {/* Glass bulb */}
            <circle
              cx={pt.x}
              cy={pt.y + size + 1.5}
              r={size}
              fill={pt.color}
            />
            {/* Specular highlight */}
            <circle
              cx={pt.x - size * 0.28}
              cy={pt.y + size - size * 0.15}
              r={Math.max(1.2, size * 0.26)}
              fill="#FFFFFF"
              fillOpacity="0.82"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

