// Shared safe runtime schema helpers for the public Experience Studio renderer.
// Contains zero executable code evaluation and zero audio features.

export const LAYER_Z_INDEX = {
  background: 1,
  "below-ui": 5, // Strictly behind Hero text (z-10), CookieConsent (z-40), Navbar (z-50), AgentWidget (z-50)
  "above-content": 15, // Decorative overlay still strictly below interactive chrome (z-40 / z-50)
};

export const APPROVED_EFFECT_TYPES = new Set([
  "snowfall",
  "floating-particles",
  "golden-particles",
  "confetti",
  "fireworks",
  "sparkles",
  "floating-decorations",
  "custom-overlay",
  "fairy-lights",
  "santa-sleigh",
]);

export function sanitizeCtaUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeAssetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizePathname(path) {
  if (!path || typeof path !== "string") return "/";
  const clean = path.split("?")[0].split("#")[0].replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

export function matchesPageTargeting(targeting, pathname) {
  const mode = targeting?.pagesMode || "all";
  const current = normalizePathname(pathname);

  if (mode === "all") return true;
  if (mode === "home") return current === "/";

  if (mode === "selected") {
    const pages = Array.isArray(targeting?.selectedPages) ? targeting.selectedPages : [];
    if (pages.length === 0) return false;
    return pages.some((pattern) => {
      const norm = normalizePathname(pattern);
      if (norm === "/") return current === "/";
      if (norm.endsWith("/*")) {
        const prefix = norm.slice(0, -2);
        return current === prefix || current.startsWith(`${prefix}/`);
      }
      return current === norm || current.startsWith(`${norm}/`);
    });
  }

  return true;
}

export function getDeviceCategory(width) {
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

export function matchesDeviceTargeting(targeting, device) {
  const devices = targeting?.devices;
  if (!devices) return true;
  if (device === "mobile") return devices.mobile !== false;
  if (device === "tablet") return devices.tablet !== false;
  return devices.desktop !== false;
}

