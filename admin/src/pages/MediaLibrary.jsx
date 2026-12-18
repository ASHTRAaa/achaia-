import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Trash2, Upload } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import { deleteBlogImage, listBlogImages, uploadBlogImage } from "../lib/adminApi";

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function MediaLibrary() {
  const [images, setImages] = useState([]);
  const [folder, setFolder] = useState("posts");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    listBlogImages(folder)
      .then((list) => {
        if (active) setImages(list);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load media library.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [folder]);

  const handleUploadFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = [];
      for (const file of files) {
        const res = await uploadBlogImage(file, folder);
        uploaded.push({
          id: res.path,
          name: file.name,
          path: res.path,
          size: file.size,
          publicUrl: res.publicUrl,
        });
      }
      setImages((prev) => [...uploaded, ...prev]);
    } catch (err) {
      setError(err?.message || "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCopy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.publicUrl);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setError("Could not copy URL to clipboard.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    try {
      await deleteBlogImage(deleteTarget.path);
      setImages((prev) => prev.filter((img) => img.path !== deleteTarget.path));
    } catch (err) {
      setError(err?.message || "Failed to delete image.");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">Media Library</h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            Upload, copy URLs, and manage images stored in Supabase&apos;s <code className="font-mono text-xs">blog-images</code> bucket.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={handleUploadFiles}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141416] hover:bg-[#27272A] disabled:opacity-50 text-white text-sm font-medium"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{uploading ? "Uploading..." : "Upload Images"}</span>
          </button>
        </div>
      </div>

      {/* Folder Tabs */}
      <div className="flex items-center gap-1 border-b border-[#EFEFF2]">
        {[
          { id: "posts", label: "Inline Blog Images" },
          { id: "covers", label: "Cover Images" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              if (folder !== f.id) {
                setLoading(true);
                setError("");
                setFolder(f.id);
              }
            }}
            className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              folder === f.id
                ? "border-[#141416] text-[#141416]"
                : "border-transparent text-[#71717A] hover:text-[#141416]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-[#71717A]">Loading images...</p>
      ) : images.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-[#D4D4D8] bg-[#FAFAFB] space-y-2">
          <p className="text-sm font-medium text-[#141416]">No images in this folder yet</p>
          <p className="text-xs text-[#71717A]">
            Upload PNG, JPEG, WebP, or GIF files (up to 5 MB each).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {images.map((item) => (
            <div
              key={item.path}
              className="rounded-2xl border border-[#E6E6E9] overflow-hidden bg-white flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#F4F4F5] overflow-hidden">
                <img
                  src={item.publicUrl}
                  alt={item.name}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#141416] truncate">{item.name}</p>
                  {item.size ? (
                    <p className="text-[11px] text-[#71717A]">{formatBytes(item.size)}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6E6E9] hover:bg-[#F4F4F5] text-xs font-medium text-[#141416]"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.name}`}
                    className="p-1.5 rounded-lg border border-[#E6E6E9] hover:bg-rose-50 hover:border-rose-200 text-[#71717A] hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete image?"
        message="Any blog post embedding this image URL will show a broken image. Continue?"
        confirmLabel="Delete Image"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
