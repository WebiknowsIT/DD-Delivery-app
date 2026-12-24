import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as SecureStore from "expo-secure-store";

import en from "../app-languages/en/common.json";
import hi from "../app-languages/hi/common.json";
import mr from "../app-languages/mr/common.json";
import or from "../app-languages/or/common.json";
import ta from "../app-languages/ta/common.json";

export const LANGUAGE_KEY = "LANGUAGE";

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  mr: { translation: mr },
  or: { translation: or },
  ta: { translation: ta },
};

export const initI18n = async () => {
  const savedLang = await SecureStore.getItemAsync(LANGUAGE_KEY);
  const language =
    savedLang && Object.prototype.hasOwnProperty.call(resources, savedLang)
      ? savedLang
      : "en";

  await i18n.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: "en",
    supportedLngs: Object.keys(resources),
    interpolation: {
      escapeValue: false,
    },
  });
};

export default i18n;
