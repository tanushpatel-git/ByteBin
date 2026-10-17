import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "./auth-slice";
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
        // The only non-serializable value we hold is the transition machine's navigate callback,
        // which is registered once by <PageTransition> and is not state worth persisting or
        // replaying. Everything else must stay strictly serialisable.
        serializableCheck: {
          ignoredActions: [navigateRegistered.type],
          ignoredPaths: ["pageTransition.navigate"],
        },
      }).prepend(listenerMiddleware.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];