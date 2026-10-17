import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "./auth-slice";
import { pageTransitionReducer, navigateRegistered } from "./page-transition-slice";

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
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
      }),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];