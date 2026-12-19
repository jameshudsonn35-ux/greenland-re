"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { AlertTriangle, Check, Loader2, type LucideIcon } from "lucide-react";
import clsx from "clsx";

interface ConfirmationModalProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busyLabel?: string;
  variant?: "danger" | "primary";
  busy?: boolean;
  confirmDisabled?: boolean;
  icon?: LucideIcon;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmationModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  busyLabel = "Please wait...",
  variant = "primary",
  busy = false,
  confirmDisabled = false,
  icon,
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const Icon = icon ?? (variant === "danger" ? AlertTriangle : Check);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onCancel();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[min(28rem,calc(100vw_-_2rem))] max-w-none overflow-y-auto rounded-3xl border border-line bg-surface p-0 text-txt shadow-lift backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span
            className={clsx(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              variant === "danger" ? "bg-danger-soft text-danger-ink" : "bg-primary-soft text-primary",
            )}
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-extrabold text-txt">{title}</h2>
            <div id={descriptionId} className="mt-1 text-sm leading-relaxed text-muted">{description}</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-11 rounded-xl border border-line px-5 text-xs font-extrabold text-txt transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy || confirmDisabled}
            onClick={() => void onConfirm()}
            className={clsx(
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60",
              variant === "danger"
                ? "bg-danger text-white hover:brightness-95"
                : "bg-primary text-primary-foreground hover:bg-primary-hover",
            )}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : variant === "danger" ? <AlertTriangle className="size-4" /> : <Check className="size-4" />}
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
