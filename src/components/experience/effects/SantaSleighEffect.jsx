import { clampNumber, sanitizeAssetUrl } from "../experienceSchema.js";

const DEFAULT_SLEIGH_URL = "/experience-assets/achaia-xmas-sleigh.svg";

export default function SantaSleighEffect({ config = {}, reducedMotion = false }) {
  const safeAssetUrl = sanitizeAssetUrl(config.assetUrl) || DEFAULT_SLEIGH_URL;
  const speed = clampNumber(config.speed, 0.35, 2.5, 0.9);
  const width = clampNumber(config.width, 120, 420, 210);
  const opacity = clampNumber(config.opacity, 0.15, 1, 0.9);
  // Occasional flyby: glides across during the first ~28% of the cycle, rests off-screen for ~72%
  const durationSec = Number((42 / speed).toFixed(1));
  const topPercent = clampNumber(config.intensity, 0.25, 1.5, 0.75) * 18;

  if (reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="fixed right-6 pointer-events-none select-none"
        style={{
          top: `${Math.min(34, Math.max(12, topPercent))}%`,
          width: `${width}px`,
          opacity: opacity * 0.8,
          zIndex: Number(config.layerOrder) || 4,
        }}
      >
        <img src={safeAssetUrl} alt="" draggable={false} className="w-full h-auto" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 pointer-events-none overflow-hidden select-none"
      style={{
        top: `${Math.min(38, Math.max(11, topPercent))}%`,
        height: "150px",
        zIndex: Number(config.layerOrder) || 4,
        opacity,
      }}
    >
      <div
        className="achaia-exp-sleigh"
        style={{
          width: `${width}px`,
          animationDuration: `${durationSec}s`,
        }}
      >
        <img
          src={safeAssetUrl}
          alt=""
          draggable={false}
          className="w-full h-auto drop-shadow-[0_6px_24px_rgba(245,196,81,0.3)]"
        />
      </div>
    </div>
  );
}

