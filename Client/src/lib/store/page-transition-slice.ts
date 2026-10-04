import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type NavigationOptions = {
  replace?: boolean;
  scroll?: boolean;
};

/**
 * Returns true when it took over the navigation and the caller should `preventDefault`. Imperative
 * by nature — the transition machine owns refs and an animation phase that Redux has no business
 * holding — so it is registered once by <PageTransition> and read back through `usePageTransition`.
 */
export type Navigate = (destination: string, options?: NavigationOptions) => boolean;

/**
 * Used only for the render that happens before <PageTransition> has mounted and registered its
 * callback — children always render first. Returning false lets the underlying <Link> navigate
 * natively instead of swallowing the click, so the one un-animated navigation is a downgrade and
 * never a dead link.
 */
export const untransitionedNavigate: Navigate = () => false;

type PageTransitionState = {
  navigate: Navigate | null;
};

const initialState: PageTransitionState = { navigate: null };

export const pageTransitionSlice = createSlice({
  name: "pageTransition",
  initialState,
  reducers: {
    navigateRegistered(state, action: PayloadAction<Navigate>) {
      state.navigate = action.payload;
    },
    navigateUnregistered(state) {
      state.navigate = null;
    },
  },
});

export const { navigateRegistered, navigateUnregistered } = pageTransitionSlice.actions;

export const pageTransitionReducer = pageTransitionSlice.reducer;

export const selectNavigate = (state: { pageTransition: PageTransitionState }) => state.pageTransition.navigate;