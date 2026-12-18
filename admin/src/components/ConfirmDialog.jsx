import { useEffect, useRef } from "react";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  danger = true,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel?.();
      }}
      className="backdrop:bg-black/40 backdrop:backdrop-blur-[2px] rounded-2xl border border-[#E6E6E9] bg-white p-0 shadow-2xl max-w-md w-[calc(100%-2rem)]"
    >
      <div className="p-6 space-y-3">
        <h3 className="text-base font-semibold text-[#141416]">{title}</h3>
        <p className="text-sm text-[#52525B] leading-relaxed">{message}</p>
        <div className="pt-4 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-sm font-medium text-[#141416] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors ${
              danger
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#141416] hover:bg-[#2A2A2E]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

