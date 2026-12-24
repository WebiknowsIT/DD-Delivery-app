import { View, StyleSheet, Image } from "react-native";
import React, { useState } from "react";
import GradientScreen from "../../src/components/layout/ScreenLayout";
import CommonDropdown from "../../src/components/common/CommonDropDown";
import { PrimaryButton } from "../../src/components/common/primaryButton";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { ms } from "react-native-size-matters";
import i18n from "../../src/i18n";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES } from "../../src/i18n/languages";
const SelectLanguageScreen = () => {
  const [language, setLanguage] = useState(null);

  const { t } = useTranslation();
  const handleProceed = async () => {
    if (!language) return;

    try {
      await SecureStore.setItemAsync("LANGUAGE", language.value);
      await i18n.changeLanguage(language.value);
      router.replace("/");
    } catch (e) {
      console.error("Failed to save language", e);
    }
  };
  return (
    <GradientScreen>
      <View style={styles.container}>
        {/* Top Content Group */}
        <View style={styles.topContent}>
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Image
              source={require("../../assets/png/logo.webp")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          {/* Language Dropdown */}
          <View style={styles.dropdownContainer}>
            <CommonDropdown
              label={t("select_language")}
              value={language}
              options={SUPPORTED_LANGUAGES}
              onSelect={setLanguage}
            />
          </View>
        </View>

        {/* Bottom Button */}
        <View style={styles.bottomButton}>
          <PrimaryButton
            title={t("continue")}
            disabled={!language}
            fullWidth
            onPress={handleProceed}
          />
        </View>
      </View>
    </GradientScreen>
  );
};

export default SelectLanguageScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  topContent: {
    flex: 1,
    paddingBottom: 60,
  },
  logoContainer: {
    alignItems: "center",
  },
  logo: {
    width: ms(240),
    height: ms(240),
  },
  dropdownContainer: {
    width: "100%",
    maxWidth: 400,
  },
  bottomButton: {
    position: "absolute",
    bottom: 40,
    left: 24,
    right: 24,
  },
});
