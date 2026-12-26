import { CHAT_UI_TRANSLATIONS } from './i18n/chatUiTranslations';
import { UI_TRANSLATIONS, type PrimaryLanguage } from './i18n/translations';
import type { Diet, OrderStatus, VegType } from './types';

export type AppLanguage = 'en' | 'hi' | 'mr' | 'kn' | 'te' | 'ta' | 'hinglish' | 'ur' | 'bn';
export type AiResponseLanguage = 'auto' | PrimaryLanguage;
export type VoicePreferenceLanguage = 'auto' | PrimaryLanguage;

export interface LanguageConfig {
  code: AppLanguage;
  label: string;
  englishName: string;
  cityHint: string;
  speechLang: string;
  ttsFallbackLangs: string[];
  headline: string;
  subtitle: string;
  placeholder: string;
  samplePrompts: string[];
  headings: string[];
  newChat: string;
  devView: string;
  cartTab: string;
  exploreTab: string;
  connectMcp: string;
  groupOrder: string;
}

export const LANGUAGES: Record<AppLanguage, LanguageConfig> = {
  en: {
    code: 'en',
    label: 'English',
    englishName: 'English',
    cityHint: 'All Cities',
    speechLang: 'en-IN',
    ttsFallbackLangs: ['en-IN', 'en-GB', 'en-US'],
    headline: 'Good food, good mood.',
    subtitle:
      'Order across 6 cities with Genie. Every call runs through Twiggy MCP with hard allergen, diet, and injection guardrails — and always waits for your “yes”.',
    placeholder: 'Try "spicy veg under ₹300, no peanuts" or ask anything...',
    samplePrompts: [
      'I want something spicy under ₹300.',
      'Suggest vegetarian dinner without peanuts.',
      'Show top-rated restaurants in my city.',
      'Order my previous meal.',
    ],
    headings: [
      'Your food wish, my command ✨',
      'Good food, good mood 💛',
      'From craving to doorstep 🛵',
      "Tell me your craving, I'll find it 🔍",
    ],
    newChat: 'New Chat',
    devView: 'Developer',
    cartTab: 'Cart',
    exploreTab: 'Explore',
    connectMcp: 'Connect Claude / Cursor (MCP)',
    groupOrder: 'Start Group Order Link',
  },
  hi: {
    code: 'hi',
    label: 'हिन्दी',
    englishName: 'Hindi',
    cityHint: 'Delhi / Pan-India',
    speechLang: 'hi-IN',
    ttsFallbackLangs: ['hi-IN', 'en-IN'],
    headline: 'अच्छा खाना, अच्छा मूड।',
    subtitle:
      'हिन्दी में बोलकर या लिखकर ऑर्डर करें। हर ऑर्डर आपके डाइट और एलर्जी नियमों की जांच करके और आपकी अनुमति के बाद ही भेजा जाता है।',
    placeholder: 'लिखें या बोलें: "मुझे ₹300 के अंदर बिना मूंगफली वाला तीखा खाना चाहिए"...',
    samplePrompts: [
      'मुझे ₹300 के अंदर अच्छा खाना चाहिए।',
      'मुझे तीखा खाना पसंद है।',
      'मुझे बिना मूंगफली वाला खाना चाहिए।',
      'मेरे लिए अच्छे रेस्टोरेंट बताओ।',
    ],
    headings: [
      'आपकी पसंद, मेरी ज़िम्मेदारी 🍽️',
      'भूख लगी? जिनी है ना! 🧞',
      'आज क्या खाने का मन है? 😋',
      'अच्छा खाना, अच्छा मूड 💛',
    ],
    newChat: 'नई चैट',
    devView: 'डेवलपर',
    cartTab: 'कार्ट',
    exploreTab: 'मेनू',
    connectMcp: 'AI असिस्टेंट जोड़ें (MCP)',
    groupOrder: 'ग्रुप ऑर्डर लिंक',
  },
  mr: {
    code: 'mr',
    label: 'मराठी',
    englishName: 'Marathi',
    cityHint: 'Mumbai / Pune',
    speechLang: 'mr-IN',
    ttsFallbackLangs: ['mr-IN', 'hi-IN', 'en-IN'],
    headline: 'चांगलं जेवण, चांगला मूड.',
    subtitle:
      'मराठीत बोलून किंवा लिहून ऑर्डर करा. प्रत्येक ऑर्डर डाइट आणि ॲलर्जी नियमांची तपासणी करूनच पुढे पाठवली जाते.',
    placeholder: 'लिहा किंवा बोला: "मला ₹300 च्या आत शेंगदाणे नसलेलं तिखट जेवण पाहिजे"...',
    samplePrompts: [
      'मला ₹300 च्या आत चांगलं जेवण पाहिजे.',
      'मला तिखट जेवण आवडतं.',
      'मला शेंगदाणे नसलेलं जेवण पाहिजे.',
      'मला चांगले रेस्टॉरंट सुचव.',
    ],
    headings: [
      'तुमची आवड, माझी जबाबदारी 🍽️',
      'भूक लागली? जिनी आहे ना! 🧞',
      'आज काय खायचं मन आहे? 😋',
      'चांगलं जेवण, चांगला मूड 💛',
    ],
    newChat: 'नवीन चॅट',
    devView: 'डेव्हलपर',
    cartTab: 'कार्ट',
    exploreTab: 'मेनू',
    connectMcp: 'AI असिस्टंट जोडा (MCP)',
    groupOrder: 'ग्रुप ऑर्डर लिंक',
  },
  kn: {
    code: 'kn',
    label: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    cityHint: 'Bengaluru',
    speechLang: 'kn-IN',
    ttsFallbackLangs: ['kn-IN', 'en-IN'],
    headline: 'ಒಳ್ಳೆಯ ಆಹಾರ, ಒಳ್ಳೆಯ ಮೂಡ್.',
    subtitle:
      'ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ಆರ್ಡರ್ ಮಾಡಿ. ಪ್ರತಿ ಆರ್ಡರ್ ನಿಮ್ಮ ಡಯಟ್ ಮತ್ತು ಅಲರ್ಜಿ ಸುರಕ್ಷತೆ ಪರಿಶೀಲಿಸಿದ ನಂತರವೇ ಪ್ಲೇಸ್ ಆಗುತ್ತದೆ.',
    placeholder: 'ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ: "₹300 ಒಳಗೆ ಖಾರವಾದ ವೆಜ್ ಆಹಾರ ಬೇಕು"...',
    samplePrompts: [
      '₹300 ಒಳಗೆ ಖಾರವಾದ ವೆಜ್ ಆಹಾರ ಬೇಕು.',
      'ಕಡಲೆಕಾಯಿ ಇಲ್ಲದ ಸಸ್ಯಹಾರಿ ಊಟ ತೋರಿಸಿ.',
      'ಬೆಂಗಳೂರಿನ ಉತ್ತಮ ರೆಸ್ಟೋರೆಂಟ್‌ಗಳನ್ನು ತೋರಿಸಿ.',
      'ದಕ್ಷಿಣ ಭಾರತೀಯ ಉಪಹಾರ ಸೂಚಿಸಿ.',
    ],
    headings: [
      'ನಿಮ್ಮ ಆಹಾರದ ಆಸೆ, ನನ್ನ ಜವಾಬ್ದಾರಿ 🍽️',
      'ಹಸಿವಾಗಿದೆಯೇ? ಜೀನಿ ಇದ್ದಾನೆ! 🧞',
      'ಇಂದು ಏನು ತಿನ್ನಲು ಇಷ್ಟ? 😋',
      'ಒಳ್ಳೆಯ ಆಹಾರ, ಒಳ್ಳೆಯ ಮೂಡ್ 💛',
    ],
    newChat: 'ಹೊಸ ಚಾಟ್',
    devView: 'ಡೆವಲಪರ್',
    cartTab: 'ಕಾರ್ಟ್',
    exploreTab: 'ಮೆನು',
    connectMcp: 'AI ಅಸಿಸ್ಟೆಂಟ್ ಸಂಪರ್ಕಿಸಿ',
    groupOrder: 'ಗ್ರೂಪ್ ಆರ್ಡರ್ ಲಿಂಕ್',
  },
  te: {
    code: 'te',
    label: 'తెలుగు',
    englishName: 'Telugu',
    cityHint: 'Hyderabad',
    speechLang: 'te-IN',
    ttsFallbackLangs: ['te-IN', 'en-IN'],
    headline: 'మంచి భోజనం, మంచి మూడ్.',
    subtitle:
      'తెలుగులో మాట్లాడి లేదా టైప్ చేసి ఆర్డర్ చేయండి. ప్రతి ఆర్డర్ డైట్ మరియు అలర్జీ భద్రతా తనిఖీ తర్వాతే ప్ಲೇస్ అవుతుంది.',
    placeholder: 'టైప్ చేయండి లేదా మాట్లాడండి: "₹300 లోపు కారం వెజ్ భోజనం కావాలి"...',
    samplePrompts: [
      '₹300 లోపు కారం వెజ్ భోజనం కావాలి.',
      'వేరుశనగ లేని శాకాహార భోజనం చూపించు.',
      'హైదరాబాద్‌లో మంచి రెస్టారెంట్లు చూపించు.',
      'మంచి బిర్యానీ సూచించండి.',
    ],
    headings: [
      'మీ ఆహార కోరిక, నా బాధ్యత 🍽️',
      'ఆకలిగా ఉందా? జీనీ ఉన్నాడు! 🧞',
      'ఈరోజు ఏమి తినాలని ఉంది? 😋',
      'మంచి భోజనం, మంచి మూడ్ 💛',
    ],
    newChat: 'కొత్త చాట్',
    devView: 'డెవలపర్',
    cartTab: 'కార్ట్',
    exploreTab: 'మెనూ',
    connectMcp: 'AI అసిస్టెంట్ కనెక్ట్',
    groupOrder: 'గ్రూప్ ఆర్డర్ లింక్',
  },
  ta: {
    code: 'ta',
    label: 'தமிழ்',
    englishName: 'Tamil',
    cityHint: 'Chennai',
    speechLang: 'ta-IN',
    ttsFallbackLangs: ['ta-IN', 'en-IN'],
    headline: 'நல்ல உணவு, நல்ல மனநிலை.',
    subtitle:
      'தமிழில் பேசியோ தட்டச்சு செய்தோ ஆர்டர் செய்யுங்கள். ஒவ்வொரு ஆர்டரும் டயட் மற்றும் அலர்ஜி பாதுகாப்பு சரிபார்ப்புக்குப் பிறகே செய்யப்படும்.',
    placeholder: 'தட்டச்சு செய்க அல்லது பேசுக: "₹300 குள் காரமான வெஜ் உணவு வேண்டும்"...',
    samplePrompts: [
      '₹300 குள் காரமான வெஜ் உணவு வேண்டும்.',
      'வேர்க்கடலை இல்லாத சைவ உணவு காட்டு.',
      'சென்னையில் சிறந்த உணவகங்களைக் காட்டு.',
      'சுவையான தோசை அல்லது இட்லி பரிந்துரை செய்.',
    ],
    headings: [
      'உங்கள் உணவு விருப்பம், என் பொறுப்பு 🍽️',
      'பசிக்கிறதா? ஜீனி இருக்கிறேன்! 🧞',
      'இன்று என்ன சாப்பிட ஆசை? 😋',
      'நல்ல உணவு, நல்ல மனநிலை 💛',
    ],
    newChat: 'புதிய அரட்டை',
    devView: 'டெவலப்பர்',
    cartTab: 'கார்ட்',
    exploreTab: 'மெனு',
    connectMcp: 'AI உதவியாளர் (MCP)',
    groupOrder: 'குழு ஆர்டர் இணைப்பு',
  },
  hinglish: {
    code: 'hinglish',
    label: 'Hinglish',
    englishName: 'Hinglish (Hindi + English)',
    cityHint: 'Pan-India',
    speechLang: 'en-IN',
    ttsFallbackLangs: ['en-IN', 'hi-IN'],
    headline: 'Good food, good mood.',
    subtitle:
      'Hinglish mein natural baat karke order karo! Har MCP tool allergen, diet aur prompt-injection guardrails check karta hai aur aapki “haan” ke bina order place nahi hota.',
    placeholder: 'Jaise "Mujhe ₹300 ke andar spicy veg food chahiye, peanuts nahi"...',
    samplePrompts: [
      'Mere liye kuch spicy food suggest karo.',
      '300 ke under best restaurant batao.',
      'Mujhe vegetarian food chahiye, peanuts nahi.',
      'Aaj kuch achha khane ka mann hai.',
    ],
    headings: [
      'Aapki craving, meri zimmedari 🍽️',
      'Bhookh lagi? Genie hai na! 🧞',
      'Aaj kya khaane ka mann hai? 😋',
      'Dil maange kuch teekha? 🌶️',
      'Meetha ho jaaye? 🍮',
      'Sochna band, khaana shuru 🍛',
    ],
    newChat: 'Nayi Chat',
    devView: 'Developer',
    cartTab: 'Cart',
    exploreTab: 'Explore',
    connectMcp: 'Connect Claude / Cursor (MCP)',
    groupOrder: 'Group Order Link',
  },
  ur: {
    code: 'ur',
    label: 'اردو',
    englishName: 'Urdu',
    cityHint: 'Delhi / Hyderabad',
    speechLang: 'ur-IN',
    ttsFallbackLangs: ['ur-IN', 'hi-IN', 'en-IN'],
    headline: 'اچھا کھانا، خوشگوار موڈ۔',
    subtitle: 'اردو میں بات کریں اور محفوظ طریقے سے آرڈر کریں۔',
    placeholder: 'مثال: "₹300 کے اندر تیز ویج کھانا"...',
    samplePrompts: ['₹300 کے اندر کچھ مصالحے دار ویج کھانا'],
    headings: ['اچھا کھانا، خوشگوار موڈ 💛'],
    newChat: 'نئی چیٹ',
    devView: 'Developer',
    cartTab: 'کارٹ',
    exploreTab: 'مینو',
    connectMcp: 'AI اسسٹنٹ جوڑیں (MCP)',
    groupOrder: 'گروپ آرڈر لنک',
  },
  bn: {
    code: 'bn',
    label: 'বাংলা',
    englishName: 'Bengali',
    cityHint: 'Pan-India',
    speechLang: 'bn-IN',
    ttsFallbackLangs: ['bn-IN', 'en-IN'],
    headline: 'ভালো খাবার, ভালো মুড।',
    subtitle: 'বাংলায় কথা বলুন ও অর্ডার করুন।',
    placeholder: 'যেমন: "₹300 এর মধ্যে ঝাল ভেজ খাবার"...',
    samplePrompts: ['₹300 এর মধ্যে একটু ঝাল ভেজ খাবার'],
    headings: ['ভালো খাবার, ভালো মুড 💛'],
    newChat: 'নতুন চ্যাট',
    devView: 'Developer',
    cartTab: 'কার্ট',
    exploreTab: 'মেনু',
    connectMcp: 'AI অ্যাসিস্ট্যান্ট যোগ করুন (MCP)',
    groupOrder: 'গ্রুপ অর্ডার লিঙ্ক',
  },
};

export const PRIMARY_LANGUAGE_CODES: PrimaryLanguage[] = ['en', 'hi', 'mr', 'kn', 'te', 'ta', 'hinglish'];

/**
 * The 7 primary supported conversational + UI language modes across Twiggy Genie.
 */
export const LANGUAGE_LIST: LanguageConfig[] = PRIMARY_LANGUAGE_CODES.map((code) => LANGUAGES[code]);

export function toPrimaryLanguage(lang: AppLanguage | string | undefined | null): PrimaryLanguage {
  if (!lang) return 'en';
  if ((PRIMARY_LANGUAGE_CODES as string[]).includes(lang)) {
    return lang as PrimaryLanguage;
  }
  return 'en';
}

export function t(
  lang: AppLanguage | string,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const primary = toPrimaryLanguage(lang);
  const template =
    CHAT_UI_TRANSLATIONS[primary]?.[key] ??
    UI_TRANSLATIONS[primary]?.[key] ??
    CHAT_UI_TRANSLATIONS.en[key] ??
    UI_TRANSLATIONS.en[key] ??
    key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, token: string) => {
    const v = vars[token];
    return v !== undefined && v !== null ? String(v) : '';
  });
}

export function translateCategory(lang: AppLanguage, categoryId: string, fallback: string): string {
  const key = `cat.${categoryId}`;
  const primary = toPrimaryLanguage(lang);
  return UI_TRANSLATIONS[primary]?.[key] ?? fallback;
}

export function translateDiet(lang: AppLanguage, diet: Diet | string): string {
  const key = `diet.${diet.toLowerCase()}`;
  const primary = toPrimaryLanguage(lang);
  return UI_TRANSLATIONS[primary]?.[key] ?? diet.toUpperCase();
}

export function translateDietDesc(lang: AppLanguage, diet: Diet): string {
  return t(lang, `diet.${diet}Desc`);
}

export function translateAllergen(lang: AppLanguage, allergen: string): string {
  const clean = allergen.toLowerCase().trim();
  const key = `allergen.${clean}`;
  const primary = toPrimaryLanguage(lang);
  return UI_TRANSLATIONS[primary]?.[key] ?? allergen.replace(/_/g, ' ');
}

export function translateOrderStatus(lang: AppLanguage, status: OrderStatus | string): string {
  const key = `status.${status}`;
  const primary = toPrimaryLanguage(lang);
  return UI_TRANSLATIONS[primary]?.[key] ?? status.replace(/_/g, ' ');
}

export function translateAddressLabel(lang: AppLanguage, label: string): string {
  const key = `addr.${label}`;
  const primary = toPrimaryLanguage(lang);
  return UI_TRANSLATIONS[primary]?.[key] ?? label;
}

const CUISINE_TRANSLATIONS: Record<string, Record<PrimaryLanguage, string>> = {
  'North Indian': {
    en: 'North Indian',
    hi: 'उत्तर भारतीय',
    mr: 'उत्तर भारतीय',
    kn: 'ಉತ್ತರ ಭಾರತೀಯ',
    te: 'నార్త్ ఇండియన్',
    ta: 'வட இந்திய உணவு',
    hinglish: 'North Indian',
  },
  'South Indian': {
    en: 'South Indian',
    hi: 'साउथ इंडियन',
    mr: 'दाक्षिणात्य (South Indian)',
    kn: 'ದಕ್ಷಿಣ ಭಾರತೀಯ',
    te: 'సౌత్ ఇండియన్',
    ta: 'தென்னிந்திய உணவு',
    hinglish: 'South Indian',
  },
  Biryani: {
    en: 'Biryani',
    hi: 'बिरयानी',
    mr: 'बिर्याणी',
    kn: 'ಬಿರಿಯಾನಿ',
    te: 'బిర్యానీ',
    ta: 'பிரியாணி',
    hinglish: 'Biryani',
  },
  Chinese: {
    en: 'Chinese',
    hi: 'चाइनीज़',
    mr: 'चायनीज',
    kn: 'ಚೈನೀಸ್',
    te: 'చైనీస్',
    ta: 'சைனீஸ்',
    hinglish: 'Chinese',
  },
  'Street Food': {
    en: 'Street Food',
    hi: 'स्ट्रीट फ़ूड / चाट',
    mr: 'स्ट्रीट फूड / चाट',
    kn: 'ಸ್ಟ್ರೀಟ್ ಫುಡ್',
    te: 'స్ట్రీట్ ఫుడ్',
    ta: 'ஸ்ட்ரீட் ஃபுட்',
    hinglish: 'Street Food / Chaat',
  },
  Desserts: {
    en: 'Desserts',
    hi: 'मिठाई और डेज़र्ट',
    mr: 'गोड पदार्थ (Desserts)',
    kn: 'ಸಿಹಿತಿಂಡಿಗಳು',
    te: 'డెజర్ట్స్ / స్వీట్స్',
    ta: 'இனிப்புகள்',
    hinglish: 'Meetha & Desserts',
  },
  'Healthy Bowls': {
    en: 'Healthy Bowls',
    hi: 'हेल्दी बाउल्स',
    mr: 'पौष्टिक बाउल्स',
    kn: 'ಆರೋಗ್ಯಕರ ಬೌಲ್ಸ್',
    te: 'హెల్తీ బౌల్స్',
    ta: 'ஆரோக்கிய உணவு',
    hinglish: 'Healthy Bowls',
  },
  Coastal: {
    en: 'Coastal',
    hi: 'कोस्टल (तटीय व्यंजन)',
    mr: 'कोस्टल / मालवणी',
    kn: 'ಕರಾವಳಿ ಶೈಲಿ',
    te: 'కోస్టల్ వంటకాలు',
    ta: 'கடலோர உணவு',
    hinglish: 'Coastal Special',
  },
};

export function translateCuisine(lang: AppLanguage, cuisine: string): string {
  const primary = toPrimaryLanguage(lang);
  return CUISINE_TRANSLATIONS[cuisine]?.[primary] ?? cuisine;
}

export function translateSpiceLabel(lang: AppLanguage, level: number): string {
  if (level >= 4) return t(lang, 'spice.hot');
  if (level >= 2) return t(lang, 'spice.medium');
  if (level === 1) return t(lang, 'spice.mild');
  return t(lang, 'spice.none');
}

export function translateDishDescription(
  lang: AppLanguage,
  dishName: string,
  vegType: VegType | string,
  spiceLevel: number,
  allergens: string[],
): string {
  const p = toPrimaryLanguage(lang);
  const spice = translateSpiceLabel(p, spiceLevel);
  const allergenList = allergens.map((a) => translateAllergen(p, a)).join(', ');

  switch (p) {
    case 'hi':
      return `${dishName} — ताज़ा तैयार (${vegType === 'veg' ? '100% शाकाहारी' : vegType === 'egg' ? 'अंडा युक्त' : 'नॉन-वेज'}, ${spice})। ${
        allergens.length > 0 ? `एलर्जी तत्व: ${allergenList}।` : 'प्रमुख घोषित एलर्जी से मुक्त।'
      }`;
    case 'mr':
      return `${dishName} — ताजे तयार केलेले (${vegType === 'veg' ? '100% शाकाहारी' : vegType === 'egg' ? 'अंडीसह' : 'मांसाहारी'}, ${spice}). ${
        allergens.length > 0 ? `ॲलर्जी घटक: ${allergenList}.` : 'प्रमुख ॲलर्जी घटकांपासून मुक्त.'
      }`;
    case 'kn':
      return `${dishName} — ತಾಜಾವಾಗಿ ತಯಾರಿಸಿದ (${vegType === 'veg' ? '100% ಸಸ್ಯಹಾರಿ' : vegType === 'egg' ? 'ಮೊಟ್ಟೆ ಸಹಿತ' : 'ಮಾಂಸಾಹಾರಿ'}, ${spice}). ${
        allergens.length > 0 ? `ಅಲರ್ಜಿ ಪದಾರ್ಥಗಳು: ${allergenList}.` : 'ಪ್ರಮುಖ ಅಲರ್ಜಿಗಳಿಂದ ಮುಕ್ತ.'
      }`;
    case 'te':
      return `${dishName} — తాజాగా తయారుచేసినది (${vegType === 'veg' ? '100% శాకాహారం' : vegType === 'egg' ? 'గుడ్డుతో' : 'మాంసాహారం'}, ${spice}). ${
        allergens.length > 0 ? `అలర్జీ కారకాలు: ${allergenList}.` : 'ప్రధాన అలర్జీ కారకాలు లేవు.'
      }`;
    case 'ta':
      return `${dishName} — புதிதாக தயாரிக்கப்பட்டது (${vegType === 'veg' ? '100% சைவம்' : vegType === 'egg' ? 'முட்டை சேர்த்தது' : 'அசைவம்'}, ${spice}). ${
        allergens.length > 0 ? `அலர்ஜி பொருட்கள்: ${allergenList}.` : 'முக்கிய அலர்ஜி பொருட்கள் இல்லை.'
      }`;
    case 'hinglish':
      return `${dishName} — fresh tayyar kiya gaya (${vegType === 'veg' ? '100% Pure Veg' : vegType === 'egg' ? 'Eggetarian' : 'Non-Veg'}, ${spice}). ${
        allergens.length > 0 ? `Contains: ${allergenList}.` : 'Koi major listed allergen nahi hai.'
      }`;
    default:
      return `${spice} ${dishName}, freshly prepared (${vegType === 'veg' ? '100% vegetarian' : vegType === 'egg' ? 'eggetarian' : 'protein-rich'}). ${
        allergens.length > 0 ? `Contains ${allergenList}.` : 'Free from common listed allergens.'
      }`;
  }
}

export function translateRestaurantSummary(
  lang: AppLanguage,
  sanitizedDescription: string,
  cuisine: string,
  city: string,
): string {
  const p = toPrimaryLanguage(lang);
  if (p === 'en') return sanitizedDescription;
  const locCuisine = translateCuisine(p, cuisine);
  switch (p) {
    case 'hi':
      return `${city} में लोकप्रिय ${locCuisine} रेस्टोरेंट — ${sanitizedDescription}`;
    case 'mr':
      return `${city} मधील लोकप्रिय ${locCuisine} रेस्टॉरंट — ${sanitizedDescription}`;
    case 'kn':
      return `${city} ನಲ್ಲಿ ಜನಪ್ರಿಯ ${locCuisine} ರೆಸ್ಟೋರೆಂಟ್ — ${sanitizedDescription}`;
    case 'te':
      return `${city} లో ప్రసిద్ధ ${locCuisine} రెస్టారెంట్ — ${sanitizedDescription}`;
    case 'ta':
      return `${city} நகரின் பிரபலமான ${locCuisine} உணவகம் — ${sanitizedDescription}`;
    case 'hinglish':
      return `${city} ka popular ${locCuisine} kitchen — ${sanitizedDescription}`;
    default:
      return sanitizedDescription;
  }
}
