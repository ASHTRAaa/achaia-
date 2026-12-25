import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { clampNumber, sanitizeAssetUrl } from "../experienceSchema.js";

const POSITION_CLASSES = {
  "top-left": "top-20 left-4 sm:left-8",
  "top-center": "top-20 left-1/2 -translate-x-1/2",
  "top-right": "top-20 right-4 sm:right-8",
  center: "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
  "bottom-left": "bottom-8 left-4 sm:left-8",
  "bottom-center": "bottom-8 left-1/2 -translate-x-1/2",
  "bottom-right": "bottom-24 right-4 sm:right-8",
};

const ANIMATION_CLASS_MAP = {
  none: "",
  float: "achaia-exp-float",
  pulse: "achaia-exp-pulse",
  sway: "achaia-exp-sway",
  spin: "achaia-exp-spin",
};

export default function CustomOverlayEffect({ config = {}, reducedMotion = false }) {
  const safeUrl = sanitizeAssetUrl(config.assetUrl);
  if (!safeUrl) return null;

  const width = clampNumber(config.width, 32, 800, 180);
  const height = clampNumber(config.height, 32, 800, 180);
  const opacity = clampNumber(config.opacity, 0.05, 1, 0.9);
  const rotation = clampNumber(config.rotation, -360, 360, 0);
  const duration = clampNumber(config.animationDuration, 0.8, 30, 6);
  const delay = clampNumber(config.animationDelay, 0, 15, 0);
  const posClass = POSITION_CLASSES[config.position] || POSITION_CLASSES["top-right"];
  const animType = reducedMotion ? "none" : config.animationType || "float";
  const animClass = ANIMATION_CLASS_MAP[animType] || "";

  const isLottie =
    config.mimeType === "application/json" ||
    safeUrl.toLowerCase().endsWith(".json") ||
    safeUrl.toLowerCase().endsWith(".lottie");

  return (
    <div
      aria-hidden="true"
      className={`fixed pointer-events-none select-none ${posClass}`}
      style={{
        zIndex: Number(config.layerOrder) || 5,
        opacity,
      }}
    >
      <div
        className={animClass}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
          animationDuration: animClass ? `${duration}s` : undefined,
          animationDelay: animClass ? `${delay}s` : undefined,
        }}
      >
        {isLottie ? (
          <DotLottieReact
            src={safeUrl}
            loop={!reducedMotion}
            autoplay={!reducedMotion}
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          <img
            src={safeUrl}
            alt=""
            draggable={false}
            className="w-full h-full object-contain"
          />
        )}
      </div>
    </div>
  );
}

