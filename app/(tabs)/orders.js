import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  Image,
  ScrollView,
  TouchableOpacity,
  Alert,
  Dimensions,
  AppState,
  FlatList,
  Platform,
} from "react-native";
import * as Location from "expo-location";
import { LinearGradient } from "expo-linear-gradient";
import { useDeliverySocket } from "../../src/service/socket";
import {
  Colors,
  fontStyle,
  Radius,
  Spacing,
  Typography,
} from "../../src/theme";
import GradientScreen from "../../src/components/layout/ScreenLayout";
import { useAgentStore } from "../../src/store/agentStore";
import OrdersBottomSheet from "../../src/components/common/OrdersBottomSheet";
import { Animated } from "react-native";
import { useRouter } from "expo-router";
import * as Linking from "expo-linking";

import {
  setTrackingState,
  ensureLocationEnabled,
  checkAndRequestPermission,
  ensureTrackingAlive,
  isTrackingRunning,
} from "../../src/service/locationService";
import LocationBlocked from "../../src/components/common/LocationBlocker";
import LottieView from "lottie-react-native";
import InsuranceBanner from "../../src/components/ui/InsuranceBanner";
import { useDeliveryStore } from "../../src/store/orderStore";
import IncomingOrderModal from "../../src/components/Orders/IncomingOrderModal";
import OnlineToggle from "../../src/components/common/CustomOnlineOfflineButton";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import AppLoader from "../../src/components/common/AppLoader";
import { useHistoryStore } from "../../src/store/orderHistoryStore";
import CashLimitBanner from "../../src/components/common/CashLimitBanner";
import { agentApi } from "../../src/api/agentApi";
import Toast from "react-native-toast-message";
import LocationDisclosureModal from "../../src/components/location/LocationDisclosureModal";
import ActiveOrderCard from "../../src/components/Orders/ActiveOrderCard";
import ConfirmModal from "../../src/components/ui/ConfirmModel";
import { useLocationStore } from "../../src/store/locationStore";
import { resetLocationSync } from "../../src/service/locationSync";
import { fs } from "../../src/utils/scale";
import { useTranslation } from "react-i18next";
const { width } = Dimensions.get("window");

const isSmallDevice = width < 360;
const isTablet = width >= 768;
let lastSOS = 0;
const Orders = () => {
  const { t } = useTranslation();
  const { getProfile, profile, toggleOnlineStatus } = useAgentStore();
  const [locationEnabled, setLocationEnabled] = useState(true);
  const [hasLocationAccess, setHasLocationAccess] = useState(true);
  const [changingStatus, setChangingStatus] = useState(false);
  const activeOrders = useDeliveryStore((state) => state.activeOrders);
  const currentLocation = useLocationStore((s) => s.currentLocation);
  const fetchActiveOrders = useDeliveryStore(
    (state) => state.fetchActiveOrders,
  );
  const { wallet, totalTips, fetchWallet, orderHistory, fetchOrderHistory } =
    useHistoryStore();
  const [showBanner, setShowBanner] = useState(true);
  const [loading, setLoading] = useState(true);
  const [sendingSOS, setSendingSOS] = useState(false);
  const [permissionChecked, setPermissionChecked] = useState(false);
  const [localOnline, setLocalOnline] = useState(null);
  const [showDisclosure, setShowDisclosure] = useState(false);
  const [locationModal, setLocationModal] = useState(false);
  const { documents: { person_image: profileImage } = {} } = profile || {};
  const lastCheckRef = useRef(0);
  useEffect(() => {
    const syncOnlineState = async () => {
      if (profile?.is_online !== 1) {
        setLocalOnline(false);
        return;
      }

      try {
        const enabled = await ensureLocationEnabled();
        const fg = await Location.getForegroundPermissionsAsync();

        if (!enabled || !fg.granted) {
          await toggleOnlineStatus(false);
          setLocalOnline(false);
          return;
        }

        // Restore foreground + optional background tracking
        const result = await setTrackingState(true);

        if (!result?.success) {
          console.log("❌ Unable to restore rider tracking");

          await toggleOnlineStatus(false);
          setLocalOnline(false);
          return;
        }

        // Background permission missing does NOT make rider offline
        setLocalOnline(true);
      } catch (error) {
        console.log("❌ ONLINE STATE RESTORE ERROR:", error);

        setLocalOnline(false);
      }
    };

    syncOnlineState();
  }, [profile]);
  const isOnline = localOnline;

  const isInsuranceRequired =
    profile?.personal_info?.is_insurance_required === 1;
  const isInsuranceFilled = profile?.is_health_insurance_filled === 1;

  const router = useRouter();

  useEffect(() => {
    const init = async () => {
      try {
        await Promise.all([
          getProfile(),
          fetchActiveOrders(),
          fetchWallet(),
          fetchOrderHistory({}),
        ]);
      } catch (e) {
        console.log("Init error", e);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  const hasActiveOrders = activeOrders?.length > 0;

  const socketEnabled = isOnline && !!profile?.id;
  useDeliverySocket(socketEnabled);
  const handleSOS = async () => {
    const now = Date.now();

    // ⛔ prevent spam (10s cooldown)
    if (sendingSOS || now - lastSOS < 10000) {
      return;
    }

    lastSOS = now;
    setSendingSOS(true);

    try {
      // ⚡ immediate feedback
      Toast.show({
        type: "info",
        text1: t("orders_sos_sending"),
      });

      let coords = null;

      // ✅ 1. Try cached location (FAST)
      try {
        const lastLocation = await Location.getLastKnownPositionAsync();
        if (lastLocation?.coords) {
          coords = lastLocation.coords;
        }
      } catch (e) {
        console.log("LastKnownLocation failed:", e);
      }

      // ✅ 2. Fallback to fresh GPS (if needed)
      if (!coords) {
        try {
          const freshLocation = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
            timeout: 7000,
          });

          coords = freshLocation.coords;
        } catch (e) {
          console.log("Fresh GPS failed:", e);
        }
      }

      // ❌ if still no location → stop
      if (!coords) {
        throw new Error(t("orders_unable_fetch_location"));
      }

      const payload = {
        current_lat: coords.latitude,
        current_long: coords.longitude,
        timestamp: new Date().toISOString(), // 🧠 useful for backend
      };

      // ✅ 3. API call with retry (important)
      let response;
      try {
        response = await agentApi.addSosRequest(payload);
      } catch (err) {
        console.log("Retrying SOS...");

        // 🔁 retry once
        response = await agentApi.addSosRequest(payload);
      }

      console.log("SOS Response:", response);

      Toast.show({
        type: "success",
        text1: t("orders_sos_sent"),
        text2: response?.message || t("orders_help_request_sent"),
      });
    } catch (e) {
      console.log("SOS ERROR:", e);

      Toast.show({
        type: "error",
        text1: t("orders_sos_failed"),
        text2: e.message || t("try_again_later"),
      });
    } finally {
      setSendingSOS(false);
    }
  };

  useEffect(() => {
    const handleResume = async () => {
      try {
        const now = Date.now();

        if (now - lastCheckRef.current < 3000) {
          return;
        }

        lastCheckRef.current = now;

        /* =========================
         GPS SERVICES
      ========================= */

        const enabled = await ensureLocationEnabled();

        /* =========================
         FOREGROUND PERMISSION
      ========================= */

        const fg = await Location.getForegroundPermissionsAsync();

        setLocationEnabled(enabled);
        setHasLocationAccess(fg.granted);
        setPermissionChecked(true);

        if (isOnline && fg.granted && enabled) {
          const running = await isTrackingRunning();

          if (!running) {
            console.log("⚠️ Foreground tracking not running. Restarting...");

            const result = await setTrackingState(true);

            if (!result?.success) {
              console.log("❌ Unable to recover location tracking");

              await toggleOnlineStatus(false);

              setLocalOnline(false);
            }
          }
        }
      } catch (error) {
        console.log("❌ Resume location check error:", error);
      }
    };

    handleResume();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        handleResume();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isOnline]);

  useEffect(() => {
    if (!isOnline) {
      return;
    }

    const interval = setInterval(() => {
      ensureTrackingAlive(true);
    }, 30000);

    return () => {
      clearInterval(interval);
    };
  }, [isOnline]);

  const continueLocationFlow = async () => {
    try {
      setShowDisclosure(false);
      setLoading(true);

      const permission = await checkAndRequestPermission();

      console.log("📍 PERMISSION RESULT:", JSON.stringify(permission, null, 2));

      if (!permission.foreground) {
        setHasLocationAccess(false);

        Alert.alert(
          t("orders_location_required"),
          t("orders_location_permission_message"),
          [
            {
              text: t("cancel"),
              style: "cancel",
            },
            ...(permission?.foregroundPermission?.canAskAgain === false
              ? [
                  {
                    text: t("orders_open_settings"),
                    onPress: () => Linking.openSettings(),
                  },
                ]
              : []),
          ],
        );

        return;
      }

      setHasLocationAccess(true);

      /* =========================================
       GPS SERVICES
    ========================================= */

      const enabled = await ensureLocationEnabled();

      console.log("📍 GPS ENABLED:", enabled);

      setLocationEnabled(enabled);

      if (!enabled) {
        Alert.alert(
          t("orders_turn_on_location"),
          t("orders_location_services_message"),
        );

        return;
      }

      /* =========================================
       START TRACKING
       
       IMPORTANT:
       Background permission is NOT required.
    ========================================= */

      const tracking = await setTrackingState(true);

      console.log("📍 TRACKING RESULT:", tracking);

      if (!tracking?.success) {
        throw new Error(t("orders_unable_start_tracking"));
      }

      /* =========================================
       GO ONLINE
    ========================================= */

      await toggleOnlineStatus(true);

      setLocalOnline(true);

      setPermissionChecked(true);

      /* =========================================
       BACKGROUND PERMISSION MISSING
       
       Don't block Online.
    ========================================= */

      if (tracking.backgroundMissing) {
        setTimeout(async () => {
          try {
            const bg = await Location.getBackgroundPermissionsAsync();

            if (!bg.granted) {
              setLocationModal(true);
            }
          } catch (error) {
            console.log("Background permission check error:", error);
          }
        }, 4000);
      }
    } catch (error) {
      console.log("❌ GO ONLINE ERROR:", error);

      setLocalOnline(false);

      Alert.alert(t("something_wrong"), t("orders_unable_start_tracking"));
    } finally {
      setLoading(false);
      setPermissionChecked(true);
    }
  };

  if (loading) {
    return <AppLoader label={t("loading")} />;
  }

  if (isOnline === null) {
    return <AppLoader label={t("preparing")} />;
  }
  if (!permissionChecked && isOnline) {
    return <AppLoader label={t("orders_checking_location")} />;
  }

  return (
    <>
      {loading && (
        <View style={styles.loaderOverlay}>
          <View style={styles.loaderBox}>
            <LottieView
              source={require("../../assets/lotti-files/delivery-bike.json")}
              autoPlay
              loop
              style={{ width: 80, height: 80 }}
            />
          </View>
        </View>
      )}
      <GradientScreen>
        <View style={styles.container}>
          {/* HEADER */}
          <LinearGradient
            colors={isOnline ? ["#7ad951", "#43a519"] : ["#9E9E9E", "#BDBDBD"]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.header}
          >
            <View style={styles.userRow}>
              <View style={styles.userInfo}>
                <Image
                  source={{
                    uri: `${process.env.EXPO_PUBLIC_API_URL}/${profileImage?.replace(/\\/g, "/")}`,
                  }}
                  style={styles.avatar}
                />
                <View>
                  <Text style={styles.name}>
                    {profile?.personal_info?.full_name || t("user")}
                  </Text>
                  <Text
                    style={{
                      fontSize: fs(12),
                      color: "#eee",
                      fontFamily: fontStyle.regular,
                    }}
                  >
                    {t("orders_partner_id", { id: profile?.id || "0000" })}
                  </Text>
                  <Text style={styles.sub}>
                    {t("orders_total_delivered", {
                      count: orderHistory?.length || 0,
                    })}
                  </Text>
                </View>
              </View>
              <View
                style={{
                  alignItems: "flex-end",
                  gap: 12,
                }}
              >
                <TouchableOpacity style={styles.sos} onPress={handleSOS}>
                  <Text style={styles.sosText}>SOS</Text>
                </TouchableOpacity>
                <View style={styles.switchWrapper}>
                  <OnlineToggle
                    isOnline={isOnline}
                    onToggle={async () => {
                      const next = !localOnline;
                      if (next === false && activeOrders?.length > 0) {
                        Toast.show({
                          type: "info",
                          text1: t("orders_cannot_go_offline"),
                          text2: t("orders_complete_before_offline"),
                        });
                        return;
                      }
                      // ONLINE
                      if (next) {
                        setShowDisclosure(true);
                        return;
                      }
                      if (changingStatus) {
                        return;
                      }
                      setChangingStatus(true);
                      // OFFLINE

                      try {
                        await toggleOnlineStatus(false);

                        await setTrackingState(false);

                        resetLocationSync();

                        setLocalOnline(false);
                      } catch (e) {
                        console.log("OFFLINE ERROR:", e);
                      } finally {
                        setChangingStatus(false);
                      }
                    }}
                  />
                </View>
              </View>
            </View>
          </LinearGradient>
          {isInsuranceRequired && !isInsuranceFilled && showBanner && (
            <InsuranceBanner onClose={() => setShowBanner(false)} />
          )}
          <View style={{ paddingHorizontal: 10, marginTop: 8 }}>
            <CashLimitBanner
              current={wallet?.cash_order || 0}
              max={wallet?.cash_limit || 2000}
              onPress={() => router.push("/(profile)/my-wallet")}
            />
          </View>
          {/* BODY */}

          <View
            style={[styles.content, !isOnline && styles.disabled]}
            pointerEvents={!isOnline ? "none" : "auto"}
          >
            {/* CARDS */}
            <View style={styles.cardContainer}>
              {/* BIG CARD */}
              <LinearGradient
                colors={["#fff", "#E3F2FD"]}
                style={styles.bigCard}
              >
                <View style={styles.bigCardContent}>
                  <Text style={styles.cardLabelWhite}>
                    {t("orders_today_deliveries")}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "flex-end",
                      gap: 12,
                    }}
                  >
                    <Text style={styles.bigValueWhite}>0</Text>

                    <View style={styles.imageWrapper}>
                      <Image
                        source={require("../../assets/png/rider.png")}
                        style={styles.bigImage}
                      />
                    </View>
                  </View>
                </View>
              </LinearGradient>

              {/* SMALL CARDS */}
              <View style={styles.sideCards}>
                <LinearGradient
                  colors={["#fff", "#F1F8E9"]}
                  style={styles.smallCard}
                >
                  <View style={styles.smallRow}>
                    <Image
                      source={require("../../assets/png/tips.png")}
                      style={styles.smallImg}
                    />
                    <View>
                      <Text style={styles.cardLabel}>
                        {t("orders_total_tips")}
                      </Text>
                      <Text style={styles.value}>₹ {totalTips || "0.00"}</Text>
                    </View>
                  </View>
                </LinearGradient>

                <LinearGradient
                  colors={["#fff", "#E3F2FD"]}
                  style={styles.smallCard}
                >
                  <View style={styles.smallRow}>
                    <Image
                      source={require("../../assets/png/wallet.png")}
                      style={styles.smallImg}
                    />
                    <View>
                      <Text style={styles.cardLabel}>{t("profile_wallet")}</Text>
                      <Text style={styles.value}>
                        ₹ {wallet?.balance || "0.00"}
                      </Text>
                    </View>
                  </View>
                </LinearGradient>
              </View>
            </View>
            <View style={styles.ordersContainer}>
              {/* STATE HANDLING */}
              {!isOnline ? (
                // 🔴 OFFLINE STATE
                <View style={styles.illustrationBox}>
                  <Image
                    source={require("../../assets/png/offline.png")}
                    style={styles.illustration}
                  />

                  <Text style={styles.emptyTitle}>
                    {t("orders_waiting_for_orders")}
                  </Text>

                  <Text style={styles.emptySubtitle}>
                    {t("orders_stay_online_hint")}
                  </Text>
                </View>
              ) : hasActiveOrders ? (
                // 🟢 ACTIVE ORDERS
                <FlatList
                  style={{ flex: 1 }}
                  data={activeOrders}
                  keyExtractor={(item, index) => `${item.orderId}-${index}`}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{
                    paddingBottom: 140,
                  }}
                  initialNumToRender={5}
                  maxToRenderPerBatch={5}
                  windowSize={5}
                  removeClippedSubviews
                  renderItem={({ item }) => <ActiveOrderCard order={item} />}
                  ListHeaderComponent={
                    <View style={styles.listHeader}>
                      <Text style={styles.activeTitle}>
                        {t("orders_active_orders")}
                      </Text>
                    </View>
                  }
                />
              ) : (
                // 🟡 ONLINE BUT NO ORDERS
                <View style={styles.illustrationBox}>
                  {showBanner || !isInsuranceFilled ? (
                    <>
                      <Text style={styles.bottomText}>
                        {t("orders_no_orders_hint")}
                      </Text>
                    </>
                  ) : (
                    <>
                      <LottieView
                        source={require("../../assets/lotti-files/online-boy.json")}
                        autoPlay
                        loop
                        style={styles.illustrationLotti}
                      />
                      <Text style={styles.bottomText}>
                        {t("orders_no_orders_hint")}
                      </Text>
                    </>
                  )}
                </View>
              )}
            </View>
          </View>
        </View>
      </GradientScreen>
      <LocationDisclosureModal
        visible={showDisclosure}
        onContinue={continueLocationFlow}
        onClose={() => setShowDisclosure(false)}
      />
      <ConfirmModal
        visible={locationModal}
        title={t("orders_keep_location_active")}
        description={t("orders_background_location_message")}
        image={require("../../assets/png/lost-location.png")}
        confirmText={t("orders_enable_location")}
        cancelText={t("orders_maybe_later")}
        confirmColor="#4CAF50"
        onConfirm={async () => {
          try {
            setLocationModal(false);

            if (Platform.OS === "android") {
              await Location.requestBackgroundPermissionsAsync();
              return;
            }

            // iOS
            const bg = await Location.requestBackgroundPermissionsAsync();

            console.log("iOS background permission:", {
              granted: bg.granted,
              status: bg.status,
              canAskAgain: bg.canAskAgain,
            });

            if (!bg.granted && !bg.canAskAgain) {
              await Linking.openSettings();
            }
          } catch (error) {
            console.log("❌ BACKGROUND PERMISSION ERROR:", error);

            await Linking.openSettings();
          }
        }}
        onCancel={() => {
          setLocationModal(false);
        }}
      />
      <IncomingOrderModal />
      {isOnline && <OrdersBottomSheet />}
    </>
  );
};

export default Orders;

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  header: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },

  userRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  userInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  avatar: {
    width: isTablet ? 60 : 48,
    height: isTablet ? 60 : 48,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: "#438d2c",
  },

  name: {
    fontSize: isTablet ? fs(20) : Typography.body,
    color: "#fff",
    fontFamily: fontStyle.semiBold,
    includeFontPadding: false,
  },

  sub: {
    fontSize: Typography.small,
    color: "#eee",
    fontFamily: fontStyle.regular,
    includeFontPadding: false,
  },

  sos: {
    backgroundColor: "#ff3b30",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    width: 60,
    alignItems: "center",
  },
  lottie: {
    width: 220,
    height: 220,
    alignSelf: "center",
    zIndex: 20,
  },
  sosText: {
    color: "#fff",
    fontSize: fs(12),
    fontFamily: fontStyle.semiBold,
    includeFontPadding: false,
  },

  switchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    justifyContent: "flex-end",
  },

  statusText: {
    marginLeft: 8,
    color: "#fff",
    fontFamily: fontStyle.semiBold,
    includeFontPadding: false,
  },

  scroll: {
    paddingBottom: 120,
  },

  content: {
    flex: 1,
    paddingHorizontal: 16,
    marginTop: 4,
  },

  disabled: {
    opacity: 0.5,
  },

  /* CARDS */
  cardContainer: {
    flexDirection: isSmallDevice ? "column" : "row",
    gap: 12,
    marginTop: 10,
  },

  bigCard: {
    flex: 1,
    borderRadius: 10,
    padding: 16,
    minHeight: 140,
  },

  bigCardContent: {},
  imageWrapper: {
    width: 84, // 👈 fixed container size
    height: 84,
    alignItems: "center",
    justifyContent: "center",
  },

  bigImage: {
    width: "100%", // fills wrapper
    height: "100%",
    resizeMode: "contain",
  },

  sideCards: {
    flex: 1,
    justifyContent: "space-between",
    gap: 10,
  },

  smallCard: {
    borderRadius: 10,
    padding: 12,
    flex: 1,
  },

  smallRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  smallImg: {
    width: 32,
    height: 32,
  },

  cardLabelWhite: {
    fontSize: Typography.body,
    fontFamily: fontStyle.medium,
    color: Colors.darkGreen,
  },

  bigValueWhite: {
    fontSize: isTablet ? fs(40) : fs(36),
    fontFamily: fontStyle.semiBold,
    color: Colors.darkGreen,
    textAlign: "center",
    marginTop: 10,
  },

  cardLabel: {
    fontSize: fs(12),
    color: "#666",
  },

  value: {
    fontSize: fs(18),
    fontWeight: "bold",
  },
  ordersContainer: {
    flex: 1,
    marginTop: 14,
  },
  illustrationBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 80,
  },

  emptyTitle: {
    marginTop: -10,
    fontSize: fs(22),
    color: Colors.textDark,
    fontFamily: fontStyle.bold,
    textAlign: "center",
  },

  emptySubtitle: {
    marginTop: 10,
    fontSize: fs(14),
    lineHeight: 24,
    color: Colors.gray600,
    textAlign: "center",
    paddingHorizontal: 20,
    fontFamily: fontStyle.medium,
  },
  illustration: {
    width: "60%",
    height: undefined,
    aspectRatio: 1,
    resizeMode: "contain",
  },
  illustrationLotti: {
    width: 300,
    resizeMode: "contain",
    aspectRatio: 1,
  },

  bottomText: {
    fontSize: Typography.body,
    color: Colors.textDark,
    fontFamily: fontStyle.semiBold,
    textAlign: "center",
  },
  listHeader: {},

  status: {
    color: "#2E7D32",
    fontWeight: "600",
  },

  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(75, 144, 0, 0.12)", // 👈 ADD THIS (transparent dark overlay)
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },

  loaderBox: {
    padding: 20,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  activeTitle: {
    fontSize: Typography.body,
    fontFamily: fontStyle.semiBold,
    marginBottom: 16,
    color: Colors.darkGreen,
  },
});
