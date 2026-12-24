import { create } from "zustand";
import { authApi } from "../api/auth.api";
import { setToken, getToken, removeToken } from "../utils/storage";
import { disconnectDeliverySocket } from "../service/socket";

export const useAuthStore = create((set, get) => ({
  /* ================= STATE ================= */
  token: null,
  user: null,

  authLoading: false,
  hydrated: false,
  profileFetched: false,
  otpSessionId: null,
  isRegistered: null,

  // 🔥 App status (MAIN THING)
  appStatus: null,
  currentScreen: null,
  onboardingSteps: {},
  uiFlags: {},
  appStatusFetched: false,
  appStatusLoading: false,
  appStatusError: null,

  /* ================= AUTH READY ================= */
  isAuthReady: () => {
    const { hydrated, token, profileFetched } = get();
    if (!hydrated) return false;
    if (!token) return true;
    return profileFetched;
  },

  /* ================= HYDRATE ================= */
  hydrate: async () => {
    try {
      const token = await getToken();

      if (!token) {
        set({
          token: null,
          user: null,
          hydrated: true,
          profileFetched: true,
          appStatus: null,
          currentScreen: null,
          onboardingSteps: {},
          uiFlags: {},
          appStatusFetched: false,
          appStatusLoading: false,
          appStatusError: null,
        });
        return;
      }

      set({
        token,
        hydrated: true,
        profileFetched: false,
        appStatusFetched: false,
        appStatusLoading: false,
        appStatusError: null,
      });
    } catch (e) {
      console.log("Hydrate error:", e);

      set({
        token: null,
        user: null,
        hydrated: true,
        profileFetched: true,
      });
    }
  },

  /* ================= FETCH APP STATUS ================= */

  fetchAppStatus: async () => {
    const requestedToken = get().token;
    set({
      appStatusLoading: true,
      appStatusError: null,
    });

    try {
      const res = await authApi.getStatusOfOnboard();
      const data = res?.data ?? res;

      if (get().token !== requestedToken) {
        throw new Error("SESSION_EXPIRED");
      }

      set({
        appStatus: data,
        user: data?.agent || null,
        currentScreen: data?.current_screen || null,
        onboardingSteps: data?.onboarding?.steps || {},
        uiFlags: data?.ui_flags || {},
        profileFetched: true,
        appStatusFetched: true,
        appStatusLoading: false,
        appStatusError: null,
      });

      return data;
    } catch (error) {
      console.log("App status error:", error);

      if (get().token !== requestedToken) {
        throw error;
      }

      const status = error?.response?.status;
      const message =
        error?.response?.data?.message || error?.message || "App status failed";

      if (
        status === 401 ||
        String(message).toLowerCase().includes("session expired")
      ) {
        if (requestedToken) {
          await get().logout(requestedToken);
        }
        throw new Error("SESSION_EXPIRED");
      }

      // Keep the request retryable.
      set({
        appStatusFetched: false,
        appStatusLoading: false,
        appStatusError: message,
        profileFetched: false,
      });

      return { error: true, message };
    }
  },

  /* ================= SEND OTP ================= */
  sendOtp: async (phone) => {
    try {
      set({ authLoading: true });

      const res = await authApi.loginOrRegister({
        mobile_number: phone,
      });
      console.log(res);
      set({
        isRegistered: res?.isRegistered ?? null,
        otpSessionId: res?.otpSessionId || null,
        authLoading: false,
      });

      return res;
    } catch (e) {
      console.log(e);

      set({ authLoading: false });

      throw e;
    }
  },

  /* ================= VERIFY OTP ================= */
  verifyOtp: async (payload) => {
    try {
      set({ authLoading: true });
      const { otpSessionId } = get();

      const res = await authApi.verifyOtp({
        ...payload,
        sessionId: otpSessionId || "rider-app",
      });

      // ⚠️ HANDLE CONFLICT FIRST
      if (res?.conflict) {
        set({ authLoading: false });
        return res; // 👈 return early
      }

      // ❌ SAFETY CHECK
      if (!res?.token) {
        set({ authLoading: false });
        return res;
      }

      // ✅ ONLY STORE TOKEN WHEN VALID
      await setToken(res.token);

      set({
        token: res.token,
        authLoading: false,
      });

      // 🔥 Fetch app state
      await get().fetchAppStatus();

      return res;
    } catch (e) {
      console.log(e);
      set({ authLoading: false });
      throw e;
    }
  },

  /* ================= LOGOUT ================= */
  logout: async (expectedToken) => {
    if (expectedToken && get().token !== expectedToken) {
      return false;
    }

    try {
      await removeToken();
    } catch (e) {
      console.error("removeToken error:", e);
    }

    if (expectedToken && get().token !== expectedToken) {
      const currentToken = get().token;
      if (currentToken) {
        try {
          await setToken(currentToken);
        } catch (error) {
          console.error("Unable to preserve the newer session token:", error);
        }
      }
      return false;
    }

    try {
      if (typeof disconnectDeliverySocket === "function") {
        disconnectDeliverySocket();
      }
    } catch (e) {
      console.log("Socket disconnect error:", e);
    }

    set({
      token: null,
      user: null,
      authLoading: false,
      isRegistered: null,
      otpSessionId: null,

      hydrated: true,
      profileFetched: false,
      appStatusFetched: false,
      appStatusLoading: false,
      appStatusError: null,

      appStatus: null,
      currentScreen: null,
      onboardingSteps: {},
      uiFlags: {},
    });

    return true;
  },

  clearAuth: () => {
    set({
      token: null,
      user: null,
      authLoading: false,
      isRegistered: null,
      otpSessionId: null,

      hydrated: true,
      profileFetched: false,

      appStatus: null,
      currentScreen: null,
      onboardingSteps: {},
      uiFlags: {},
    });
  },

  /* ================= HELPERS ================= */

  // 🔥 Get current screen directly
  getCurrentScreen: () => get().currentScreen,

  // 🔥 Check step completion
  isStepCompleted: (step) => {
    return get().onboardingSteps?.[step]?.completed || false;
  },

  // 🔥 Force refresh (after form submit)
  refreshAppStatus: async () => {
    return await get().fetchAppStatus();
  },
}));
