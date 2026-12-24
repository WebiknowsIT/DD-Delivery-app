import axios from "axios";
import { router } from "expo-router";
import Toast from "react-native-toast-message";
import { ENV } from "../constants/env";
import i18n from "../i18n";
import { useAuthStore } from "../store/authStore";

const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || ENV.API_BASE_URL,
  timeout: 10000,
});

const sessionLogoutPromises = new Map();

const logoutInvalidatedSession = async (token) => {
  const pendingLogout = sessionLogoutPromises.get(token);
  if (pendingLogout) return pendingLogout;

  const logoutPromise = (async () => {
    if (useAuthStore.getState().token !== token) return;

    const loggedOut = await useAuthStore.getState().logout(token);
    if (loggedOut && !useAuthStore.getState().token) {
      router.replace("/(auth)/login");
      Toast.show({
        type: "info",
        text1: i18n.t("session_ended_title"),
        text2: i18n.t("session_ended_message"),
      });
    }
  })();

  sessionLogoutPromises.set(token, logoutPromise);

  try {
    await logoutPromise;
  } finally {
    if (sessionLogoutPromises.get(token) === logoutPromise) {
      sessionLogoutPromises.delete(token);
    }
  }
};

api.interceptors.request.use(
  async (config) => {
    const skipAuth = config.skipAuth === true;
    const token = skipAuth ? null : useAuthStore.getState().token;

    config._sessionToken = token;
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (skipAuth && config.headers) {
      if (typeof config.headers.delete === "function") {
        config.headers.delete("Authorization");
      } else {
        delete config.headers.Authorization;
        delete config.headers.authorization;
      }
    }

    delete config.skipAuth;
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const status = error?.response?.status;
    const message =
      error?.response?.data?.message ||
      error?.message ||
      "Something went wrong";

    const requestToken = error?.config?._sessionToken;
    const isSameSession =
      requestToken && useAuthStore.getState().token === requestToken;

    if (status === 401 && isSameSession) {
      await logoutInvalidatedSession(requestToken);
      return Promise.reject(new Error("SESSION_EXPIRED"));
    }

    return Promise.reject(error instanceof Error ? error : new Error(message));
  },
);

export default api;
