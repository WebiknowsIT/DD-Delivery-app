export const LANGUAGES = {
  en: { label: "English (English)", nativeName: "English", englishName: "English" },
  hi: { label: "हिन्दी (Hindi)", nativeName: "हिन्दी", englishName: "Hindi" },
  mr: { label: "मराठी (Marathi)", nativeName: "मराठी", englishName: "Marathi" },
  or: { label: "ଓଡ଼ିଆ (Odia)", nativeName: "ଓଡ଼ିଆ", englishName: "Odia" },
  ta: { label: "தமிழ் (Tamil)", nativeName: "தமிழ்", englishName: "Tamil" },
};

export const SUPPORTED_LANGUAGES = Object.entries(LANGUAGES).map(
  ([value, language]) => ({ value, ...language }),
);