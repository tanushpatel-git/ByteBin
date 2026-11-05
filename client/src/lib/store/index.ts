import { configureStore } from "@reduxjs/toolkit";
import { authReducer, uploadAvatarThunk } from "./auth-slice";
import { toastReducer } from "./toast-slice";
import { pageTransitionReducer, navigateRegistered } from "./page-transition-slice";
import { listenerMiddleware } from "./listeners";

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      toast: toastReducer,
      pageTransition: pageTransitionReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        // The transition machine holds a navigate callback, and an avatar upload carries a File
        // through the thunk lifecycle. Neither is state worth persisting or replaying.
        serializableCheck: {
          ignoredActions: [
            navigateRegistered.type,
            uploadAvatarThunk.pending.type,
            uploadAvatarThunk.fulfilled.type,
            uploadAvatarThunk.rejected.type,
          ],
          ignoredPaths: ["pageTransition.navigate"],
        },
      }).prepend(listenerMiddleware.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];