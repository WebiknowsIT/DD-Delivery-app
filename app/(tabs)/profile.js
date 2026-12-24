import CommonHeader from "../../src/components/common/stackHeader";
import GradientScreen from "../../src/components/layout/ScreenLayout";
import ConfirmModal from "../../src/components/ui/ConfirmModel";

import {
  Colors,
  fontStyle,
  Radius,
  Spacing,
  Typography,
} from "../../src/theme";
import {
  Ionicons,
  MaterialIcons,
  Feather,
  FontAwesome6,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";

import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  useWindowDimensions,
  Image,
} from "react-native";

import Constants from "expo-constants";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { moderateScale, scale } from "react-native-size-matters";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../src/store/authStore";
import { useAgentStore } from "../../src/store/agentStore";
import { useNotificationStore } from "../../src/store/notificationStore";
import { setTrackingState } from "../../src/service/locationService";
import { fs } from "../../src/utils/scale";

const appVersion = Constants.expoConfig?.version ?? "1.0.0";
const ProfileScreen = () => {
  const [showLogout, setShowLogout] = useState(false);
  const logout = useAuthStore((state) => state.logout);
  const { deleteFcmToken } = useNotificationStore();
  const { toggleOnlineStatus } = useAgentStore();
  const { getProfile, profile, loading } = useAgentStore();

  const { documents: { person_image: profileImage } = {} } = profile || {};
  useEffect(() => {
    getProfile();
  }, []);
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const personal = profile?.personal_info;
  const address = profile?.address;

  const fullAddress = address
    ? `${address?.room || ""}, ${address?.building_complex_name || ""}, ${address?.landmark || ""}, ${address?.pin_code || ""}`
    : null;
  const NUM_COLUMNS = width >= 600 ? 4 : width >= 380 ? 3 : 2;
  const SPACING = scale(12);
  const PADDING = scale(16);
  const menuItems = [
    // {
    //   label: t("notification"),
    //   icon: <Ionicons name="notifications-outline" size={moderateScale(22)} />,
    //   onPress: () => router.push("/(profile)/notifications"),
    // },
    {
      label: t("profile_transactions"),
      icon: (
        <FontAwesome6 name="money-bill-transfer" size={moderateScale(22)} />
      ),
      onPress: () => router.push("/(profile)/transactions-screen"),
    },
    {
      label: t("profile_incentives"),
      icon: <Ionicons name="gift-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/incentive-screen"),
    },
    {
      label: t("settings"),
      icon: <Ionicons name="settings-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/app-settings"),
    },
    {
      label: t("profile_my_delivery"),
      icon: <Ionicons name="bicycle-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/past-deliverys"),
    },
    {
      label: t("profile_wallet"),
      icon: <Ionicons name="wallet-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/my-wallet"),
    },
    {
      label: t("terms"),
      icon: <Ionicons name="document-text-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/term-conditions"),
    },
    {
      label: t("help_support_profile"),
      icon: <Ionicons name="help-circle-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/help-support"),
    },
    {
      label: t("profile_health_insurance"),
      icon: <Ionicons name="medkit-outline" size={moderateScale(22)} />,
      onPress: () => router.push("/(profile)/health-insurance"),
    },
    {
      label: t("profile_payouts"),
      icon: (
        <MaterialCommunityIcons
          name="invoice-list-outline"
          size={moderateScale(22)}
        />
      ),

      onPress: () => router.push("/(profile)/payments"),
    },
  ];
  const itemSize =
    (width - PADDING * 2 - SPACING * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

  const handleLogout = async () => {
    setShowLogout(false);

    try {
      // 1. Mark offline in backend first
      try {
        await toggleOnlineStatus(false);
      } catch (e) {
        console.log("Offline API failed", e);
      }

      // 2. Stop all tracking
      try {
        await setTrackingState(false);
      } catch (e) {
        console.log("Tracking stop failed", e);
      }

      // 3. Remove FCM token
      try {
        await deleteFcmToken();
      } catch (e) {
        console.log("Token delete failed", e);
      }

      // 4. Clear auth/session
      await logout();

      // 5. Go login
      router.replace("/(auth)/login");
    } catch (e) {
      console.log("Logout failed", e);
    }
  };

  if (loading && !profile) {
    return (
      <GradientScreen>
        <Text style={{ textAlign: "center", marginTop: 50 }}>
          {t("loading_profile")}
        </Text>
      </GradientScreen>
    );
  }
  return (
    <GradientScreen>
      <CommonHeader title={t("profile")} />

      {/* Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileHeader}>
          <View style={styles.profileLeft}>
            {profile?.documents?.person_image ? (
              <Image
                source={{
                  uri: `${process.env.EXPO_PUBLIC_API_URL}/${profileImage?.replace(/\\/g, "/")}`,
                }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarText}>
                  {personal?.full_name?.charAt(0)?.toUpperCase() || "U"}
                </Text>
              </View>
            )}

            <View style={styles.userInfo}>
              <Text style={styles.helloText}>{t("hello")}</Text>

              <Text style={styles.greeting} numberOfLines={1}>
                {personal?.full_name || "User"}
              </Text>
            </View>
          </View>
        </View>

        {/* Address */}
        <View style={styles.locationRow}>
          <MaterialIcons name="pin-drop" size={20} color={Colors.primary} />
          <Text style={styles.description} numberOfLines={3}>
            {fullAddress || "Address not available"}
          </Text>
        </View>

        {/* Edit Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.editButton}
          onPress={() => router.push("/(profile)/agent-details")}
        >
          <Feather name="edit-3" size={16} color={Colors.darkGreen} />
        </TouchableOpacity>
      </View>
      {/* Menu Grid */}

      <View style={[styles.grid, { paddingHorizontal: PADDING }]}>
        {menuItems.map((item) => (
          <MenuItem
            key={item.label}
            icon={item.icon}
            label={item.label}
            size={itemSize}
            onPress={item.onPress}
          />
        ))}
      </View>

      {/* Logout */}

      {/* Version */}
      <View style={[styles.versionContainer, { bottom: insets.bottom + 40 }]}>
        <TouchableOpacity
          onPress={() => setShowLogout(true)}
          style={styles.logout}
          activeOpacity={0.85}
        >
          <Ionicons name="log-out-outline" size={22} color="#fff" />
          <Text style={styles.logoutText}>{t("logout")}</Text>
        </TouchableOpacity>
        <Text style={styles.versionText}>
          {t("version", { version: appVersion })}
        </Text>
      </View>
      <ConfirmModal
        visible={showLogout}
        image={require("../../assets/png/person.png")}
        title={t("confirm_logout")}
        confirmText={t("logout")}
        cancelText={t("cancel")}
        confirmColor="#ff4545"
        onConfirm={handleLogout}
        onCancel={() => setShowLogout(false)}
      />
    </GradientScreen>
  );
};

export default ProfileScreen;

/* ---------------- MENU ITEM ---------------- */

const MenuItem = ({ icon, label, size, onPress }) => (
  <TouchableOpacity
    style={[
      styles.menuItem,
      { width: size, minHeight: size, paddingVertical: 12 },
    ]}
    onPress={onPress}
    activeOpacity={0.85}
  >
    <View style={styles.iconWrapper}>{icon}</View>
    <Text style={styles.menuText}>{label}</Text>
  </TouchableOpacity>
);

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  profileCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    padding: 16,
    elevation: 3,
    position: "relative", // 👈 important for absolute children
  },

  profileHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },

  greeting: {
    fontSize: moderateScale(16),
    fontFamily: fontStyle.semiBold,
    color: Colors.textDark,
  },

  locationRow: {
    flexDirection: "row",
    marginTop: 12,
    alignItems: "flex-start",
    backgroundColor: Colors.lightBackground,
    borderWidth: 1.5,
    borderColor: Colors.green400,
    padding: 10,
    borderRadius: 10,
    gap: 6,
  },

  description: {
    fontSize: Typography.small,
    color: Colors.gray600,
    flex: 1,
    fontFamily: fontStyle.regular,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: scale(14),
  },

  menuItem: {
    backgroundColor: Colors.green50,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: scale(12),
    padding: Spacing.xs,
    elevation: 2,
  },

  iconWrapper: {
    marginBottom: scale(6),
  },

  menuText: {
    fontSize: moderateScale(10),
    textAlign: "center",
    fontFamily: fontStyle.regular,
  },

  logout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.brandRed,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignSelf: "center",
    marginTop: 12,
  },

  logoutText: {
    fontSize: Typography.small,
    fontFamily: fontStyle.medium,
    color: "#fff",
  },

  versionContainer: {
    position: "absolute",
    alignSelf: "center",
  },

  versionText: {
    fontSize: Typography.tiny,
    color: Colors.green800,
    fontFamily: fontStyle.regular,
    textAlign: "center",
    marginTop: 40,
  },

  editButton: {
    position: "absolute",
    bottom: 8,
    right: 10,
    borderColor: Colors.green400,
    borderWidth: 1.5,
    backgroundColor: Colors.green200,
    padding: 8,
    borderRadius: 20,
    elevation: 3,
  },
  profileLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 45,
    height: 45,
    borderRadius: Radius.round,
    marginRight: 12,
    backgroundColor: "#E5E7EB",
    borderWidth: 1.2,
    borderColor: Colors.primary,
  },

  avatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  avatarText: {
    color: "#fff",
    fontSize: fs(22),
    fontFamily: fontStyle.bold,
  },

  userInfo: {
    flex: 1,
  },

  helloText: {
    fontSize: Typography.small,
    color: Colors.gray600,
    fontFamily: fontStyle.regular,
  },
});
