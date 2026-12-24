import React, { memo } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";

import { Colors, Radius, Typography, fontStyle } from "../../theme";
import { useRouter } from "expo-router";
import { fs } from "../../utils/scale";
import { useTranslation } from "react-i18next";

const ActiveOrderCard = ({ order }) => {
  const { t } = useTranslation();
  const router = useRouter();

  const handlePressOut = (order) => {
    router.push({
      pathname: "/(orders)/active-orders",
      params: { orderId: order.orderId, dispatchId: order.dispatchId },
    });
  };

  const customerName = order?.raw?.customer?.name || t("customer");

  const address = order?.customer?.address || t("address_not_available");

  const amount = order?.summary?.deliveryFee || 0;

  return (
    <View
      activeOpacity={0.9}
      // onPress={() => onPress(order)}
      style={styles.wrapper}
    >
      <LinearGradient colors={["#ffffff", "#f6fff8"]} style={styles.card}>
        {/* TOP */}
        <View style={styles.topRow}>
          <View>
            <Text style={styles.orderId}>Order #{order.dispatchId}</Text>

            {/* <View style={styles.liveRow}>
              <View style={styles.liveDot} />

              <Text style={styles.liveText}>{t("active_delivery")}</Text>
            </View> */}
          </View>

          <View style={styles.amountBox}>
            <MaterialIcons
              name="currency-rupee"
              size={14}
              color={Colors.darkGreen}
            />

            <Text style={styles.amountText}>{amount}</Text>
          </View>
        </View>

        {/* CUSTOMER */}
        <View style={styles.customerSection}>
          <View style={styles.iconCircle}>
            <Ionicons name="person" size={18} color={Colors.primary} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.customerName}>{customerName}</Text>

            <View style={styles.addressRow}>
              <Ionicons
                name="location-outline"
                size={12}
                color={Colors.gray800}
              />

              <Text numberOfLines={2} style={styles.address}>
                {address}
              </Text>
            </View>
          </View>
        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.deliveryBadge}>
            <Ionicons name="bicycle" size={14} color="#fff" />

            <Text style={styles.deliveryText}>{t("in_progress")}</Text>
          </View>

          <TouchableOpacity
            onPress={() => handlePressOut(order)}
            style={styles.arrowCircle}
          >
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
};

export default memo(ActiveOrderCard);

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },

  card: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#caffd9",
  },

  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  orderId: {
    fontSize: Typography.small,
    fontFamily: fontStyle.semiBold,
    color: Colors.textDark,
  },
  addressRow: {
    flexDirection: "row",
    marginTop: 4,
    paddingRight: 8,
    alignItems: "center",
  },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },

  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 10,
    backgroundColor: "#34d399",
    marginRight: 6,
  },

  liveText: {
    fontSize: fs(10),
    color: "#22c55e",
    fontFamily: fontStyle.medium,
  },

  amountBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#effdf3",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.round,
  },

  amountText: {
    fontSize: fs(12),
    fontFamily: fontStyle.semiBold,
    color: Colors.darkGreen,
  },

  customerSection: {
    flexDirection: "row",
    marginTop: 8,
    gap: 10,
  },

  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 50,
    backgroundColor: "#eef7ff",
    alignItems: "center",
    justifyContent: "center",
  },

  customerName: {
    fontSize: Typography.small,
    fontFamily: fontStyle.semiBold,
    color: "#111",
  },

  address: {
    fontSize: Typography.tiny,
    lineHeight: 16,
    color: Colors.gray500,
    textTransform: "capitalize",
  },

  footer: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  deliveryBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.round,
    gap: 6,
  },

  deliveryText: {
    color: "#fff",
    fontFamily: fontStyle.medium,
    fontSize: fs(10),
  },

  arrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 40,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
