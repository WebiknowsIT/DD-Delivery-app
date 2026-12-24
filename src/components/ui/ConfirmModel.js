import { Colors, fontStyle, Typography } from "../../theme";
import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from "react-native";

const ConfirmModal = ({
  visible,
  title,
  description,
  image,
  confirmText = "Yes",
  cancelText,
  confirmColor = Colors.primary,
  onConfirm,
  onCancel,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Image */}
          {image && (
            <Image
              source={image}
              style={styles.image}
              resizeMode="contain"
              onError={(event) => {
                console.warn(
                  "Confirm modal image failed to load:",
                  event.nativeEvent.error,
                );
              }}
            />
          )}

          {/* Title */}
          <Text style={styles.title}>{title}</Text>

          {/* Optional description */}
          {description && <Text style={styles.description}>{description}</Text>}

          {/* Buttons */}
          <View style={styles.buttonRow}>
            {cancelText && (
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onCancel}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelText}>{cancelText}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: confirmColor }]}
              onPress={onConfirm}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default ConfirmModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.52)",
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    width: "88%",
    maxWidth: 420,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: "center",
    backgroundColor: Colors.textLight,
    borderRadius: 20,
    elevation: 8,
  },
  image: {
    width: 120,
    height: 120,
    marginBottom: 10,
  },
  title: {
    fontSize: Typography.small,
    fontFamily: fontStyle.semiBold,
    color: Colors.textDark,
    textAlign: "center",
  },
  description: {
    marginTop: 8,
    fontSize: Typography.tiny,
    color: Colors.gray600,
    textAlign: "center",
    fontFamily: fontStyle.regular,
  },
  buttonRow: {
    flexDirection: "row",
    width: "100%",
    marginTop: 20,
  },

  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
    backgroundColor: Colors.brandRed + "20",
  },

  confirmBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
    backgroundColor: Colors.lightBackground,
  },

  cancelText: {
    color: Colors.brandRed,
    fontFamily: fontStyle.medium,
    fontSize: Typography.body,
    textAlign: "center",
    flexShrink: 1,
  },

  confirmText: {
    color: Colors.textLight,
    fontFamily: fontStyle.medium,
    fontSize: Typography.body,
    textAlign: "center",
    flexShrink: 1,
  },
});
