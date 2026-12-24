import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Typography, fontStyle } from "../../theme";
import { PrimaryButton } from "../common/primaryButton";
import { fs } from "../../utils/scale";
import { useTranslation } from "react-i18next";

export const FeedbackModal = ({
  visible,
  onClose,
  onSubmit,
  defaultContact = "",
}) => {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");

  const handleSubmit = () => {
    if (!rating) return;

    const payload = {
      feedbacker_type: "delivery",
      email_or_phone: defaultContact,
      rating,
      message,
    };

    onSubmit?.(payload);

    // reset
    setRating(0);
    setMessage("");
    onClose();
  };

  return (
    <Modal transparent visible={visible} animationType="fade">
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.container}>
          {/* Close */}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={20} />
          </TouchableOpacity>

          {/* Emoji */}
          <Text style={styles.emoji}>😊</Text>

          {/* Title */}
          <Text style={styles.title}>{t("delivery_feedback_title")}</Text>

          {/* Stars */}
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((item) => (
              <TouchableOpacity key={item} onPress={() => setRating(item)}>
                <Ionicons
                  name={item <= rating ? "star" : "star-outline"}
                  size={30}
                  color={item <= rating ? "#4CAF50" : "#ccc"}
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Input */}
          <TextInput
            placeholder={t("delivery_feedback_placeholder")}
            value={message}
            onChangeText={setMessage}
            style={styles.input}
            multiline
          />

          {/* Button */}
          <PrimaryButton
            title={t("submit")}
            fullWidth
            onPress={handleSubmit}
            disabled={!rating}
          />
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },

  container: {
    width: "85%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
  },

  closeBtn: {
    position: "absolute",
    right: 12,
    top: 12,
  },

  emoji: {
    fontSize: fs(40),
    marginBottom: 10,
  },

  title: {
    fontSize: Typography.body,
    fontFamily: fontStyle.semiBold,
    marginBottom: 16,
    textAlign: "center",
  },

  starRow: {
    flexDirection: "row",
    marginBottom: 16,
    gap: 6,
  },

  input: {
    width: "100%",
    height: 80,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    padding: 10,
    marginBottom: 16,
    textAlignVertical: "top",
  },
});
