import { useCallback, useEffect, useRef, useState } from "react";
import {
  Copy,
  Check,
  ExternalLink,
  Link2,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  X,
} from "lucide-react";
import { MAIN_SITE_URL } from "../../lib/supabaseClient";
import { generatePreviewToken } from "../../lib/experienceApi";
import { useAuth } from "../../context/AuthContext";

const VIEWPORTS = [
  { key: "desktop", label: "Desktop", icon: Monitor, width: "100%" },
  { key: "tablet", label: "Tablet", icon: Tablet, width: "768px" },
  { key: "mobile", label: "Mobile", icon: Smartphone, width: "390px" },
];

export default function LivePreviewModal({ open, onClose, experience }) {
  const { adminProfile } = useAuth();
  const iframeRef = useRef(null);
  const [viewport, setViewport] = useState("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [showEffects, setShowEffects] = useState(true);
  const [showGreeting, setShowGreeting] = useState(true);
  const [previewPath, setPreviewPath] = useState("/");
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [linkError, setLinkError] = useState("");

  const iframeSrc = `${MAIN_SITE_URL}${previewPath}?experience_studio_preview=1`;

  const pushPreview = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !experience) return;
    win.postMessage(
      {
        type: "ACHAIA_EXPERIENCE_PREVIEW_UPDATE",
        experience,
        showEffects,
        showGreeting,
      },
      "*"
    );
  }, [experience, showEffects, showGreeting]);

  useEffect(() => {
    if (!open) return undefined;
    const onMessage = (event) => {
      if (event?.data?.type === "ACHAIA_EXPERIENCE_PREVIEW_READY") {
        pushPreview();
      }
    };
    window.addEventListener("message", onMessage);
    const timer = window.setTimeout(pushPreview, 400);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
    };
  }, [open, pushPreview]);

  useEffect(() => {
    if (open) pushPreview();
  }, [open, experience, showEffects, showGreeting, pushPreview]);

  if (!open) return null;

  const handleGenerateShareLink = async () => {
    if (!experience?.id) {
      setLinkError("Save the experience as a draft first to generate an expiring preview link.");
      return;
    }
    setGeneratingLink(true);
    setLinkError("");
    try {
      const result = await generatePreviewToken(experience.id, 24, adminProfile?.email);
      const url = `${MAIN_SITE_URL}${previewPath}?experience_preview=${result.preview_token}`;
      setShareUrl(url);
    } catch (err) {
      setLinkError(err?.message || "Failed to generate preview link.");
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const activeVp = VIEWPORTS.find((v) => v.key === viewport) || VIEWPORTS[0];

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#0d0d10]/95 flex flex-col ${
        fullscreen ? "p-0" : "p-2 sm:p-4"
      }`}
    >
      {/* Toolbar */}
      <div
        className={`bg-[#17171b] border border-white/10 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          fullscreen ? "rounded-none border-x-0 border-t-0" : "rounded-t-2xl"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Return to editor</span>
          </button>
          <div className="hidden sm:block min-w-0">
            <p className="text-xs font-semibold truncate">
              {experience?.name || "Untitled Experience"}
            </p>
            <p className="text-[11px] text-zinc-400">
              Live Preview Mode · Changes are not published
            </p>
          </div>
        </div>

        {/* Center Viewport Switcher */}
        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
          {VIEWPORTS.map((vp) => {
            const Icon = vp.icon;
            return (
              <button
                key={vp.key}
                type="button"
                onClick={() => setViewport(vp.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  viewport === vp.key
                    ? "bg-white text-[#141416]"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{vp.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          <select
            value={previewPath}
            onChange={(e) => setPreviewPath(e.target.value)}
            aria-label="Preview page"
            className="bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-zinc-200 focus:outline-none"
          >
            <option value="/">Homepage</option>
            <option value="/services">Services</option>
            <option value="/work">Work</option>
            <option value="/about">About</option>
            <option value="/products">Products</option>
            <option value="/blog">Blog</option>
            <option value="/contact">Contact</option>
          </select>

          <button
            type="button"
            onClick={() => setShowEffects((s) => !s)}
            title="Toggle seasonal effects"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showEffects
                ? "bg-amber-400/20 border-amber-400/40 text-amber-200"
                : "bg-transparent border-white/10 text-zinc-400"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Effects</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGreeting((s) => !s)}
            title="Toggle greeting"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showGreeting
                ? "bg-sky-400/20 border-sky-400/40 text-sky-200"
                : "bg-transparent border-white/10 text-zinc-400"
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Greeting</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateShareLink}
            disabled={generatingLink}
            title="Generate expiring 24h preview link"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{generatingLink ? "Creating..." : "Share Link"}</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition-colors"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Optional Share Link Banner */}
      {(shareUrl || linkError) && (
        <div className="bg-[#1e1e24] border-x border-b border-white/10 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          {linkError ? (
            <span className="text-rose-300">{linkError}</span>
          ) : (
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="text-emerald-300 font-medium shrink-0">24h Preview Link:</span>
              <input
                readOnly
                value={shareUrl}
                className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-zinc-200 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open</span>
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setShareUrl("");
              setLinkError("");
            }}
            className="text-zinc-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Iframe Canvas */}
      <div
        className={`flex-1 bg-[#09090b] border-x border-b border-white/10 overflow-hidden flex items-center justify-center ${
          fullscreen ? "rounded-none border-0" : "rounded-b-2xl p-2 sm:p-4"
        }`}
      >
        <div
          className={`h-full bg-black transition-all duration-200 shadow-2xl overflow-hidden ${
            viewport !== "desktop" ? "rounded-2xl border border-white/15" : "rounded-lg w-full"
          }`}
          style={{ width: activeVp.width, maxWidth: "100%" }}
        >
          <iframe
            ref={iframeRef}
            src={iframeSrc}
            title="Experience Studio Live Preview"
            className="w-full h-full border-0 bg-black"
            onLoad={pushPreview}
          />
        </div>
      </div>
    </div>
  );
}

