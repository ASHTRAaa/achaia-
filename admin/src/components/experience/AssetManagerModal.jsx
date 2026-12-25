import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Trash2, Upload, X, FileJson, Image as ImageIcon } from "lucide-react";
import {
  deleteExperienceAsset,
  listExperienceAssets,
  uploadExperienceAsset,
} from "../../lib/experienceApi";
import { useAuth } from "../../context/AuthContext";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AssetManagerModal({ open, onClose, onSelect, selectedUrl = "" }) {
  const { adminProfile } = useAuth();
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [assetName, setAssetName] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    listExperienceAssets()
      .then((data) => {
        if (active) {
          setAssets(data);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load uploaded assets.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const created = await uploadExperienceAsset(
        file,
        assetName || file.name.replace(/\.[^.]+$/, ""),
        adminProfile?.email
      );
      setAssets((prev) => [created, ...prev]);
      setAssetName("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      setError(err?.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (asset) => {
    try {
      await deleteExperienceAsset(asset);
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    } catch (err) {
      setError(err?.message || "Failed to delete asset.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl border border-[#E6E6E9] shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFEFF2] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#141416]">Decorative Asset Library</h2>
            <p className="text-xs text-[#71717A] mt-0.5">
              Upload sanitized SVG, PNG, WebP, or Lottie JSON (max 5 MB, no audio or scripts).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close asset manager"
            className="p-2 rounded-lg text-[#71717A] hover:text-[#141416] hover:bg-[#F4F4F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload bar */}
        <div className="px-6 py-4 bg-[#FAFAFB] border-b border-[#EFEFF2] flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={assetName}
            onChange={(e) => setAssetName(e.target.value)}
            placeholder="Optional asset name (e.g. Diwali Diya Gold)"
            className="flex-1 px-3 py-2 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#141416]/10"
          />
          <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-sm font-medium cursor-pointer shrink-0 transition-colors">
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{uploading ? "Validating..." : "Upload Asset"}</span>
            <input
              ref={fileRef}
              type="file"
              accept=".svg,.png,.webp,.json,image/svg+xml,image/png,image/webp,application/json"
              onChange={handleUpload}
              className="sr-only"
              disabled={uploading}
            />
          </label>
        </div>

        {error && (
          <div className="mx-6 mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Asset Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#71717A]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading assets...</span>
            </div>
          ) : assets.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#F4F4F5] mx-auto flex items-center justify-center text-[#71717A]">
                <ImageIcon className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#141416]">No decorative assets yet</p>
              <p className="text-xs text-[#71717A]">
                Upload an SVG, PNG, WebP, or Lottie JSON to reuse across experiences.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {assets.map((asset) => {
                const isSelected = selectedUrl && selectedUrl === asset.public_url;
                const isJson = asset.mime_type === "application/json";
                return (
                  <div
                    key={asset.id}
                    className={`rounded-xl border overflow-hidden transition-all flex flex-col ${
                      isSelected
                        ? "border-[#141416] ring-2 ring-[#141416]/10"
                        : "border-[#E6E6E9] hover:border-[#A1A1AA]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect?.(asset);
                        onClose?.();
                      }}
                      className="h-28 bg-[#121215] flex items-center justify-center p-3 relative group"
                    >
                      {isJson ? (
                        <div className="flex flex-col items-center gap-1.5 text-zinc-300">
                          <FileJson className="w-8 h-8" />
                          <span className="text-[10px] uppercase tracking-wider">Lottie JSON</span>
                        </div>
                      ) : (
                        <img
                          src={asset.public_url}
                          alt={asset.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      )}
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                    <div className="p-2.5 flex items-center justify-between gap-2 bg-white">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#141416] truncate">{asset.name}</p>
                        <p className="text-[10px] text-[#71717A] truncate">
                          {asset.mime_type.split("/")[1]?.toUpperCase()} · {formatBytes(asset.file_size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(asset)}
                        title="Delete asset"
                        aria-label={`Delete ${asset.name}`}
                        className="p-1.5 rounded-lg text-[#71717A] hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
