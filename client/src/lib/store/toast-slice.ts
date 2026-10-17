import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";

export type ToastVariant = "success" | "error" | "info";

export type Toast = {
  id: string;
  message: string;
  variant: ToastVariant;
};

type ToastState = {
  items: Toast[];
};

const initialState: ToastState = { items: [] };

/**
 * Global toast queue. Living in the store means a toast raised by a background task (a password
 * change that finished after the user left Settings) still renders — it is not tied to the
 * component that happened to kick the work off.
 */
export const toastSlice = createSlice({
  name: "toast",
  initialState,
  reducers: {
    toastShown: {
      reducer(state, action: PayloadAction<Toast>) {
        state.items.push(action.payload);
      },
      prepare(message: string, variant: ToastVariant = "info") {
        return { payload: { id: nanoid(), message, variant } };
      },
    },
    toastDismissed(state, action: PayloadAction<string>) {
      state.items = state.items.filter((toast) => toast.id !== action.payload);
    },
  },
});

export const { toastShown, toastDismissed } = toastSlice.actions;

export const toastReducer = toastSlice.reducer;

export const selectToasts = (state: { toast: ToastState }) => state.toast.items;
