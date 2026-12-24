import { FloatingInput } from "../../src/components/common/FloatingInput";
import { OtpInput } from "../../src/components/common/OtpInput";
import { PrimaryButton } from "../../src/components/common/primaryButton";
import GradientScreen from "../../src/components/layout/ScreenLayout";
import { useField } from "../../src/hooks/useFields";
import { useAuthStore } from "../../src/store/authStore";
import { Colors, fontStyle, Typography } from "../../src/theme";
import { maskPhone } from "../../src/utils/maskPhoneNumber";
import { Validators } from "../../src/utils/validator";
import { router } from "expo-router";
import React, { useEffect, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  AppState,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import Toast from "react-native-toast-message";
import FirebaseMessagingService from "../../src/service/pushNotificationService";
import { getDeviceId } from "../../src/utils/deviceStorage";
import ConfirmModal from "../../src/components/ui/ConfirmModel";
import { Keyboard } from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { fs } from "../../src/utils/scale";
const OTP_TIMER = 60;

const TERMS_URL = "https://deardabba.com/rider-terms-and-conditions";
const PRIVACY_URL = "https://deardabba.com/rider-privacy-policy";
const OtpBasedLoginForm = ({ step, setStep }) => {
  const { t } = useTranslation();
  const agreementText = t("agree_terms");
  const termsText = t("terms_conditions");
  const privacyText = t("privacy_policy");
  const phone = useField();
  const [otp, setOtp] = useState(Array(6).fill(""));
  const [timer, setTimer] = useState(OTP_TIMER);
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [canResend, setCanResend] = useState(false);

  const intervalRef = useRef(null);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);
  const { sendOtp, authLoading, verifyOtp } = useAuthStore();

  const isPhoneValid = phone.value.length === 10;
  const isOtpComplete = otp.every((d) => d !== "");

  const openExternalLink = async (url) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t("link_unavailable"), t("try_again_later"));
      }
    } catch (error) {
      console.error("Failed to open URL:", error);
      Alert.alert(t("link_unavailable"), t("try_again_later"));
    }
  };

  let RNOtpVerify = null;

  if (Platform.OS === "android") {
    try {
      RNOtpVerify = require("react-native-otp-verify").default;
    } catch (error) {
      console.log("react-native-otp-verify is not available:", error);
    }
  }

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const updateTimer = () => {
    if (!otpExpiry) return;

    const left = Math.max(0, Math.ceil((otpExpiry - Date.now()) / 1000));

    setTimer(left);

    if (left <= 0) {
      stopTimer();
      setCanResend(true);
    }
  };

  const startOtpTimer = () => {
    stopTimer();

    const expiry = Date.now() + OTP_TIMER * 1000;

    setOtpExpiry(expiry);
    setCanResend(false);

    const left = OTP_TIMER;
    setTimer(left);

    intervalRef.current = setInterval(updateTimer, 1000);
  };

  /* ---------------- SEND OTP ---------------- */
  const handleSendOTP = async () => {
    const isValid = phone.validate(Validators.mobile);
    if (!isValid) return;

    try {
      await startListening();
      await sendOtp(phone.value);

      Toast.show({
        type: "success",
        text1: t("otp_sent"),
        text2: t("otp_sent_to", { phone: maskPhone(phone.value) }),
      });
      setStep("OTP");
      startOtpTimer();
    } catch (e) {
      Toast.show({
        type: "error",
        text1: t("failed_send_otp"),
        text2: t("try_again_later"),
      });
    }
  };

  /* ---------------- VERIFY OTP ---------------- */

  const startListening = async () => {
    // OTP auto-read is Android-only.
    if (Platform.OS !== "android" || !RNOtpVerify) {
      return;
    }

    try {
      RNOtpVerify.removeListener();

      await RNOtpVerify.getOtp();

      RNOtpVerify.addListener((message) => {
        const text =
          typeof message === "string" ? message : message?.message || "";

        const match = text.match(/\d{6}/);

        if (!match) return;

        const code = match[0];

        setOtp(code.split(""));

        RNOtpVerify.removeListener();
      });
    } catch (error) {
      console.log("OTP auto-read error:", error);
    }
  };

  const handleVerifyOtp = async (codeParam) => {
    const finalOtp = codeParam ?? otp.join("");
    if (finalOtp.length !== 6) return;

    let payload;

    try {
      const deviceId = await getDeviceId();
      const granted = await FirebaseMessagingService.requestUserPermission();
      let fcmToken = "";

      if (granted) {
        fcmToken = await FirebaseMessagingService.getFCMToken();
      }
      console.log("FCM Token:", fcmToken);
      payload = {
        mobile_number: phone.value,
        otp: finalOtp,
        fcm_token: fcmToken || "null",
        isRegistered: true,
        device_id: deviceId,
        force_login: false,
      };

      const res = await verifyOtp(payload);

      if (res?.success && res?.token) {
        Toast.show({ type: "success", text1: t("login_success") });
        router.replace("/");
        return;
      }

      if (res?.conflict) {
        setPendingPayload(payload);
        setShowConflictModal(true);
        return;
      }

      Toast.show({ type: "error", text1: t("invalid_otp") });
    } catch (e) {
      if (
        payload &&
        (e?.response?.status === 409 || e?.response?.data?.conflict)
      ) {
        setPendingPayload(payload);
        setShowConflictModal(true);
        return;
      }

      Toast.show({ type: "error", text1: t("something_wrong") });
    }
  };

  const handleForceLogin = async () => {
    try {
      if (!pendingPayload) return;

      const res = await verifyOtp({
        ...pendingPayload,
        force_login: true,
      });

      if (res?.success && res?.token) {
        setShowConflictModal(false);

        Toast.show({
          type: "success",
          text1: t("force_login_success"),
        });

        router.replace("/");
        return;
      }

      Toast.show({ type: "error", text1: t("force_login_failed") });
    } catch (e) {
      Toast.show({
        type: "error",
        text1: t("force_login_failed"),
      });
    }
  };
  /* ---------------- TIMER (FIXED) ---------------- */
  useEffect(() => {
    if (!otpExpiry) return;

    updateTimer();

    stopTimer();

    intervalRef.current = setInterval(updateTimer, 1000);

    return stopTimer;
  }, [otpExpiry]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        updateTimer();
      }
    });

    return () => subscription.remove();
  }, [otpExpiry]);

  /* ---------------- RESEND ---------------- */
  const handleResendOtp = async () => {
    if (!canResend) return;

    try {
      await startListening();
      await sendOtp(phone.value);
      setOtp(Array(6).fill(""));
      startOtpTimer();
      Toast.show({
        type: "info",
        text1: t("otp_resent"),
      });
    } catch {
      Toast.show({
        type: "error",
        text1: t("resend_failed"),
      });
    }
  };

  useEffect(() => {
    return () => {
      stopTimer();

      if (Platform.OS === "android" && RNOtpVerify) {
        RNOtpVerify.removeListener();
      }
    };
  }, []);
  return (
    <View style={styles.loginWrapper}>
      <Text style={styles.title}>{t("get_started")}</Text>

      {step === "PHONE" && (
        <>
          <Text style={styles.subtitle}>{t("enter_mobile_continue")}</Text>

          <FloatingInput
            label={t("phone_number")}
            keyboardType="phone-pad"
            value={phone.value}
            maxLength={10}
            error={phone.error || undefined}
            onChange={(text) => {
              phone.setValue(text);
              if (phone.error) phone.setError(null);
            }}
            onSubmitEditing={handleSendOTP}
            required
          />

          <PrimaryButton
            title={t("continue")}
            fullWidth
            loading={authLoading}
            disabled={!isPhoneValid}
            onPress={handleSendOTP}
          />
        </>
      )}

      {step === "OTP" && (
        <>
          <Text style={styles.subtitle}>
            {t("enter_otp_sent", { phone: maskPhone(phone.value) })}
          </Text>

          <View style={{ width: "100%" }}>
            <OtpInput
              length={6}
              value={otp}
              onChange={setOtp}
              onComplete={handleVerifyOtp}
            />
          </View>

          <Text style={styles.resendText}>
            {canResend ? (
              <Text onPress={handleResendOtp} style={styles.resendBtn}>
                {t("resend_otp")}
              </Text>
            ) : (
              t("resend_otp_in", { seconds: timer })
            )}
          </Text>

          <View style={styles.buttonGroup}>
            <PrimaryButton
              title={t("verify")}
              fullWidth
              loading={authLoading}
              disabled={!isOtpComplete || authLoading}
              onPress={handleVerifyOtp}
            />

            <PrimaryButton
              title={t("change_number")}
              fullWidth
              onPress={() => setStep("PHONE")}
            />
          </View>
          <View style={styles.termsContainer}>
            <Text style={styles.termsText}>{agreementText} </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => openExternalLink(TERMS_URL)}
            >
              <Text style={styles.termLink}>{termsText}</Text>
            </TouchableOpacity>

            <Text style={styles.termsText}> {t("and")} </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => openExternalLink(PRIVACY_URL)}
            >
              <Text style={styles.termLink}>{privacyText}</Text>
            </TouchableOpacity>

            <Text style={styles.termsText}>.</Text>
          </View>
        </>
      )}

      <ConfirmModal
        visible={showConflictModal}
        image={require("../../assets/png/login-alert.png")}
        title={t("already_logged_in")}
        description={t("already_logged_in_message")}
        confirmText={t("yes_continue")}
        cancelText={t("cancel")}
        onConfirm={handleForceLogin}
        onCancel={() => setShowConflictModal(false)}
      />
    </View>
  );
};
const Index = () => {
  const { t } = useTranslation();
  const [step, setStep] = useState("PHONE");
  const logoScale = useSharedValue(1);
  const logoOpacity = useSharedValue(1);
  const logoTranslateY = useSharedValue(0);
  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () => {
      logoScale.value = withTiming(0.65, {
        duration: 250,
      });

      logoOpacity.value = withTiming(0.85, {
        duration: 250,
      });

      logoTranslateY.value = withTiming(-80, {
        duration: 250,
      });
    });

    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      logoScale.value = withTiming(1, {
        duration: 250,
      });

      logoOpacity.value = withTiming(1, {
        duration: 250,
      });

      logoTranslateY.value = withTiming(0, {
        duration: 250,
      });
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const logoAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: logoOpacity.value,
      transform: [
        {
          translateY: logoTranslateY.value,
        },
        {
          scale: logoScale.value,
        },
      ],
    };
  });
  return (
    <GradientScreen>
      <View style={{ flex: 1, justifyContent: "space-between" }}>
        {/* HEADER */}
        <View style={styles.header}>
          <Animated.Image
            source={require("../../assets/png/logo.webp")}
            style={[styles.logo, logoAnimatedStyle]}
            resizeMode="contain"
          />
        </View>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "position"}
          keyboardVerticalOffset={20} // tweak if needed
        >
          <View style={styles.bottomCard}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <OtpBasedLoginForm step={step} setStep={setStep} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </GradientScreen>
  );
};

export default Index;
const { width } = Dimensions.get("window");
const styles = StyleSheet.create({
  header: {
    paddingTop: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  logo: {
    width: Math.min(width * 0.8, 400),
    height: Math.min(width * 0.8, 400),
  },

  bottomCard: {
    backgroundColor: Colors.textLight,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
  },

  scrollContent: {
    // paddingBottom: 20,
  },

  loginWrapper: {
    width: "100%",
    alignItems: "center",
    paddingBottom: 40,
  },

  title: {
    fontSize: Typography.h1,
    color: Colors.textDark,
    fontFamily: fontStyle.bold,
    textTransform: "capitalize",
  },

  subtitle: {
    fontSize: Typography.body,
    color: Colors.gray600,
    marginTop: 6,
    fontFamily: fontStyle.semiBold,
    textAlign: "center",
  },

  buttonGroup: {
    marginTop: 20,
    gap: 12,
    width: "100%",
  },

  bottomText: {
    fontSize: Typography.small,
    color: Colors.gray600,
    fontFamily: fontStyle.regular,
    textAlign: "center",
    marginTop: 20,
  },

  termCondi: {
    color: Colors.primary,
    textDecorationLine: "underline",
    fontFamily: fontStyle.semiBold,
    fontSize: Typography.body,
    marginBottom: 30,
  },

  resendText: {
    marginTop: 12,
    fontSize: fs(14),
    color: Colors.brandRed,
    fontFamily: fontStyle.medium,
  },

  resendBtn: {
    color: Colors.primary,
    fontFamily: fontStyle.semiBold,
  },

  termsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
    paddingHorizontal: 10,
  },
  termsText: {
    fontSize: Typography.small,
    color: Colors.gray600,
    fontFamily: fontStyle.regular,
    textAlign: "center",
  },
  termLink: {
    fontSize: Typography.small,
    color: Colors.primary,
    fontFamily: fontStyle.semiBold,
    textDecorationLine: "underline",
  },
});
