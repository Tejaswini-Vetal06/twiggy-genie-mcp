import type { DatabaseSync } from 'node:sqlite';
import { getDietLabel, type UserProfile } from '@twiggy/shared';

export type SupportedLang = 'en' | 'hi' | 'mr' | 'kn' | 'te' | 'ur' | 'ta' | 'bn' | 'hinglish';

export interface DetectedLanguageInfo {
  lang: SupportedLang;
  script: 'latin' | 'native';
}

export interface ActiveSearchMemory {
  dishTokens?: string[];
  cuisine?: string;
  requestedLabel?: string;
  maxPrice?: number;
  maxEta?: number;
  minSpice?: number;
  maxSpice?: number;
  vegOnly?: boolean;
  jainOnly?: boolean;
  city?: string;
  lastDishReferenced?: string;
  unsupportedItemNote?: string;
}

export interface ConversationalResult {
  intent:
    | 'greeting'
    | 'goodbye'
    | 'thanks'
    | 'joke'
    | 'complaint'
    | 'help_support'
    | 'food_info'
    | 'general_question'
    | 'casual_ack';
  reply: string;
  askedClarifyingQuestion?: boolean;
  referencedDish?: string;
}

const MARATHI_NATIVE_RE = /(मला|तुम्हाला|तुम्ही|आहे|आहेत|नाही|पाहिजे|द्या|दाखवा|काढा|जेवण|बिर्याणी|तिखट|आत|दोन|चांगलं|चांगला|कसं|काय|कुठे|होय|नको|विनोद|धन्यवाद|नमस्कार\s+मंडळी)/u;
const MARATHI_ROMAN_RE = /\b(mala|tula|tumhi|tumhala|ahe|ahet|kaay|kay|kasa|kashi|changla|changli|changlya|pahije|dya|ghya|dakhva|dakhwa|jevan|jevlas|nako|hoy|kuthe|sanga|koni|madhe|karayla|krushna|vinod)\b/i;
const KANNADA_ROMAN_RE = /\b(nanage|nange|neevu|nimma|hegiddira|chennagide|beku|kodi|oota|tindi|ellide|helu|swalpa|jaasti|houdu|illa|madu|dhanyavaadagalu|namaskara)\b/i;
const TELUGU_ROMAN_RE = /\b(naaku|naku|meeru|unnaru|baagunnara|kavali|kaavali|ivvandi|cheppandi|bhojanam|ekkada|emiti|konchem|avunu|vaddu|namaskaram|dhanyavaadalu)\b/i;
const TAMIL_ROMAN_RE = /\b(enakku|enaku|neenga|eppadi|irukkeenga|nallaa|venum|vendum|kudunga|sollunga|saapadu|engay|enga|aamam|vendaam|nandri|vanakkam|konjam|romba)\b/i;
const BENGALI_ROMAN_RE = /\b(aami|ami|tumi|apni|kemon|acho|achen|bhalo|khabar|ekta|duto|bhaat|maach|mishti|roshogolla|dhonnobad|nomoshkar|kothay|kono|korbo|dao)\b/i;
const URDU_ROMAN_RE = /\b(assalam|walaikum|salam|adaab|shukriya|khuda hafiz|allah hafiz|kya haal|khairiyat|meherbani|janab|lazeez|zaika|nihari|lateefa)\b/i;
const HINGLISH_RE = /\b(namaste|kaise|kaisa|kaisi|aap|mujhe|main|humko|chahiye|mangao|mangwao|bhejo|dikhao|batao|samjhao|theek|thik|accha|achha|haan|nahi|kya|kyon|kyu|bhai|yaar|khana|khaana|bhook|bhookh|teekha|meetha|madad|dhanyawad|alvida|phir milenge|kitna|kitne|kahan|kidhar|kuch)\b/i;

export function detectLanguageAndScript(text: string, uiLang = 'en'): DetectedLanguageInfo {
  const trimmed = text.trim();
  // Native script detection always wins immediately (seamless mid-chat switching)
  if (/[\u0600-\u06FF]/.test(trimmed)) return { lang: 'ur', script: 'native' };
  if (/[\u0980-\u09FF]/.test(trimmed)) return { lang: 'bn', script: 'native' };
  if (/[\u0C80-\u0CFF]/.test(trimmed)) return { lang: 'kn', script: 'native' };
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return { lang: 'te', script: 'native' };
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return { lang: 'ta', script: 'native' };
  if (/[\u0900-\u097F]/.test(trimmed)) {
    if (MARATHI_NATIVE_RE.test(trimmed) || uiLang === 'mr') {
      return { lang: 'mr', script: 'native' };
    }
    return { lang: 'hi', script: 'native' };
  }

  // Romanized Indian languages & Hinglish
  if (MARATHI_ROMAN_RE.test(trimmed)) return { lang: 'mr', script: 'latin' };
  if (KANNADA_ROMAN_RE.test(trimmed)) return { lang: 'kn', script: 'latin' };
  if (TELUGU_ROMAN_RE.test(trimmed)) return { lang: 'te', script: 'latin' };
  if (TAMIL_ROMAN_RE.test(trimmed)) return { lang: 'ta', script: 'latin' };
  if (BENGALI_ROMAN_RE.test(trimmed)) return { lang: 'bn', script: 'latin' };
  if (URDU_ROMAN_RE.test(trimmed)) return { lang: 'ur', script: 'latin' };
  if (HINGLISH_RE.test(trimmed)) return { lang: 'hinglish', script: 'latin' };

  // Pure English / Latin without Indian-language markers -> respond in English
  if (/[a-zA-Z]{2,}/.test(trimmed)) return { lang: 'en', script: 'latin' };

  const fallbackLang = (
    ['en', 'hi', 'mr', 'kn', 'te', 'ur', 'ta', 'bn', 'hinglish'].includes(uiLang) ? uiLang : 'en'
  ) as SupportedLang;
  return { lang: fallbackLang, script: fallbackLang === 'en' || fallbackLang === 'hinglish' ? 'latin' : 'native' };
}

function pick(
  info: DetectedLanguageInfo,
  variants: {
    en: string;
    hinglish?: string;
    hiNative?: string;
    mrNative?: string;
    mrLatin?: string;
    knNative?: string;
    knLatin?: string;
    teNative?: string;
    teLatin?: string;
    urNative?: string;
    urLatin?: string;
    taNative?: string;
    taLatin?: string;
    bnNative?: string;
    bnLatin?: string;
  },
): string {
  switch (info.lang) {
    case 'hinglish':
      return variants.hinglish ?? variants.en;
    case 'hi':
      return info.script === 'native' ? (variants.hiNative ?? variants.hinglish ?? variants.en) : (variants.hinglish ?? variants.en);
    case 'mr':
      return info.script === 'native' ? (variants.mrNative ?? variants.mrLatin ?? variants.en) : (variants.mrLatin ?? variants.mrNative ?? variants.en);
    case 'kn':
      return info.script === 'native' ? (variants.knNative ?? variants.knLatin ?? variants.en) : (variants.knLatin ?? variants.knNative ?? variants.en);
    case 'te':
      return info.script === 'native' ? (variants.teNative ?? variants.teLatin ?? variants.en) : (variants.teLatin ?? variants.teNative ?? variants.en);
    case 'ur':
      return info.script === 'native' ? (variants.urNative ?? variants.urLatin ?? variants.en) : (variants.urLatin ?? variants.urNative ?? variants.en);
    case 'ta':
      return info.script === 'native' ? (variants.taNative ?? variants.taLatin ?? variants.en) : (variants.taLatin ?? variants.taNative ?? variants.en);
    case 'bn':
      return info.script === 'native' ? (variants.bnNative ?? variants.bnLatin ?? variants.en) : (variants.bnLatin ?? variants.bnNative ?? variants.en);
    default:
      return variants.en;
  }
}

export function formatLocalizedPhrase(
  info: DetectedLanguageInfo,
  key: 'ask_budget' | 'ask_clarify' | 'unsupported_dish_with_alt' | 'updated_spice' | 'nothing_matched',
  vars: Record<string, string | number> = {},
): string {
  const s = (k: string) => String(vars[k] ?? '');
  switch (key) {
    case 'ask_budget':
      return pick(info, {
        en: `Got it — looking for **${s('item')}** for you! Do you have a price limit or spice preference in mind?`,
        hinglish: `Samajh gaya — **${s('item')}** dekh raha hoon! Koi budget ya spice level batayenge?`,
        hiNative: `समझ गया — **${s('item')}** देख रहा हूँ! क्या कोई बजट या तीखापन पसंद है?`,
        mrNative: `नक्की! **${s('item')}** शोधत आहे. तुमचं बजेट किंवा चव कशी हवी ते सांगाल का?`,
        mrLatin: `Nakki! **${s('item')}** baghto aahe. Tumcha budget kiti thevaycha?`,
        knNative: `ಖಂಡಿತ! **${s('item')}** ನೋಡುತ್ತಿದ್ದೇನೆ. ನಿಮ್ಮ ಬಜೆಟ್ ಅಥವಾ ಖಾರದ ಮಟ್ಟ ಹೇಗಿರಬೇಕು?`,
        knLatin: `Khandita! **${s('item')}** noduttiddene. Nimma budget eshtu?`,
        teNative: `తప్పకుండా! **${s('item')}** చూస్తున్నాను. మీ బడ్జెట్ ఎంతలోపు ఉండాలి?`,
        teLatin: `Tappakunda! **${s('item')}** chustunnanu. Mee budget entha?`,
        urNative: `جی ضرور! **${s('item')}** دیکھ رہا ہوں۔ آپ کا بجٹ کتنا ہے؟`,
        urLatin: `Jee zaroor! **${s('item')}** dekh raha hoon. Aapka budget kitna hai?`,
        taNative: `கண்டிப்பாக! **${s('item')}** பார்க்கிறேன். உங்கள் பட்ஜெட் எவ்வளவு?`,
        taLatin: `Kandippaga! **${s('item')}** paarkkiren. Ungal budget evvalavu?`,
        bnNative: `অবশ্যই! **${s('item')}** খুঁজছি। আপনার বাজেট কত টাকার মধ্যে হলে ভালো হয়?`,
        bnLatin: `Oboshshoi! **${s('item')}** dekhchi. Apnar budget koto takar moddhe?`,
      });
    case 'unsupported_dish_with_alt':
      return pick(info, {
        en: `We don't have **${s('requested')}** on the menu in **${s('city')}** right now — would you like safe **${s('alt')}** dishes instead (for example: ${s('examples')})? Tell me your budget or pick one!`,
        hinglish: `Abhi **${s('city')}** ke menu mein exact **${s('requested')}** nahi hai — kya main iski jagah safe **${s('alt')}** dishes dikhaoon (jaise ${s('examples')})? Budget ya choice bataiye!`,
        hiNative: `अभी **${s('city')}** के मेन्यू में **${s('requested')}** उपलब्ध नहीं है — क्या आप इसकी जगह **${s('alt')}** डिशेज़ पसंद करेंगे (जैसे ${s('examples')})?`,
        mrNative: `सध्या **${s('city')}** मधील मेनूमध्ये **${s('requested')}** उपलब्ध नाही — त्याऐवजी **${s('alt')}** पदार्थ पाहूया का (उदा. ${s('examples')})?`,
        mrLatin: `Sadhya **${s('city')}** madhe **${s('requested')}** nahiye — tyayivaji **${s('alt')}** dishes baghaychya ka (${s('examples')})?`,
        knNative: `ಪ್ರಸ್ತುತ **${s('city')}** ಮೆನುವಿನಲ್ಲಿ **${s('requested')}** ಲಭ್ಯವಿಲ್ಲ — ಅದರ ಬದಲು **${s('alt')}** ಖಾದ್ಯಗಳನ್ನು ತೋರಿಸಲೇ (ಉದಾ: ${s('examples')})?`,
        knLatin: `Eeega **${s('city')}** menu nalli **${s('requested')}** illa — badalige **${s('alt')}** dishes torisala (${s('examples')})?`,
        teNative: `ప్రస్తుతం **${s('city')}** మెనూలో **${s('requested')}** లేదు — బదులుగా **${s('alt')}** వంటకాలు చూపించమంటారా (ఉదా: ${s('examples')})?`,
        teLatin: `Prastutam **${s('city')}** menu lo **${s('requested')}** ledu — baduluga **${s('alt')}** dishes chupinchana (${s('examples')})?`,
        urNative: `فی الحال **${s('city')}** کے مینو میں **${s('requested')}** دستیاب نہیں ہے — کیا اس کے بجائے **${s('alt')}** ڈشز دکھاؤں (مثلاً ${s('examples')})؟`,
        urLatin: `Filhaal **${s('city')}** ke menu mein **${s('requested')}** nahi hai — kya iske bajaye **${s('alt')}** dishes dikhaoon (${s('examples')})?`,
        taNative: `தற்போது **${s('city')}** மெனுவில் **${s('requested')}** இல்லை — அதற்கு பதிலாக **${s('alt')}** உணவுகளைக் காட்டட்டுமா (எ.கா: ${s('examples')})?`,
        taLatin: `Ippothu **${s('city')}** menuvil **${s('requested')}** illai — atharku bathilaga **${s('alt')}** unavugal kaattattuma (${s('examples')})?`,
        bnNative: `এই মুহূর্তে **${s('city')}** মেনুতে **${s('requested')}** নেই — তার বদলে কি নিরাপদ **${s('alt')}** পদ দেখাব (যেমন ${s('examples')})?`,
        bnLatin: `Ei muhurte **${s('city')}** menute **${s('requested')}** nei — tar bodole ki safe **${s('alt')}** dishes dekhabo (${s('examples')})?`,
      });
    case 'updated_spice':
      return pick(info, {
        en: `Sure — updated your preference to **${s('spice')}**${s('priceNote')}!`,
        hinglish: `Bilkul — maine aapki preference **${s('spice')}**${s('priceNote')} par update kar di hai!`,
        hiNative: `जी ज़रूर — मैंने आपकी पसंद **${s('spice')}**${s('priceNote')} के अनुसार अपडेट कर दी है!`,
        mrNative: `नक्कीच — तुमची पसंती **${s('spice')}**${s('priceNote')} नुसार अपडेट केली आहे!`,
        mrLatin: `Nakki — tumchi preference **${s('spice')}**${s('priceNote')} sathi update keli aahe!`,
        knNative: `ಖಂಡಿತ — ನಿಮ್ಮ ಆಯ್ಕೆಯನ್ನು **${s('spice')}**${s('priceNote')} ಗೆ ಬದಲಾಯಿಸಿದ್ದೇನೆ!`,
        teNative: `తప్పకుండా — మీ ఎంపికను **${s('spice')}**${s('priceNote')} కు మార్చాను!`,
        urNative: `جی بالکل — آپ کی پسند **${s('spice')}**${s('priceNote')} کے مطابق اپڈیٹ کر دی ہے!`,
        taNative: `நிச்சயமாக — உங்கள் விருப்பத்தை **${s('spice')}**${s('priceNote')} ஆக மாற்றியுள்ளேன்!`,
        bnNative: `অবশ্যই — আপনার পছন্দ **${s('spice')}**${s('priceNote')} অনুযায়ী আপডেট করেছি!`,
      });
    case 'ask_clarify':
      return pick(info, {
        en: `I'd love to help you! Could you tell me a bit more clearly what you're looking for — are you asking a question or craving something specific like **spicy food**, **biryani**, **South Indian**, or **dessert**?`,
        hinglish: `Main aapki poori help karna chahta hoon! Thoda clear batayenge — kya aap kuch poochna chahte hain ya kuch order karna hai (jaise **biryani**, **South Indian**, ya **dessert**)?`,
        hiNative: `मैं आपकी पूरी मदद करना चाहता हूँ! कृपया थोड़ा स्पष्ट बताएं — क्या आप कोई सवाल पूछना चाहते हैं या कुछ ऑर्डर करना चाहते हैं?`,
        mrNative: `मी तुम्हाला नक्की मदत करेन! जरा स्पष्ट सांगाल का — तुम्हाला काही विचारायचं आहे की काहीतरी खायला ऑर्डर करायचं आहे?`,
        knNative: `ನಾನು ನಿಮಗೆ ಸಹಾಯ ಮಾಡಲು ಸಿದ್ಧನಿದ್ದೇನೆ! ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ — ನಿಮಗೆ ಮಾಹಿತಿ ಬೇಕೇ ಅಥವಾ ಆಹಾರ ಆರ್ಡರ್ ಮಾಡಬೇಕೇ?`,
        teNative: `నేను మీకు సహాయం చేయడానికి సిద్ధంగా ఉన్నాను! దయచేసి కొంచెం స్పష్టంగా చెప్పండి — మీకు సమాచారం కావాలా లేక ఆహారం ఆర్డర్ చేయాలా?`,
        urNative: `میں آپ کی مدد کے لیے حاضر ہوں! براہِ کرم تھوڑا واضح بتائیں کہ آپ کوئی سوال پوچھ رہے ہیں یا کھانا آرڈر کرنا چاہتے ہیں؟`,
        taNative: `உங்களுக்கு உதவத் தயாராக இருக்கிறேன்! தயவுசெய்து சற்று தெளிவாகச் சொல்லுங்கள் — ஏதேனும் கேள்வியா அல்லது உணவு ஆர்டர் செய்ய வேண்டுமா?`,
        bnNative: `আমি আপনাকে সাহায্য করতে চাই! একটু পরিষ্কার করে বলবেন কি — আপনি কি কোনো প্রশ্ন করছেন নাকি খাবার অর্ডার করতে চান?`,
      });
    default:
      return pick(info, {
        en: `I checked our **${s('city')}** menu, and nothing safe matched **${s('item')}** right now. Want to try another dish, relax a filter, or search across another city?`,
        hinglish: `Maine **${s('city')}** ka menu check kiya, par abhi **${s('item')}** se match karti koi safe dish nahi mili. Koi doosri dish ya alag filter try karein?`,
        hiNative: `मैंने **${s('city')}** का मेन्यू देखा, लेकिन अभी **${s('item')}** से मेल खाती कोई सुरक्षित डिश नहीं मिली। क्या आप कोई दूसरी डिश या बजट देखना चाहेंगे?`,
        mrNative: `मी **${s('city')}** चा मेनू तपासला, पण सध्या **${s('item')}** शी जुळणारा पदार्थ उपलब्ध नाही. दुसरा पर्याय पाहूया का?`,
        knNative: `**${s('city')}** ಮೆನುವಿನಲ್ಲಿ **${s('item')}** ಗೆ ಹೊಂದುವ ಸುರಕ್ಷಿತ ಖಾದ್ಯ ಸದ್ಯಕ್ಕೆ ಸಿಗಲಿಲ್ಲ. ಬೇರೆ ಖಾದ್ಯವನ್ನು ಹುಡುಕಲೇ?`,
        teNative: `**${s('city')}** మెనూలో **${s('item')}** కు సరిపోయే వంటకం ప్రస్తుతం దొరకలేదు. వేరేది ప్రయత్నించమంటారా?`,
        urNative: `میں نے **${s('city')}** کا مینو چیک کیا، مگر فی الحال **${s('item')}** سے مطابقت رکھنے والی کوئی محفوظ ڈش نہیں ملی۔ کوئی اور آپشن دیکھیں؟`,
        taNative: `**${s('city')}** மெனுவில் **${s('item')}** க்கு பொருத்தமான உணவு தற்போது இல்லை. வேறு உணவைத் தேடலாமா?`,
        bnNative: `**${s('city')}** মেনুতে **${s('item')}** এর সাথে মেলে এমন কোনো নিরাপদ খাবার এখন পাওয়া যায়নি। অন্য কিছু দেখব কি?`,
      });
  }
}

const CULINARY_INGREDIENTS_GUIDE: Array<{
  re: RegExp;
  dishTitle: string;
  ingredients: string;
  nutrition: string;
}> = [
  {
    re: /\b(paneer butter masala|butter masala)\b/i,
    dishTitle: 'Paneer Butter Masala',
    ingredients: 'soft cottage cheese (paneer) cubes, ripe tomato puree, butter, fresh cream, cashews (sometimes used for richness), ginger-garlic, Kashmiri red chilli, garam masala, and kasuri methi (dried fenugreek leaves)',
    nutrition: 'rich in protein (~14–18g per serving) and calcium, moderately high in calories (~360–440 kcal) due to butter and cream',
  },
  {
    re: /\b(paneer|panir)\b/i,
    dishTitle: 'Paneer Dishes / Paneer Pizza',
    ingredients: 'fresh cottage cheese (paneer), aromatic Indian spices (turmeric, coriander, cumin, garam masala), tomatoes/onions (omitted in Jain variants), bell peppers, and dairy/ghee',
    nutrition: 'a strong vegetarian protein source (~16–20g protein per serving) containing dairy',
  },
  {
    re: /\b(masala dosa|dosa)\b/i,
    dishTitle: 'Masala Dosa',
    ingredients: 'fermented rice and urad dal (black gram) crispy crepe filled with spiced boiled potatoes, onions, mustard seeds, curry leaves, turmeric, and served with coconut chutney & lentil sambar',
    nutrition: 'naturally probiotic from fermentation, light on fats (~280–360 kcal), mainly complex carbohydrates + plant protein',
  },
  {
    re: /\b(biryani)\b/i,
    dishTitle: 'Biryani',
    ingredients: 'long-grain basmati rice layered with marinated vegetables, paneer, egg, or chicken, saffron, mint, cilantro, caramelized onions, cardamom, cloves, cinnamon, and ghee',
    nutrition: 'balanced energy meal (~420–620 kcal per bowl) combining fragrant carbs, spices, and protein',
  },
  {
    re: /\b(idli|sambar)\b/i,
    dishTitle: 'Idli Sambar',
    ingredients: 'steamed fermented rice & urad dal cakes served with pigeon-pea lentil stew cooked with tamarind, tomatoes, curry leaves, and mustard tempering',
    nutrition: 'steamed, low-oil, easily digestible (~220–280 kcal for a plate)',
  },
  {
    re: /\b(gulab jamun|jamun)\b/i,
    dishTitle: 'Gulab Jamun',
    ingredients: 'milk solids (khoya/mawa), refined flour, green cardamom, fried golden and soaked in rose-flavored sugar syrup',
    nutrition: 'traditional sweet dessert (~260–340 kcal per 2 pieces); contains dairy and gluten',
  },
  {
    re: /\b(dal makhani|dal)\b/i,
    dishTitle: 'Dal Makhani',
    ingredients: 'slow-simmered black urad lentils, red kidney beans (rajma), tomato puree, butter, cream, ginger, and mild spices',
    nutrition: 'high in plant fiber and iron (~320–400 kcal per bowl)',
  },
];

function lookupDishFactsInDb(
  db: DatabaseSync,
  dishHint: string,
  user: UserProfile,
): { name: string; price: number; spiceLevel: number; allergens: string[]; vegType: string; jainFriendly: boolean; restaurantName: string } | null {
  const token = dishHint.trim().toLowerCase().split(/\s+/).filter((t) => t.length >= 3)[0];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT d.name, d.price, d.spice_level, d.allergens_json, d.veg_type, d.jain_friendly, r.name AS r_name
       FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id
       WHERE LOWER(d.name) LIKE ? AND LOWER(r.city) = LOWER(?) AND r.is_open = 1
       ORDER BY d.rating DESC LIMIT 1`,
    )
    .get(`%${token}%`, user.city) as
    | {
        name: string;
        price: number;
        spice_level: number;
        allergens_json: string;
        veg_type: string;
        jain_friendly: number;
        r_name: string;
      }
    | undefined;
  if (!row) return null;
  return {
    name: row.name,
    price: row.price,
    spiceLevel: row.spice_level,
    allergens: JSON.parse(row.allergens_json || '[]') as string[],
    vegType: row.veg_type,
    jainFriendly: row.jain_friendly === 1,
    restaurantName: row.r_name,
  };
}

export function classifyAndRespondConversational(
  rawMessage: string,
  info: DetectedLanguageInfo,
  user: UserProfile,
  memory: ActiveSearchMemory | undefined,
  db: DatabaseSync,
): ConversationalResult | null {
  const text = rawMessage.trim();
  const lower = text.toLowerCase();

  // Never hijack explicit cart/order/checkout/track/search commands or numbered picks
  if (
    /^\s*#?\d{1,2}\s*$/.test(lower) ||
    /\b(add[_\s]+to[_\s]+cart|add[_\s]+cart|view[_\s]+cart|preview[_\s]+cart|preview[_\s]+order|checkout|place\s+order|track\s+order|cancel\s+order|search[_\s]+restaurants?|get[_\s]+menu)\b/i.test(lower)
  ) {
    return null;
  }

  // 1. Greetings (EN + all 8 languages + Romanized/Hinglish)
  if (
    /^(?:hi+|hello+|hey+|good\s+(?:morning|afternoon|evening)|namaste|namaskar|namaskara|namaskaram|nomoshkar|vanakkam|assalam(?:\s*o)?\s*alaikum|salam|adaab|kaise ho(?:\s+aap)?|kya haal hai|kasa ahes|kemon acho|hegiddira|ela unnaru|eppadi irukkeenga|नमस्ते|नमस्कार|हॅलो|ಹಲೋ|ನಮಸ್ಕಾರ|హలో|నమస్కారం|வணக்கம்|ஹலோ|নমস্কার|হ্যালো|السلام علیکم|آداب|ہیلو)[!.,?\s🙏😊]*$/iu.test(
      text,
    )
  ) {
    const reply = pick(info, {
      en: `Hi ${user.name.split(' ')[0]}! How are you doing today? Ask me anything — from food ingredients & recommendations to placing an order in ${user.city}.`,
      hinglish: `Namaste! Main bilkul theek hoon, aap kaise hain? Main aapki kya help kar sakta hoon?`,
      hiNative: `नमस्ते ${user.name.split(' ')[0]}! मैं बिल्कुल ठीक हूँ, आप कैसे हैं? आज मैं आपकी क्या मदद कर सकता हूँ?`,
      mrNative: `नमस्कार! मी मजेत आहे, तुम्ही कसे आहात? आज मी तुम्हाला कशी मदत करू शकतो?`,
      mrLatin: `Namaskar! Mi majet aahe, tumhi kase aahat? Aaj mi tumhala kashi madat karu?`,
      knNative: `ನಮಸ್ಕಾರ! ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ನೀವು ಹೇಗಿದ್ದೀರಿ? ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`,
      knLatin: `Namaskara! Naanu chennagiddene, neevu hegiddira? Naanu nimage yaava reeti sahaya maadali?`,
      teNative: `నమస్కారం! నేను బాగున్నాను, మీరు ఎలా ఉన్నారు? ఈ రోజు నేను మీకు ఎలా సహాయం చేయగలను?`,
      teLatin: `Namaskaram! Nenu baagunnanu, meeru ela unnaru? Ee roju nenu meeku ela sahayam cheyali?`,
      urNative: `وعلیکم السلام! میں بالکل ٹھیک ہوں، آپ کیسے ہیں؟ آج میں آپ کی کیا مدد کر سکتا ہوں؟`,
      urLatin: `Walaikum Assalam! Main bilkul theek hoon, aap kaise hain? Aaj main aapki kya madad kar sakta hoon?`,
      taNative: `வணக்கம்! நான் நலமாக இருக்கிறேன், நீங்கள் எப்படி இருக்கிறீர்கள்? இன்று நான் உங்களுக்கு என்ன உதவி செய்யட்டும்?`,
      taLatin: `Vanakkam! Naan nallaa irukken, neenga eppadi irukkeenga? Inru ungalukku enna udhavi seyyattum?`,
      bnNative: `নমস্কার! আমি ভালো আছি, আপনি কেমন আছেন? আজ আপনাকে কীভাবে সাহায্য করতে পারি?`,
      bnLatin: `Nomoshkar! Aami bhalo achi, apni kemon achen? Aaj apnake ki bhabe shahajjo korte pari?`,
    });
    return { intent: 'greeting', reply, askedClarifyingQuestion: true };
  }

  // 2. Goodbyes
  if (
    /^(?:bye+|good\s*bye|see you|take care|good\s*night|tata|alvida|phir milenge|khuda hafiz|allah hafiz|निघतो|पुन्हा भेटू|बाय|अलविदा|ख़ुदा हाफ़िज़|ಬರುತ್ತೇನೆ|మళ్ళీ కలుద్దాం|போய் வருகிறேன்|আসি|বিদায়|خدا حافظ|اللہ حافظ)[!.,?\s]*$/iu.test(
      text,
    )
  ) {
    const reply = pick(info, {
      en: `Goodbye ${user.name.split(' ')[0]}! Take care — whenever you're hungry or want to chat, I'm right here.`,
      hinglish: `Alvida! Apna khayal rakhiyega — jab bhi bhookh lage ya baat karni ho, bas yaad kar lena!`,
      hiNative: `अलविदा! अपना ख्याल रखिएगा — जब भी कुछ खाने का मन हो या मदद चाहिए, मैं यहीं हूँ।`,
      mrNative: `पुन्हा भेटू! स्वतःची काळजी घ्या — भूक लागली की कधीही आवाज द्या.`,
      mrLatin: `Punha bhetu! Kalji ghya — kahi madat lagli ki nakki sanga.`,
      knNative: `ಮತ್ತೆ ಸಿಗೋಣ! ನಿಮ್ಮ ಆರೋಗ್ಯದ ಕಡೆ ಗಮನವಿಡಿ — ಹಸಿವಾದಾಗ ಯಾವಾಗ ಬೇಕಾದರೂ ಕರೆಯಿರಿ.`,
      teNative: `మళ్ళీ కలుద్దాం! జాగ్రత్తగా ఉండండి — ఎప్పుడు ఆకలి వేసినా నన్ను పిలవండి.`,
      urNative: `اللہ حافظ! اپنا خیال رکھیے گا — جب بھی بھوک لگے یا کوئی سوال ہو، میں یہاں موجود ہوں۔`,
      urLatin: `Allah Hafiz! Apna khayal rakhiyega — jab bhi zaroorat ho main haazir hoon.`,
      taNative: `மீண்டும் சந்திப்போம்! கவனமாக இருங்கள் — எப்போது பசித்தாலும் என்னைக் கேளுங்கள்.`,
      bnNative: `বিদায়! ভালো থাকবেন — আবার যখনই খিদে পাবে বা কথা বলতে চাইবেন, আমি আছি।`,
      bnLatin: `Biday! Bhalo thakben — abar jokhon khide pabe ami ekhanei achi.`,
    });
    return { intent: 'goodbye', reply };
  }

  // 3. Thanks
  if (
    /^(?:thanks|thank you|thx|tysm|shukriya|dhanyawad|dhanyavaad|dhonnobad|nandri|dhanyavaadagalu|aabhar|धन्यवाद|आभार|शुक्रिया|ಧನ್ಯವಾದಗಳು|ధన్యవాదాలు|நன்றி|ধন্যবাদ|شکریہ|مہربانی)[!.,?\s🙏]*$/iu.test(
      text,
    )
  ) {
    const reply = pick(info, {
      en: `You're very welcome! Let me know if there's anything else I can help with.`,
      hinglish: `Arre koi baat nahi, welcome! Aur kuch poochna ya order karna ho toh bataiye.`,
      hiNative: `आपका स्वागत है! अगर और किसी चीज़ में मदद चाहिए तो बेझिझक बताइए।`,
      mrNative: `तुमचे स्वागत आहे! अजून काही मदत हवी असेल तर नक्की सांगा.`,
      mrLatin: `Swagat aahe! Ajun kahi madat havi aslyas nakki sanga.`,
      knNative: `ಸ್ವಾಗತ! ನಿಮಗೆ ಇನ್ನೇನಾದರೂ ಸಹಾಯ ಬೇಕಿದ್ದರೆ ಕೇಳಿ.`,
      teNative: `మీకు స్వాగతం! ఇంకేదైనా సహాయం కావాలంటే చెప్పండి.`,
      urNative: `بہت شکریہ! کوئی اور خدمت درکار ہو تو ضرور بتائیے۔`,
      urLatin: `Koi baat nahi! Aur koi madad chahiye toh zaroor batayein.`,
      taNative: `நன்றி! வேறு ஏதேனும் உதவி வேண்டுமென்றால் கேளுங்கள்.`,
      bnNative: `স্বাগতম! আর কোনো সাহায্য লাগলে নির্দ্বিধায় জানাবেন।`,
      bnLatin: `Shwagotom! Aar kono shahajjo lagle bolben.`,
    });
    return { intent: 'thanks', reply };
  }

  // 4. Jokes
  if (/\b(joke|funny|make me laugh|chutkula|vinod|hasao|lateefa|latifa)\b|चुटकुला|विनोद|ಜೋಕ್|ಚಟಾಕಿ|జోక్|ஜோக்|জোক|কৌতুক|لطیفہ/iu.test(text)) {
    const reply = pick(info, {
      en: `Why did the samosa refuse to play hide-and-seek? Because it kept getting *chutney*-ed every time it stepped out! 😄 Want another one or feeling hungry yet?`,
      hinglish: `Ek funny food joke suno: Biryani ne Raita se kya kaha? "Tumhare bina meri zindagi thodi dry lagti hai!" 😄 Aur koi joke sunoge ya kuch chatpata order karein?`,
      hiNative: `एक मज़ेदार चुटकुला सुनो: समोसे ने जलेबी से कहा — "तुम इतनी टेढ़ी-मेढ़ी क्यों हो?" जलेबी बोली — "ताकि सीधा वाला इंसान भी मुझे देखकर मुस्कुरा दे!" 😄`,
      mrNative: `एक मजेशीर विनोद ऐका: मिसळने पावभाजीला विचारलं, "तू नेहमी इतकी फेमस का?" पावभाजी म्हणाली, "कारण बटर लावण्यात मी कधीच कंजुषी करत नाही!" 😄`,
      knNative: `ಒಂದು ತಮಾಷೆಯ ಜೋಕ್ ಕೇಳಿ: ಮಸಾಲೆ ದೋಸೆ ಚಟ್ನಿಗೆ ಕೇಳಿತು — "ನೀನು ಯಾಕೆ ಯಾವಾಗಲೂ ನನ್ನ ಪಕ್ಕದಲ್ಲೇ ಇರ್ತೀಯಾ?" ಚಟ್ನಿ ಹೇಳಿತು — "ನಿನ್ನ ಕ್ರಿಸ್ಪಿನೆಸ್‌ಗೆ ನನ್ನ ರುಚಿ ಸೇರಿದ್ರೇನೆ ಮಜಾ!" 😄`,
      teNative: `ఒక సరదా జోక్: బిర్యానీ మిర్చి కసాలతో అంది — "నువ్వు లేకపోతే నాకు అంత కిక్ ఉండదు!" 😄 ఇంకొకటి చెప్పనా లేదా ఏదైనా తింటారా?`,
      urNative: `ایک مزیدار لطیفہ سنیں: بریانی نے رائتے سے کہا — "تمہارے بغیر میری محفل ادھوری لگتی ہے!" 😄 کیا ایک اور سنیں گے یا کچھ کھانے کا ارادہ ہے؟`,
      taNative: `ஒரு நகைச்சுவை கேளுங்கள்: இட்லி சாம்பாரிடம் கேட்டது — "நீ ஏன் எப்போதும் சூடாக இருக்கிறாய்?" சாம்பார் சொன்னது — "அப்போதான் உன் சுவை இன்னும் கூடும்!" 😄`,
      bnNative: `একটা মজার জোক শুনুন: বিরিয়ানি বোরহানিকে বলল — "তুমি না থাকলে আমার আড্ডা জমে না!" 😄 আর একটা শুনবেন নাকি কিছু খাবেন?`,
    });
    return { intent: 'joke', reply };
  }

  // 5. Complaints / Support issue
  if (
    /\b(complaint|complain|cold food|arrived cold|delivered cold|wrong item|missing item|late delivery|too late|worst|terrible|bad experience|refund|issue with my order)\b|\b(?:food|order|delivery|meal|item).{0,20}\b(?:cold|stale|late|missing|wrong|damaged|spilled|burnt|bad)\b|शिकायत|ठंडा|देरी|तक्रार|थंड|ದೂರು|ತಡ|ఫిర్యాదు|ఆలస్యం|புகார்|தாமதம்|অভিযোগ|দেরি|شکایت|ٹھنڈا/iu.test(
      text,
    )
  ) {
    const reply = pick(info, {
      en: `I'm really sorry about that experience! If this is about an active or recent order, share your order ID (or say **"track"** / **"cancel"**) so I can check live status or help cancel before dispatch. For billing/refund assistance, you can also check **Settings & Support** in your menu.`,
      hinglish: `Is pareshani ke liye sach mein maafi chahta hoon! Agar yeh aapke kisi recent order se juda hai toh mujhe order ID batayein ya **"track"** / **"cancel"** likhein — main turant status check kar deta hoon.`,
      hiNative: `आपको हुई असुविधा के लिए मुझे सचमुच खेद है! अगर यह किसी ऑर्डर से जुड़ा है तो कृपया ऑर्डर ID बताएं या **"track"** / **"cancel"** लिखें — मैं तुरंत जांच करूँगा।`,
      mrNative: `तुम्हाला झालेल्या त्रासाबद्दल मनापासून दिलगीर आहोत! जर ही तक्रार ऑर्डरबद्दल असेल तर कृपया ऑर्डर ID सांगा किंवा **"track"** म्हणा — मी लगेच तपासतो.`,
      knNative: `ಈ ಅನಾನುಕೂಲಕ್ಕಾಗಿ ನಿಜಕ್ಕೂ ಕ್ಷಮೆಯಾಚಿಸುತ್ತೇನೆ! ಇದು ಆರ್ಡರ್‌ಗೆ ಸಂಬಂಧಿಸಿದ್ದರೆ ದಯವಿಟ್ಟು ಆರ್ಡರ್ ID ನೀಡಿ ಅಥವಾ **"track"** ಎಂದು ಹೇಳಿ.`,
      teNative: `మీకు కలిగిన అసౌకర్యానికి నిజంగా చింతిస్తున్నాను! ఇది ఆర్డర్‌కు సంబంధించినదైతే దయచేసి ఆర్డర్ ID చెప్పండి లేదా **"track"** అని రాయండి.`,
      urNative: `آپ کو ہونے والی تکلیف کے لیے واقعی معذرت خواہ ہوں! اگر یہ کسی حالیہ آرڈر کے بارے میں ہے تو آرڈر ID بتائیں یا **"track"** / **"cancel"** لکھیں تاکہ میں فوراً دیکھ سکوں۔`,
      taNative: `உங்களுக்கு ஏற்பட்ட சிரமத்திற்கு மிகவும் வருந்துகிறேன்! இது சமீபத்திய ஆர்டர் பற்றியதாக இருந்தால் ஆர்டர் ID சொல்லுங்கள் அல்லது **"track"** என்று அனுப்புங்கள்.`,
      bnNative: `এই অসুবিধার জন্য আমি সত্যিই দুঃখিত! এটি যদি কোনো অর্ডার নিয়ে হয়, অনুগ্রহ করে অর্ডার ID দিন বা **"track"** লিখুন — আমি এখনই দেখছি।`,
    });
    return { intent: 'complaint', reply };
  }

  // 6. Food ingredients / nutrition / explanation questions (NEVER auto-add to cart!)
  if (
    /\b(ingredient|ingredients|nutrition|calories|protein|recipe|how is .* made|what is inside|what'?s in|explain|meaning of|what does .* mean|jain food|allergen info|samjhao|kya hota|kay asta)\b|सामग्री|पोषण|कैसे बनता|घटक|पौष्टिक|పదార్థాలు|பொருட்கள்|উপাদান|اجزاء/iu.test(
      text,
    )
  ) {
    const contextDish =
      memory?.lastDishReferenced ??
      memory?.requestedLabel ??
      user.city;
    const matchGuide =
      CULINARY_INGREDIENTS_GUIDE.find((g) => g.re.test(text)) ??
      CULINARY_INGREDIENTS_GUIDE.find((g) => g.re.test(contextDish));
    const dbFact =
      lookupDishFactsInDb(db, text, user) ??
      (memory?.lastDishReferenced ? lookupDishFactsInDb(db, memory.lastDishReferenced, user) : null);

    const dishTitle = dbFact?.name ?? matchGuide?.dishTitle ?? (memory?.lastDishReferenced || 'that dish');
    const ingDesc = matchGuide?.ingredients ?? 'fresh regional spices, aromatics, herbs, and pantry staples';
    const nutDesc = matchGuide?.nutrition ?? 'balanced spice and calories depending on portion size';
    const dbNote = dbFact
      ? ` On Twiggy's menu at **${dbFact.restaurantName}**, **${dbFact.name}** is **₹${dbFact.price}** (${dbFact.vegType}${dbFact.jainFriendly ? ', Jain-friendly' : ''}, spice ${dbFact.spiceLevel}/5, allergens: ${dbFact.allergens.length ? dbFact.allergens.join(', ') : 'none'}).`
      : '';

    const reply = pick(info, {
      en: `Of course! **${dishTitle}** is typically prepared with ${ingDesc}. Nutritionally, it's ${nutDesc}.${dbNote} Would you like me to check more dishes or help with an order?`,
      hinglish: `Zaroor! **${dishTitle}** mein aam taur par ${ingDesc} hota hai. Nutrition ke hisab se yeh ${nutDesc}.${dbNote} Aur kuch jaanna hai ya isse search karoon?`,
      hiNative: `बिल्कुल! **${dishTitle}** में मुख्य रूप से ${ingDesc} शामिल होते हैं (${nutDesc})।${dbNote} क्या आप इसके बारे में और जानना चाहेंगे?`,
      mrNative: `नक्कीच! **${dishTitle}** मध्ये सामान्यतः ${ingDesc} असतात.${dbNote} आणखी काही माहिती हवी आहे का?`,
      knNative: `ಖಂಡಿತ! **${dishTitle}** ತಯಾರಿಸಲು ಸಾಮಾನ್ಯವಾಗಿ ${ingDesc} ಬಳಸುತ್ತಾರೆ.${dbNote} ಇದರ ಬಗ್ಗೆ ಇನ್ನೇನಾದರೂ ತಿಳಿಯಬೇಕೇ?`,
      teNative: `తప్పకుండా! **${dishTitle}** లో సాధారణంగా ${ingDesc} వాడతారు.${dbNote} దీని గురించి ఇంకేమైనా తెలుసుకోవాలా?`,
      urNative: `جی ضرور! **${dishTitle}** میں عموماً ${ingDesc} شامل ہوتے ہیں۔${dbNote} کیا آپ اس کے بارے میں مزید جاننا چاہیں گے؟`,
      taNative: `கண்டிப்பாக! **${dishTitle}** பொதுவாக ${ingDesc} சேர்த்து தயாரிக்கப்படுகிறது.${dbNote} மேலும் ஏதேனும் தெரிந்து கொள்ள வேண்டுமா?`,
      bnNative: `অবশ্যই! **${dishTitle}** সাধারণত ${ingDesc} দিয়ে তৈরি হয়।${dbNote} আরও কিছু জানতে চান নাকি অর্ডার করবেন?`,
    });
    return { intent: 'food_info', reply, referencedDish: dishTitle };
  }

  // 7. App / Delivery / Help / Capabilities questions
  if (
    /\b(help me|how does this work|what can you do|delivery fee|delivery charge|gst|how long does delivery|how do i order|can i trust|madad|sahayata|kaam kaise)\b|मदद|सहायता|कैसे ऑर्डर|डिलीवरी शुल्क|ಸಹಾಯ|సహాయం|உதவி|সাহায্য|مدد/iu.test(
      text,
    )
  ) {
    const dietLabel = getDietLabel(user.diet);
    const reply = pick(info, {
      en: `I'm Twiggy Genie! I can chat naturally in **8 Indian languages + Hinglish**, explain dishes & ingredients, recommend safe options tailored to your **${dietLabel}** profile (Budget ₹${user.budget}${user.allergens.length ? `, excluding ${user.allergens.join(', ')}` : ''}), manage your live cart, preview exact bills (₹25+ distance delivery fee & 5% GST), and track simulated deliveries. What would you like to talk about or order?`,
      hinglish: `Main Twiggy Genie hoon! Main **8 bhashaon + Hinglish** mein baat kar sakta hoon, dishes ke ingredients samjha sakta hoon, aapke **${dietLabel}** aur allergen rules ke hisab se safe khana search kar sakta hoon, aur order track bhi kar sakta hoon. Boliye kya madad karoon?`,
      hiNative: `मैं Twiggy Genie हूँ! मैं **8 भाषाओं और हिंग्लिश** में बात कर सकता हूँ, व्यंजनों की सामग्री बता सकता हूँ, आपके **${dietLabel}** व एलर्जी नियमों के अनुसार सुरक्षित खाना ढूँढ सकता हूँ और ऑर्डर ट्रैक कर सकता हूँ। बताइए क्या मदद करूँ?`,
      mrNative: `मी Twiggy Genie आहे! मी **8 भाषा आणि हिंग्लिश** मध्ये संवाद साधू शकतो, पदार्थांची माहिती देऊ शकतो आणि तुमच्या **${dietLabel}** नियमांनुसार सुरक्षित जेवण शोधून ऑर्डर करू शकतो.`,
      knNative: `ನಾನು Twiggy Genie! ನಾನು **8 ಭಾಷೆಗಳು ಮತ್ತು ಹಿಂಗ್ಲಿಷ್** ನಲ್ಲಿ ಮಾತನಾಡಬಲ್ಲೆ, ಆಹಾರದ ವಿವರಗಳನ್ನು ನೀಡಬಲ್ಲೆ ಮತ್ತು ನಿಮ್ಮ **${dietLabel}** ನಿಯಮಗಳಂತೆ ಸುರಕ್ಷಿತ ಆಹಾರವನ್ನು ಆರ್ಡರ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.`,
      teNative: `నేను Twiggy Genie! నేను **8 భాషలు మరియు హింగ్లిష్** లో మాట్లాడగలను, వంటకాల వివరాలు చెప్పగలను మరియు మీ **${dietLabel}** నియమాలకు అనుగుణంగా ఆహారం ఆర్డర్ చేయడంలో సహాయపడగలను.`,
      urNative: `میں Twiggy Genie ہوں! میں **8 زبانوں اور ہنگلش** میں گفتگو کر سکتا ہوں، کھانوں کے اجزاء سمجھا سکتا ہوں، اور آپ کے **${dietLabel}** اور الرجی اصولوں کے مطابق محفوظ کھانا آرڈر کروا سکتا ہوں۔`,
      taNative: `நான் Twiggy Genie! நான் **8 மொழிகள் மற்றும் ஹிங்கிலிஷ்** ஆகியவற்றில் பேசவும், உணவுகளின் விவரங்களை விளக்கவும், உங்கள் **${dietLabel}** விதிகளின்படி ஆர்டர் செய்யவும் உதவுவேன்.`,
      bnNative: `আমি Twiggy Genie! আমি **৮টি ভাষা ও হিংলিশে** কথা বলতে পারি, খাবারের উপাদান ব্যাখ্যা করতে পারি এবং আপনার **${dietLabel}** ও অ্যালার্জি নিয়ম মেনে নিরাপদ খাবার অর্ডার করতে সাহায্য করতে পারি।`,
    });
    return { intent: 'help_support', reply };
  }

  // 8. General conversation / Unrelated general questions ("who are you", "how are you", "capital of india", etc.)
  if (
    /\b(who are you|what is your name|how are you|capital of india|meaning of life|who won|tell me a fact|random fact|recommend a movie|recommend a book|what is ai|are you human|are you a robot|aap kaun|tum kaun|kya haal)\b/i.test(
      lower,
    )
  ) {
    let reply = '';
    if (/capital of india/i.test(lower)) {
      reply = pick(info, {
        en: `The capital of India is **New Delhi**! Let me know if you'd like to explore Delhi restaurants or ask anything else.`,
        hinglish: `India ki capital **New Delhi** hai! Kuch aur poochna hai ya Delhi ka kuch khaana try karein?`,
        hiNative: `भारत की राजधानी **नई दिल्ली** है! कोई और सवाल पूछना है या मैं किसी और चीज़ में मदद करूँ?`,
      });
    } else if (/how are you|kya haal/i.test(lower)) {
      reply = pick(info, {
        en: `I'm doing great, thanks for asking ${user.name.split(' ')[0]}! How is your day going?`,
        hinglish: `Main ekdum badhiya hoon! Aapka din kaisa ja raha hai?`,
        hiNative: `मैं बिल्कुल बढ़िया हूँ, पूछने के लिए शुक्रिया! आपका दिन कैसा जा रहा है?`,
      });
    } else {
      reply = pick(info, {
        en: `I'm **Twiggy Genie** — an AI food & conversation assistant operating across 6 Indian cities (${user.city} is active on your profile). We can chat casually, discuss ingredients & nutrition, or safely order food through MCP whenever you feel like eating!`,
        hinglish: `Main **Twiggy Genie** hoon — aapka AI assistant! Hum casual baat kar sakte hain, khane ke ingredients samajh sakte hain, ya jab bhookh lage tab safe food order kar sakte hain.`,
        hiNative: `मैं **Twiggy Genie** हूँ — आपका स्मार्ट AI सहायक! हम सामान्य बातचीत कर सकते हैं, खाने की जानकारी देख सकते हैं, या सुरक्षित तरीके से ऑर्डर कर सकते हैं।`,
      });
    }
    return { intent: 'general_question', reply };
  }

  // 9. Casual acknowledgments ("cool", "wah", "badiya", "awesome", "great")
  if (
    /^(?:cool|nice|great|awesome|perfect|wah|badiya|badhiya|mast|super|jhakaas|bhalo|sundar|zabardast|कमाल|बढ़िया|छान|ಚೆನ್ನಾಗಿದೆ|బాగుంది|அருமை|দারুণ|بہت خوب)[!.,?\s😄👍✨]*$/iu.test(
      text,
    )
  ) {
    const reply = pick(info, {
      en: `Glad to hear that! Let me know whenever you want to look up a dish, check ingredients, or ask something else.`,
      hinglish: `Badhiya! Jab bhi kuch aur poochna ho ya khana order karna ho, bas bataiye.`,
      hiNative: `बहुत बढ़िया! जब भी कुछ और पूछना हो या ऑर्डर करना हो, बताइएगा।`,
      mrNative: `छान! आणखी काही विचारायचं असेल किंवा ऑर्डर करायची असेल तर सांगा.`,
      knNative: `ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! ಇನ್ನೇನಾದರೂ ಕೇಳಬೇಕಿದ್ದರೆ ಅಥವಾ ಆರ್ಡರ್ ಮಾಡಬೇಕಿದ್ದರೆ ತಿಳಿಸಿ.`,
      teNative: `చాలా బాగుంది! ఇంకేమైనా అడగాలంటే లేదా ఆర్డర్ చేయాలంటే చెప్పండి.`,
      urNative: `بہت خوب! جب بھی کچھ پوچھنا ہو یا آرڈر کرنا ہو تو بتائیے گا۔`,
      taNative: `மிக நன்று! வேறு ஏதேனும் கேட்கவோ ஆர்டர் செய்யவோ வேண்டுமென்றால் சொல்லுங்கள்.`,
      bnNative: `দারুণ! আরও কিছু জানতে চাইলে বা অর্ডার করতে চাইলে জানাবেন।`,
    });
    return { intent: 'casual_ack', reply };
  }

  return null;
}
