import { Redirect, Slot, useSegments } from "expo-router";
import { AppState, View } from "react-native";
import React, { useEffect, useState, useCallback } from "react";
import NetInfo from "@react-native-community/netinfo";
import Toast from "react-native-toast-message";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as SplashScreen from "expo-splash-screen";
import * as SecureStore from "expo-secure-store";
import { enableFreeze, enableScreens } from "react-native-screens";
import { initI18n } from "../src/i18n";
import GradientSplashScreen from "../src/components/layout/gradientSplashScreen";
import OfflineScreen from "../src/components/layout/OfflineScreen";
import { toastConfig } from "../src/components/toast/toastConfig";
import { Colors } from "../src/theme";
import { usePendingOrderSound } from "../src/hooks/usePendingOrderSound";
import { useAuthStore } from "../src/store/authStore";
import "../src/utils/locationTask";
import TrackingManager from "../src/service/trackingService";
import { useAppUpdate } from "../src/hooks/useAppUpdate";
import AppUpdateModal from "../src/components/common/AppUpdateModal";
import { useAgentStore } from "../src/store/agentStore";
import { authApi } from "../src/api/auth.api";

/* ---------- PERFORMANCE ---------- */

enableScreens(true);
enableFreeze(true);

/* ---------- KEEP NATIVE SPLASH ---------- */

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const { updateInfo, closeUpdate } = useAppUpdate();
  const [isConnected, setIsConnected] = useState(true);

  const [appReady, setAppReady] = useState(false);

  const [showCustomSplash, setShowCustomSplash] = useState(true);

  const token = useAuthStore((s) => s.token);
  const clearAgentData = useAgentStore((s) => s.clearAgentData);
  const segments = useSegments();

  useEffect(() => {
    if (!token) return;

    let active = true;
    let checkingSession = false;

    const validateSession = async () => {
      if (
        !active ||
        checkingSession ||
        AppState.currentState !== "active" ||
        useAuthStore.getState().token !== token
      ) {
        return;
      }

      checkingSession = true;
      try {
        await authApi.getStatusOfOnboard();
      } catch (error) {
        if (
          active &&
          useAuthStore.getState().token === token &&
          error?.message !== "SESSION_EXPIRED"
        ) {
          console.warn("[SessionMonitor] Session check failed", {
            status: error?.response?.status,
            message: error?.message,
          });
        }
      } finally {
        checkingSession = false;
      }
    };

    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") {
          validateSession();
        }
      },
    );
    const intervalId = setInterval(validateSession, 60_000);

    return () => {
      active = false;
      appStateSubscription.remove();
      clearInterval(intervalId);
    };
  }, [token]);

  useEffect(() => {
    if (!token) {
      clearAgentData();
    }
  }, [token, clearAgentData]);

  /* ---------- FONTS ---------- */

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  /* ---------- SOUND ---------- */

  usePendingOrderSound();

  /* ---------- NETWORK ---------- */

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setIsConnected(Boolean(state.isConnected));
    });

    return unsub;
  }, []);

  /* ---------- APP BOOT ---------- */

  useEffect(() => {
    let active = true;

    async function prepare() {
      if (!fontsLoaded) return;

      try {
        await hydrateAuth?.();
        await initI18n();

        const firstLaunch = await SecureStore.getItemAsync("FIRST_LAUNCH");

        if (!firstLaunch) {
          await SecureStore.setItemAsync("FIRST_LAUNCH", "DONE");
        }
      } catch (error) {
        console.log("App startup error:", error);
      } finally {
        if (active) {
          setAppReady(true);
          SplashScreen.hideAsync().catch((error) => {
            console.log("Splash hide error:", error);
          });
        }
      }
    }

    prepare();

    return () => {
      active = false;
    };
  }, [fontsLoaded, hydrateAuth]);

  /* ---------- WAIT ---------- */

  if (!appReady) {
    return null;
  }

  const lastSegment = segments[segments.length - 1];
  const isRootRoute =
    segments.length === 0 || (segments.length === 1 && lastSegment === "index");
  const isAuthRoute = segments[0] === "(auth)";
  const isLanguageRoute =
    segments.includes("(common)") && lastSegment === "select-language-screen";

  if (!token && !isRootRoute && !isAuthRoute && !isLanguageRoute) {
    return <Redirect href="/(auth)/login" />;
  }

  /* ---------- CUSTOM SPLASH ---------- */

  if (showCustomSplash) {
    return <GradientSplashScreen onFinish={() => setShowCustomSplash(false)} />;
  }

  /* ---------- APP ---------- */

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {!isConnected && <OfflineScreen />}
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.lightBackground,
        }}
      >
        <TrackingManager />
        <Slot />
        <Toast config={toastConfig} />
        {updateInfo && (
          <AppUpdateModal
            visible={true}
            forceUpdate={updateInfo.forceUpdate}
            appUrl={updateInfo.appUrl}
            onClose={closeUpdate}
          />
        )}
      </View>
    </GestureHandlerRootView>
  );
}
