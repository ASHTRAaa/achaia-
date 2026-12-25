import { useEffect, useState } from "react";
import "./experience.css";
import {
  APPROVED_EFFECT_TYPES,
  LAYER_Z_INDEX,
  clampNumber,
} from "./experienceSchema.js";
import SnowfallEffect from "./effects/SnowfallEffect.jsx";
import ParticlesEffect from "./effects/ParticlesEffect.jsx";
import ConfettiEffect from "./effects/ConfettiEffect.jsx";
import FireworksEffect from "./effects/FireworksEffect.jsx";
import SparklesEffect from "./effects/SparklesEffect.jsx";
import FloatingDecorationsEffect from "./effects/FloatingDecorationsEffect.jsx";
import CustomOverlayEffect from "./effects/CustomOverlayEffect.jsx";
import FairyLightsEffect from "./effects/FairyLightsEffect.jsx";
import SantaSleighEffect from "./effects/SantaSleighEffect.jsx";
import GreetingOverlay from "./GreetingOverlay.jsx";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return reduced;
}

function renderEffectByType(effect, reducedMotion) {
  if (!effect?.enabled || !APPROVED_EFFECT_TYPES.has(effect.type)) return null;
  const key = effect.id || effect.type;

  switch (effect.type) {
    case "snowfall":
      return <SnowfallEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "floating-particles":
      return <ParticlesEffect key={key} config={effect} golden={false} reducedMotion={reducedMotion} />;
    case "golden-particles":
      return <ParticlesEffect key={key} config={effect} golden={true} reducedMotion={reducedMotion} />;
    case "confetti":
      return <ConfettiEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "fireworks":
      return <FireworksEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "sparkles":
      return <SparklesEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "floating-decorations":
      return <FloatingDecorationsEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "custom-overlay":
      return <CustomOverlayEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "fairy-lights":
      return <FairyLightsEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    case "santa-sleigh":
      return <SantaSleighEffect key={key} config={effect} reducedMotion={reducedMotion} />;
    default:
      return null;
  }
}

export default function ExperienceRenderer({
  experience,
  showEffects = true,
  showGreeting = true,
  isPreview = false,
}) {
  const reducedMotion = usePrefersReducedMotion();

  if (!experience) return null;

  const configuration = experience.configuration || {};
  const targeting = experience.targeting || {};
  const effects = Array.isArray(configuration.effects) ? configuration.effects : [];
  const greeting = configuration.greeting || null;
  const accentColor =
    typeof configuration.accentColor === "string" && configuration.accentColor
      ? configuration.accentColor
      : "#f5c451";

  const layerOpacity = clampNumber(targeting.layerOpacity, 0.05, 1, 1);
  const zIndex = LAYER_Z_INDEX[targeting.layerPosition] || LAYER_Z_INDEX["below-ui"];

  const sortedEffects = [...effects].sort(
    (a, b) => (Number(a?.layerOrder) || 0) - (Number(b?.layerOrder) || 0)
  );

  return (
    <>
      {showEffects && sortedEffects.some((e) => e?.enabled) && (
        <div
          aria-hidden="true"
          data-experience-id={experience.id || "preview"}
          className="fixed inset-0 pointer-events-none overflow-hidden"
          style={{
            zIndex,
            opacity: layerOpacity,
          }}
        >
          {sortedEffects.map((effect) => renderEffectByType(effect, reducedMotion))}
        </div>
      )}

      {showGreeting && greeting?.enabled !== false && (
        <GreetingOverlay
          experienceId={experience.id || "preview"}
          greeting={greeting}
          accentColor={accentColor}
          isPreview={isPreview}
        />
      )}
    </>
  );
}

