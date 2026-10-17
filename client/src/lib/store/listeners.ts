import { createListenerMiddleware } from "@reduxjs/toolkit";
import { updatePasswordThunk } from "./auth-slice";
import { toastShown } from "./toast-slice";

/**
 * Reactive side effects that must run no matter which component is mounted. The password toast is
 * the motivating case: the request may resolve after the settings panel unmounts, so reducing it
 * to a toast here — rather than inside the panel — is what makes the notification reliable.
 */
export const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
  actionCreator: updatePasswordThunk.fulfilled,
  effect: (action, api) => {
    if (action.payload.success) {
      api.dispatch(toastShown("Password changed successfully.", "success"));
    } else {
      api.dispatch(toastShown(action.payload.message, "error"));
    }
  },
});

listenerMiddleware.startListening({
  actionCreator: updatePasswordThunk.rejected,
  effect: (_action, api) => {
    api.dispatch(toastShown("We couldn’t update your password. Check your connection and try again.", "error"));
  },
});
