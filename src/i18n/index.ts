import i18n from 'i18next';
import { I18nManager } from 'react-native';
import { getLocales } from 'expo-localization';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import en from './en.json';
import fr from './fr.json';

export type Language = 'fr' | 'ar' | 'en';

export const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
];

/** Langue du téléphone si l'app la propose, sinon le français. */
export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'ar' || code === 'en' ? code : 'fr';
}

// eslint-disable-next-line import/no-named-as-default-member -- API documentée d'i18next
void i18n.use(initReactI18next).init({
  // Masque le message publicitaire affiché par i18next dans la console
  showSupportNotice: false,
  resources: {
    fr: { translation: fr },
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: 'fr', // langue principale ; remplacée par le choix mémorisé au démarrage
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

/** Applique la langue et active / désactive le RTL (arabe). */
export function applyLanguage(language: Language) {
  // eslint-disable-next-line import/no-named-as-default-member -- API documentée d'i18next
  void i18n.changeLanguage(language);
  const rtl = language === 'ar';
  if (I18nManager.isRTL !== rtl) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
    // Un redémarrage de l'app est nécessaire pour appliquer pleinement le RTL.
  }
}

export default i18n;
