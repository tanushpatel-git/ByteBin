import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { apiFetch, bootstrapSession } from "@/lib/http/api-client";
import { setAuthSnapshot, type AuthSnapshot } from "@/lib/auth/auth-store";
import type { AuthRole, SessionUser } from "@/features/auth/types";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

export type Credentials = { email: string; password: string };
export type Registration = Credentials & { name: string; role: AuthRole };

export type AuthResult = { success: true; user: SessionUser } | { success: false; message: string };

/**
 * The access token is deliberately absent. It lives in `@/lib/auth/auth-store` as a module variable
 * and never enters Redux, so it stays out of devtools and out of any serialised state. The slice
 * mirrors the user for rendering only — the backend re-checks the token on every request.
 */
/**
 * Password updates can outlive the screen that started them: the user may change route while the
 * request is still in flight. Keeping the status in Redux (which sits above the router) means a
 * remounted settings panel can still render "Saving…" and, once the request lands, "Password
 * changed" — instead of falling back to a fresh idle button that lies about the work in progress.
 */
export type PasswordUpdateStatus = "idle" | "pending" | "success" | "error";

type PasswordUpdateState = {
  status: PasswordUpdateStatus;
  message: string | null;
};

type AuthState = {
  user: SessionUser | null;
  ready: boolean;
  password: PasswordUpdateState;
};

const initialState: AuthState = {
  user: null,
  ready: false,
  password: { status: "idle", message: null },
};

function adopt(user: SessionUser, accessToken: string): AuthResult {
  setAuthSnapshot({ accessToken, user });
  return { success: true, user };
}

export const bootstrapSessionThunk = createAsyncThunk("auth/bootstrap", () => bootstrapSession());

export const signInThunk = createAsyncThunk(
  "auth/signIn",
  async ({ email, password }: Credentials): Promise<AuthResult> => {
    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: email.trim(), password }),
    });

    if (!result.success) return { success: false, message: result.message };

    return adopt(result.user, result.accessToken);
  },
);

export const signUpThunk = createAsyncThunk(
  "auth/signUp",
  async ({ name, email, password, role }: Registration): Promise<AuthResult> => {
    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
    });

    if (!result.success) return { success: false, message: result.message };

    return adopt(result.user, result.accessToken);
  },
);

export const signInWithIdTokenThunk = createAsyncThunk(
  "auth/signInWithIdToken",
  async ({ idToken, role }: { idToken: string; role?: AuthRole }): Promise<AuthResult> => {
    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/firebase/session", {
      method: "POST",
      body: JSON.stringify({ idToken, ...(role ? { role } : {}) }),
    });

    if (!result.success) return { success: false, message: result.message };

    return adopt(result.user, result.accessToken);
  },
);

export const signOutThunk = createAsyncThunk(
  "auth/signOut",
  async (scope: "current" | "all"): Promise<void> => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST", body: JSON.stringify({ scope }) });
    } finally {
      // Drop the access token even if the network call failed; the cookie is cleared server-side.
      setAuthSnapshot(null);
    }
  },
);

export const deleteAccountThunk = createAsyncThunk(
  "auth/deleteAccount",
  async (): Promise<{ success: true } | { success: false; message: string }> => {
    const result = await apiFetch("/api/auth/account", { method: "DELETE" });

    if (!result.success) return { success: false, message: result.message };

    // The row is gone and the cookie was cleared with it, so the local snapshot must go too.
    setAuthSnapshot(null);
    return { success: true };
  },
);

export const updateRoleThunk = createAsyncThunk(
  "auth/updateRole",
  async (role: AuthRole): Promise<AuthResult> => {
    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/auth/account", {
      method: "PATCH",
      body: JSON.stringify({ role }),
    });

    if (!result.success) return { success: false, message: result.message };

    // adopt() swaps in the newly-signed access token so downstream services read the new role too.
    return adopt(result.user, result.accessToken);
  },
);

export const uploadAvatarThunk = createAsyncThunk(
  "auth/uploadAvatar",
  async (file: File): Promise<AuthResult> => {
    const body = new FormData();
    body.append("file", file);

    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/profile/avatar", {
      method: "POST",
      body,
    });

    if (!result.success) return { success: false, message: result.message };

    return adopt(result.user, result.accessToken);
  },
);

export const removeAvatarThunk = createAsyncThunk(
  "auth/removeAvatar",
  async (): Promise<AuthResult> => {
    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/profile/avatar", {
      method: "DELETE",
    });

    if (!result.success) return { success: false, message: result.message };

    return adopt(result.user, result.accessToken);
  },
);

export const updatePasswordThunk = createAsyncThunk(
  "auth/updatePassword",
  async (
    { currentPassword, newPassword }: { currentPassword?: string; newPassword: string },
  ): Promise<AuthResult> => {
    const result = await apiFetch<{ accessToken: string; user: SessionUser }>("/api/auth/password", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    if (!result.success) return { success: false, message: result.message };

    // The server flips `hasPassword` to true and re-caches the projection; adopt() mirrors both the
    // refreshed user and the freshly-signed access token so the settings card updates immediately.
    return adopt(result.user, result.accessToken);
  },
);

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /**
     * The token store is the single source of truth and is also written from `apiFetch` (token
     * refresh, forced logout). This mirrors those writes into Redux so React re-renders.
     */
    sessionSnapshotChanged(state, action: PayloadAction<AuthSnapshot>) {
      state.user = action.payload?.user ?? null;
    },
    /** Called when the user starts editing again, so a past result stops being announced. */
    passwordUpdateReset(state) {
      if (state.password.status !== "idle") {
        state.password = { status: "idle", message: null };
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSessionThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.ready = true;
      })
      .addCase(bootstrapSessionThunk.rejected, (state) => {
        state.ready = true;
      })
      // The thunk is owned by the store, not the component, so these transitions land even after
      // the settings panel has unmounted.
      .addCase(updatePasswordThunk.pending, (state) => {
        state.password = { status: "pending", message: null };
      })
      .addCase(updatePasswordThunk.fulfilled, (state, action) => {
        state.password = action.payload.success
          ? { status: "success", message: null }
          : { status: "error", message: action.payload.message };
      })
      .addCase(updatePasswordThunk.rejected, (state) => {
        state.password = {
          status: "error",
          message: "We couldn’t update your password. Check your connection and try again.",
        };
      });
  },
});

export const { sessionSnapshotChanged, passwordUpdateReset } = authSlice.actions;

export const authReducer = authSlice.reducer;

export const selectAuthUser = (state: { auth: AuthState }) => state.auth.user;

/** False until the bootstrap settles, so chrome can hold off claiming the visitor is signed out. */
export const selectAuthReady = (state: { auth: AuthState }) => state.auth.ready;

export const selectPasswordStatus = (state: { auth: AuthState }) => state.auth.password.status;

export const selectPasswordMessage = (state: { auth: AuthState }) => state.auth.password.message;