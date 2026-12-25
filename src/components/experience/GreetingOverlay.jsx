import { useEffect, useRef, useState } from "react";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { sanitizeAssetUrl, sanitizeCtaUrl } from "./experienceSchema.js";

const POSITION_MAP = {
  "top-banner":
    "top-[74px] sm:top-[82px] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-xl",
  "top-left": "top-24 left-4 sm:left-6 max-w-xs",
  "top-right": "top-24 right-4 sm:right-6 max-w-xs",
  "bottom-left": "bottom-5 left-4 sm:left-6 max-w-xs",
  "bottom-center":
    "bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-lg",
};

const DEFAULT_BANNER_URL = "/experience-assets/achaia-xmas-card-banner.svg";

const CHEER_NOTES = [
  "Warm wishes from our team ✦",
  "Here’s to bold builds in 2027 ✦",
  "May every deploy stay green ✦",
  "Merry & bright from Achaia Labs ✦",
];

// Deterministic radial sparkle burst coordinates (no Math.random in render)
const BURST_PARTICLES = Array.from({ length: 14 }, (_, idx) => {
  const angle = (Math.PI * 2 * idx) / 14;
  const dist = idx % 2 === 0 ? 74 : 48;
  return {
    id: idx,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist - 14)}px`,
    color: ["#FDE68A", "#F5C451", "#FFFFFF", "#93C5FD", "#FB7185"][idx % 5],
    size: idx % 3 === 0 ? 11 : 7,
    isStar: idx % 2 === 0,
  };
});

function getDismissKey(experienceId) {
  return `achaia_exp_greeting_dismissed_${experienceId || "active"}`;
}

function readInitialDismissed(experienceId, isPreview, position) {
  if (isPreview || typeof window === "undefined") return false;
  if (position === "center-modal") {
    try {
      return window.sessionStorage.getItem(getDismissKey(experienceId)) === "1";
    } catch {
      return false;
    }
  }
  return false;
}

export default function GreetingOverlay({
  experienceId,
  greeting,
  accentColor = "#f5c451",
  isPreview = false,
}) {
  const position = greeting?.position || "center-modal";
  const isModal = position === "center-modal";

  const [dismissed, setDismissed] = useState(() =>
    readInitialDismissed(experienceId, isPreview, position)
  );
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [burstKey, setBurstKey] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const burstTimerRef = useRef(null);

  const handleDismiss = () => {
    setDismissed(true);
    if (!isPreview && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(getDismissKey(experienceId), "1");
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  useEffect(() => {
    if (!isModal || dismissed) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    };
  });

  if (!greeting || dismissed) return null;
  const headline =
    typeof greeting.headline === "string" ? greeting.headline.trim() : "";
  const message =
    typeof greeting.message === "string" ? greeting.message.trim() : "";
  if (!headline && !message) return null;

  const ctaLabel =
    typeof greeting.ctaLabel === "string" ? greeting.ctaLabel.trim() : "";
  const safeCtaUrl = sanitizeCtaUrl(greeting.ctaUrl);
  const safeDoodleUrl = sanitizeAssetUrl(greeting.doodleUrl);
  const safeBannerUrl =
    sanitizeAssetUrl(greeting.bannerUrl) || DEFAULT_BANNER_URL;
  const isExternal = safeCtaUrl && /^https?:\/\//i.test(safeCtaUrl);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    setTilt({
      rx: Number(((0.5 - py) * 6).toFixed(2)),
      ry: Number(((px - 0.5) * 6).toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const triggerSnowBurst = () => {
    setBurstKey((k) => k + 1);
    setCheerCount((c) => c + 1);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => {
      setBurstKey(0);
    }, 1150);
  };

  // Centered interactive Christmas pop-up card
  if (isModal) {
    const activeNote =
      cheerCount > 0 ? CHEER_NOTES[(cheerCount - 1) % CHEER_NOTES.length] : null;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={headline || "Seasonal greeting"}
        className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        style={{ perspective: "1000px" }}
      >
        {/* Subtle dark backdrop — click to close */}
        <button
          type="button"
          aria-label="Close seasonal greeting"
          onClick={handleDismiss}
          className="fixed inset-0 bg-black/60 backdrop-blur-[3px] cursor-default achaia-exp-fade-in"
        />

        {/* Interactive 3D-tilt festive card */}
        <div
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="relative z-10 w-full max-w-[420px] rounded-2xl border border-amber-200/20 bg-[#121318] text-white shadow-[0_28px_80px_rgba(0,0,0,0.72),0_0_48px_rgba(245,196,81,0.12)] overflow-hidden achaia-exp-modal-in transition-transform duration-200 ease-out"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transformStyle: "preserve-3d",
          }}
        >
          {/* Interactive spotlight sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
            style={{
              background: `radial-gradient(240px circle at ${tilt.gx}% ${tilt.gy}%, rgba(253,230,138,0.12), transparent 70%)`,
            }}
          />

          {/* Festive Header Artwork (click to burst sparkles!) */}
          <div className="relative h-36 sm:h-40 overflow-hidden bg-[#0b1020]">
            <button
              type="button"
              onClick={triggerSnowBurst}
              aria-label="Tap artwork for festive snow sparkles"
              className="group w-full h-full block relative cursor-pointer focus:outline-none"
            >
              <img
                src={safeBannerUrl}
                alt="Winter twilight Christmas scene"
                draggable={false}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />

              {/* Subtle twinkling overlay stars inside artwork */}
              <span
                aria-hidden="true"
                className="absolute top-3 left-1/4 w-1.5 h-1.5 rounded-full bg-amber-200 achaia-exp-sparkle"
              />
              <span
                aria-hidden="true"
                className="absolute top-6 right-1/4 w-1.5 h-1.5 rounded-full bg-sky-200 achaia-exp-sparkle"
                style={{ animationDelay: "0.9s" }}
              />

              {/* Sparkle burst on click */}
              {burstKey > 0 && (
                <div
                  key={burstKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  {BURST_PARTICLES.map((p) => (
                    <span
                      key={p.id}
                      className="achaia-exp-burst absolute"
                      style={{
                        "--tx": p.tx,
                        "--ty": p.ty,
                        color: p.color,
                        fontSize: `${p.size}px`,
                        lineHeight: 1,
                      }}
                    >
                      {p.isStar ? "✦" : "●"}
                    </span>
                  ))}
                </div>
              )}

              {/* Subtle interactive pill */}
              <span className="absolute bottom-2.5 left-3.5 inline-flex items-center gap-1 rounded-full bg-black/50 border border-white/15 backdrop-blur-sm px-2.5 py-1 text-[10.5px] font-medium text-amber-200 transition-colors group-hover:bg-black/70">
                <Sparkles className="w-3 h-3" />
                <span>{cheerCount > 0 ? "Tap again for snow!" : "Tap for sparkles"}</span>
              </span>
            </button>

            {/* Close button in corner */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close greeting"
              className="absolute top-2.5 right-2.5 z-30 p-1.5 rounded-full bg-black/45 hover:bg-black/75 border border-white/15 text-zinc-200 hover:text-white backdrop-blur-sm transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card Content */}
          <div className="relative z-10 px-5 pt-3 pb-4">
            <div className="flex items-start gap-3">
              {safeDoodleUrl && (
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/10 p-1 shrink-0 flex items-center justify-center">
                  <img
                    src={safeDoodleUrl}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                {greeting.badge && (
                  <span
                    className="inline-block text-[10px] font-semibold uppercase tracking-[0.12em] mb-0.5"
                    style={{ color: accentColor }}
                  >
                    {greeting.badge}
                  </span>
                )}
                {headline && (
                  <p className="text-[16px] font-semibold tracking-tight text-white leading-snug">
                    {headline}
                  </p>
                )}
                {message && (
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    {message}
                  </p>
                )}
              </div>
            </div>

            {activeNote && (
              <p
                key={cheerCount}
                className="mt-2.5 text-[11px] font-medium text-amber-200/95 bg-amber-400/10 border border-amber-300/20 rounded-lg px-2.5 py-1.5 achaia-exp-fade-in"
              >
                {activeNote}
              </p>
            )}

            <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={triggerSnowBurst}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-medium text-amber-200/90 hover:text-amber-100 hover:bg-white/[0.06] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sprinkle Joy</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  Close
                </button>
                {ctaLabel && safeCtaUrl && (
                  <a
                    href={safeCtaUrl}
                    onClick={handleDismiss}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noopener noreferrer" : undefined}
                    className="achaia-exp-shimmer relative overflow-hidden inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-[#0b0b0e] transition-transform hover:scale-[1.03]"
                    style={{ backgroundColor: accentColor }}
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Compact banner/corner mode
  const posClass = POSITION_MAP[position] || POSITION_MAP["top-banner"];

  return (
    <div
      role="region"
      aria-label="Seasonal greeting"
      className={`fixed pointer-events-none px-1 ${posClass}`}
      style={{ zIndex: 36 }}
    >
      <div className="pointer-events-auto relative flex flex-col sm:flex-row sm:items-center gap-2.5 rounded-2xl border border-white/15 bg-[#121318]/92 backdrop-blur-md px-3.5 py-2 text-white shadow-[0_12px_36px_rgba(0,0,0,0.48)]">
        {safeDoodleUrl ? (
          <div className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/10 p-0.5 shrink-0 hidden sm:flex items-center justify-center">
            <img
              src={safeDoodleUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-contain"
            />
          </div>
        ) : (
          <div
            className="w-1 self-stretch rounded-full shrink-0 hidden sm:block"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1 pr-5 sm:pr-0">
          {greeting.badge && (
            <span
              className="inline-block text-[9.5px] font-semibold uppercase tracking-[0.12em] leading-none mb-0.5"
              style={{ color: accentColor }}
            >
              {greeting.badge}
            </span>
          )}
          {headline && (
            <p className="text-[13px] font-semibold tracking-tight text-white leading-tight truncate">
              {headline}
            </p>
          )}
          {message && (
            <p className="text-[11.5px] text-zinc-300 mt-0.5 leading-snug line-clamp-1">
              {message}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {ctaLabel && safeCtaUrl && (
            <a
              href={safeCtaUrl}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold text-[#0b0b0e] transition-transform hover:scale-[1.02]"
              style={{ backgroundColor: accentColor }}
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss greeting"
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
