"use client";

import { useMemo } from "react";
import { useAppDispatch } from "./hooks";
import { toastDismissed, toastShown, type ToastVariant } from "./toast-slice";

/** Imperative toast API for components. `show` queues a toast, `dismiss` clears one early. */
export function useToast() {
  const dispatch = useAppDispatch();

  return useMemo(
    () => ({
      show: (message: string, variant: ToastVariant = "info") => dispatch(toastShown(message, variant)),
      dismiss: (id: string) => dispatch(toastDismissed(id)),
    }),
    [dispatch],
  );
}
