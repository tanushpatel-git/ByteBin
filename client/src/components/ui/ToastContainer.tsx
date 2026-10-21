"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, CircleAlert, Info, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { selectToasts, toastDismissed, type Toast, type ToastVariant } from "@/lib/store/toast-slice";

/** Toasts appear, then leave on their own after 3 seconds (or sooner via the X / dismiss). */
const AUTO_DISMISS_MS = 3000;

const ACCENT: Record<ToastVariant, string> = {
  success: "border-l-[#8c9673]",
  error: "border-l-[#b66a58]",
  info: "border-l-[#7c7e73]",
};

const ICON: Record<ToastVariant, typeof Check> = {
  success: Check,
  error: CircleAlert,
  info: Info,
};

function ToastItem({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch();
  const reduceMotion = useReducedMotion();
  const Icon = ICON[toast.variant];

  useEffect(() => {
    const timer = window.setTimeout(() => dispatch(toastDismissed(toast.id)), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [dispatch, toast.id]);

  return (
    <motion.div
      layout
      role="status"
      aria-live="polite"
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-auto flex w-[min(360px,calc(100vw-32px))] items-start gap-3 rounded-[9px] border border-l-[3px] border-[#deded1] bg-[#252721] px-4 py-3 text-xs text-white shadow-[0_8px_30px_#0002] ${ACCENT[toast.variant]}`}
    >
      <Icon size={15} className="mt-px shrink-0" aria-hidden="true" />
      <span className="flex-1 leading-[1.5]">{toast.message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => dispatch(toastDismissed(toast.id))}
        className="shrink-0 cursor-pointer rounded p-0.5 text-white/60 transition-colors hover:text-white"
      >
        <X size={14} />
      </button>
    </motion.div>
  );
}

export function ToastContainer() {
  const toasts = useAppSelector(selectToasts);

  return (
    <div className="pointer-events-none fixed bottom-[22px] right-6 z-[2000] flex flex-col items-end gap-2 max-[560px]:right-4">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </AnimatePresence>
    </div>
  );
}
