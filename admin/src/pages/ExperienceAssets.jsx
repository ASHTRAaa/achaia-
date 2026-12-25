import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  FileJson,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import {
  deleteExperienceAsset,
  listExperienceAssets,
  uploadExperienceAsset,
} from "../lib/experienceApi";
import { useAuth } from "../context/AuthContext";
import ConfirmDialog from "../components/ConfirmDialog";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ExperienceAssets() {
  const { adminProfile } = useAuth();
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [assetName, setAssetName] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    listExperienceAssets()
      .then(setAssets)
      .catch((err) => setError(err?.message || "Failed to load assets."))
      .finally(() => setLoading(false));
  }, []);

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

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteExperienceAsset(pendingDelete);
      setAssets((prev) => prev.filter((a) => a.id !== pendingDelete.id));
    } catch (err) {
      setError(err?.message || "Failed to delete asset.");
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/experiences"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] hover:text-[#141416] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Experience Studio</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">
            Decorative Assets
          </h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            Upload sanitized SVG, PNG, WebP, or Lottie JSON artwork for seasonal campaigns.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6E6E9] bg-[#FAFAFB] p-4 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={assetName}
          onChange={(e) => setAssetName(e.target.value)}
          placeholder="Asset display name (e.g. Christmas Santa Sleigh)"
          className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E6E6E9] bg-white text-sm text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#141416]/10"
        />
        <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-sm font-medium cursor-pointer shrink-0 transition-colors">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          <span>{uploading ? "Validating & Uploading..." : "Upload Asset"}</span>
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
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#71717A]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading decorative assets...</span>
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D4D4D8] p-12 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-[#F4F4F5] mx-auto flex items-center justify-center text-[#71717A]">
            <ImageIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-[#141416]">No decorative assets uploaded</p>
          <p className="text-xs text-[#71717A]">
            Max 5 MB per file. SVG uploads are automatically sanitized before storage.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {assets.map((asset) => {
            const isJson = asset.mime_type === "application/json";
            return (
              <div
                key={asset.id}
                className="rounded-2xl border border-[#E6E6E9] bg-white overflow-hidden flex flex-col"
              >
                <div className="h-36 bg-[#111114] flex items-center justify-center p-4">
                  {isJson ? (
                    <div className="flex flex-col items-center gap-1.5 text-zinc-300">
                      <FileJson className="w-9 h-9" />
                      <span className="text-[11px] uppercase tracking-wider">Lottie JSON</span>
                    </div>
                  ) : (
                    <img
                      src={asset.public_url}
                      alt={asset.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#141416] truncate">{asset.name}</p>
                    <p className="text-xs text-[#71717A] truncate">
                      {asset.mime_type.split("/")[1]?.toUpperCase()} · {formatBytes(asset.file_size)}
                    </p>
                    <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                      {new Date(asset.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(asset)}
                    aria-label={`Delete ${asset.name}`}
                    className="p-2 rounded-lg text-[#71717A] hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete decorative asset?"
        message={`"${pendingDelete?.name}" will be permanently removed from storage. Any experience still referencing it will stop displaying that overlay.`}
        confirmLabel="Delete Asset"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

