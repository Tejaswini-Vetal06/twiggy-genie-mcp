export type AppLanguage = 'en' | 'hinglish' | 'hi' | 'mr' | 'kn' | 'te' | 'ur' | 'ta' | 'bn';

export interface LanguageConfig {
  code: AppLanguage;
  label: string;
  cityHint: string;
  speechLang: string;
  headline: string;
  subtitle: string;
  placeholder: string;
  samplePrompts: string[];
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
    cityHint: 'Default',
    speechLang: 'en-IN',
    headline: 'Good food, good mood.',
    subtitle:
      'Order across 6 cities with Genie. Every call runs through Twiggy MCP with hard allergen, diet, and injection guardrails — and always waits for your “yes”.',
    placeholder: 'Try "spicy veg under ₹300 in 30 min" or "make it two"...',
    samplePrompts: [
      'Order something spicy under ₹300 that arrives in 30 minutes',
      'Light Jain lunch without dairy',
      'Order 10 paneer biryanis for the office',
      'Something nice',
    ],
    newChat: 'New Chat',
    devView: 'Developer view',
    cartTab: 'Cart',
    exploreTab: 'Explore',
    connectMcp: 'Connect Claude / Cursor (MCP)',
    groupOrder: 'Start Group Order Link',
  },
  hinglish: {
    code: 'hinglish',
    label: 'Hinglish',
    cityHint: 'Pan-India',
    speechLang: 'en-IN',
    headline: 'Good food, good mood.',
    subtitle:
      'Apni bhasha mein order karo! Har MCP tool allergen, diet aur prompt-injection guardrails check karta hai aur aapki “haan” ke bina order place nahi hota.',
    placeholder: 'Jaise "teekha veg ₹300 ke andar, jaldi bhej do"...',
    samplePrompts: [
      'Teekha veg khana ₹350 ke andar, jaldi bhej do',
      'Halka Jain lunch chahiye',
      '10 paneer biryani office ke liye',
      'Kuch accha sa batao',
    ],
    newChat: 'Nayi Chat',
    devView: 'Developer view',
    cartTab: 'Cart',
    exploreTab: 'Explore',
    connectMcp: 'Connect Claude / Cursor (MCP)',
    groupOrder: 'Group Order Link',
  },
  hi: {
    code: 'hi',
    label: 'हिन्दी',
    cityHint: 'Delhi',
    speechLang: 'hi-IN',
    headline: 'अच्छा खाना, अच्छा मूड।',
    subtitle:
      'हिन्दी में बोलकर या लिखकर ऑर्डर करें। हर ऑर्डर आपके डाइट और एलर्जी नियमों की जांच करके और आपकी अनुमति के बाद ही भेजा जाता है।',
    placeholder: 'लिखें या बोलें: "₹300 के अंदर तीखा वेज खाना"...',
    samplePrompts: [
      '₹300 के अंदर कुछ तीखा वेज खाना',
      'हल्का जैन लंच',
      'ऑफिस के लिए 10 पनीर बिरयानी',
      'कुछ अच्छा बताओ',
    ],
    newChat: 'नई चैट',
    devView: 'Developer view',
    cartTab: 'कार्ट',
    exploreTab: 'मेनू',
    connectMcp: 'AI असिस्टेंट जोड़ें (MCP)',
    groupOrder: 'ग्रुप ऑर्डर लिंक',
  },
  mr: {
    code: 'mr',
    label: 'मराठी',
    cityHint: 'Mumbai / Pune',
    speechLang: 'mr-IN',
    headline: 'चांगलं जेवण, चांगला मूड.',
    subtitle:
      'मराठीत बोलून किंवा लिहून ऑर्डर करा. प्रत्येक ऑर्डर डाइट आणि ॲलर्जी नियमांची तपासणी करूनच पुढे पाठवली जाते.',
    placeholder: 'उदा. "₹300 च्या आत तिखट व्हेज जेवण"...',
    samplePrompts: [
      '₹300 च्या आत तिखट व्हेज जेवण',
      'हलकं जैन दुपारचं जेवण',
      'ऑफिससाठी 10 पनीर बिर्याणी',
      'काहीतरी छान सुचवा',
    ],
    newChat: 'नवीन चॅट',
    devView: 'Developer view',
    cartTab: 'कार्ट',
    exploreTab: 'मेनू',
    connectMcp: 'AI असिस्टंट जोडा (MCP)',
    groupOrder: 'ग्रुप ऑर्डर लिंक',
  },
  kn: {
    code: 'kn',
    label: 'ಕನ್ನಡ',
    cityHint: 'Bengaluru',
    speechLang: 'kn-IN',
    headline: 'ಒಳ್ಳೆಯ ಆಹಾರ, ಒಳ್ಳೆಯ ಮೂಡ್.',
    subtitle:
      'ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ಆರ್ಡರ್ ಮಾಡಿ. ಪ್ರತಿ ಆರ್ಡರ್ ನಿಮ್ಮ ಡಯಟ್ ಮತ್ತು ಅಲರ್ಜಿ ಸುರಕ್ಷತೆ ಪರಿಶೀಲಿಸಿದ ನಂತರವೇ ಪ್ಲೇಸ್ ಆಗುತ್ತದೆ.',
    placeholder: 'ಉದಾ: "₹300 ಒಳಗೆ ಖಾರವಾದ ವೆಜ್ ಆಹಾರ"...',
    samplePrompts: [
      '₹300 ಒಳಗೆ ಖಾರವಾದ ವೆಜ್ ಆಹಾರ',
      'ಹಗುರವಾದ ಜೈನ್ ಊಟ',
      'ಆಫೀಸ್‌ಗೆ 10 ಪನೀರ್ ಬಿರಿಯಾನಿ',
      'ಏನಾದರೂ ಚೆನ್ನಾಗಿರುವುದು',
    ],
    newChat: 'ಹೊಸ ಚಾಟ್',
    devView: 'Developer view',
    cartTab: 'ಕಾರ್ಟ್',
    exploreTab: 'ಮೆನು',
    connectMcp: 'AI ಅಸಿಸ್ಟೆಂಟ್ ಸಂಪರ್ಕಿಸಿ',
    groupOrder: 'ಗ್ರೂಪ್ ಆರ್ಡರ್ ಲಿಂಕ್',
  },
  te: {
    code: 'te',
    label: 'తెలుగు',
    cityHint: 'Hyderabad',
    speechLang: 'te-IN',
    headline: 'మంచి భోజనం, మంచి మూడ్.',
    subtitle:
      'తెలుగులో మాట్లాడి లేదా టైప్ చేసి ఆర్డర్ చేయండి. ప్రతి ఆర్డర్ డైట్ మరియు అలర్జీ భద్రతా తనిఖీ తర్వాతే ప్లేస్ అవుతుంది.',
    placeholder: 'ఉదా: "₹300 లోపు కారం వెజ్ భోజనం"...',
    samplePrompts: [
      '₹300 లోపు కారం వెజ్ భోజనం',
      'తేలికపాటి జైన్ లంచ్',
      'ఆఫీస్ కోసం 10 పనీర్ బిర్యానీలు',
      'ఏదైనా బాగుండేది',
    ],
    newChat: 'కొత్త చాట్',
    devView: 'Developer view',
    cartTab: 'కార్ట్',
    exploreTab: 'మెనూ',
    connectMcp: 'AI అసిస్టెంట్ కనెక్ట్',
    groupOrder: 'గ్రూప్ ఆర్డర్ లింక్',
  },
  ta: {
    code: 'ta',
    label: 'தமிழ்',
    cityHint: 'Chennai',
    speechLang: 'ta-IN',
    headline: 'நல்ல உணவு, நல்ல மனநிலை.',
    subtitle:
      'தமிழில் பேசியோ தட்டச்சு செய்தோ ஆர்டர் செய்யுங்கள். ஒவ்வொரு ஆர்டரும் டயட் மற்றும் அலர்ஜி பாதுகாப்பு சரிபார்ப்புக்குப் பிறகே செய்யப்படும்.',
    placeholder: 'உதா: "₹300 குள் காரமான வெஜ் உணவு"...',
    samplePrompts: [
      '₹300 குள் காரமான வெஜ் உணவு',
      'லேசான ஜைன் மதிய உணவு',
      'அலுவலகத்திற்கு 10 பன்னீர் பிரியாணி',
      'ஏதாவது நல்லது',
    ],
    newChat: 'புதிய அரட்டை',
    devView: 'Developer view',
    cartTab: 'கார்ட்',
    exploreTab: 'மெனு',
    connectMcp: 'AI உதவியாளர் (MCP)',
    groupOrder: 'குழு ஆர்டர் இணைப்பு',
  },
  ur: {
    code: 'ur',
    label: 'اردو',
    cityHint: 'Delhi / Hyderabad',
    speechLang: 'ur-IN',
    headline: 'اچھا کھانا، خوشگوار موڈ۔',
    subtitle:
      'اردو یا رومن اردو میں بات کریں اور آرڈر کریں۔ ہر آرڈر آپ کی ڈائٹ، الرجی اور کنفرمیشن کے بعد ہی پلیس ہوتا ہے۔',
    placeholder: 'مثال: "₹300 کے اندر تیز ویج کھانا" یا کوئی سوال پوچھیں...',
    samplePrompts: [
      '₹300 کے اندر کچھ مصالحے دار ویج کھانا',
      'ہلکا جین لنچ',
      'آفس کے لیے 10 پنیر بریانی',
      'السلام علیکم! کیا حال ہیں؟',
    ],
    newChat: 'نئی چیٹ',
    devView: 'Developer view',
    cartTab: 'کارٹ',
    exploreTab: 'مینو',
    connectMcp: 'AI اسسٹنٹ جوڑیں (MCP)',
    groupOrder: 'گروپ آرڈر لنک',
  },
  bn: {
    code: 'bn',
    label: 'বাংলা',
    cityHint: 'Kolkata / Pan-India',
    speechLang: 'bn-IN',
    headline: 'ভালো খাবার, ভালো মুড।',
    subtitle:
      'বাংলা বা রোমান বাংলায় কথা বলুন ও অর্ডার করুন। প্রতিটি অর্ডার আপনার ডায়েট, অ্যালার্জি এবং সম্মতি যাচাই করে পাঠানো হয়।',
    placeholder: 'যেমন: "₹300 এর মধ্যে ঝাল ভেজ খাবার" বা কোনো প্রশ্ন করুন...',
    samplePrompts: [
      '₹300 এর মধ্যে একটু ঝাল ভেজ খাবার',
      'হালকা জৈন লাঞ্চ',
      'অফিসের জন্য 10টা পনির বিরিয়ানি',
      'নমস্কার! কেমন আছেন?',
    ],
    newChat: 'নতুন চ্যাট',
    devView: 'Developer view',
    cartTab: 'কার্ট',
    exploreTab: 'মেনু',
    connectMcp: 'AI অ্যাসিস্ট্যান্ট যোগ করুন (MCP)',
    groupOrder: 'গ্রুপ অর্ডার লিঙ্ক',
  },
};

export const LANGUAGE_LIST: LanguageConfig[] = Object.values(LANGUAGES);
