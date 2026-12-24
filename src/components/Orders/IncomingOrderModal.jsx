import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import LottieView from "lottie-react-native";
import { useDeliveryStore } from "../../store/orderStore";
import { stopOrderAlert, stopOrderSound } from "../../service/orderSound";
import { Colors, fontStyle, Typography } from "../../theme";
import { useTranslation } from "react-i18next";

export default function IncomingOrderModal() {
  const { t } = useTranslation();
  const { isIncomingOrder, clearIncomingOrder } = useDeliveryStore();

  if (!isIncomingOrder) return null;

  const handleClose = async () => {
    await stopOrderAlert();
    clearIncomingOrder();
  };

  return (
    <View style={styles.overlay}>
      <TouchableOpacity
        activeOpacity={1}
        style={styles.container}
        onPress={handleClose}
      >
        <LottieView
          source={require("../../../assets/lotti-files/order-bell.json")}
          autoPlay
          loop
          style={styles.lottie}
        />

        <Text style={styles.title}>{t("incoming_order_title")}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.69)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },

  container: {
    backgroundColor: "#d4d4d4c4",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    width: "80%",
  },

  lottie: {
    width: 140,
    height: 140,
  },

  title: {
    fontSize: Typography.body,
    fontFamily: fontStyle.semiBold,
    color: Colors.darkGreen,
  },
});
