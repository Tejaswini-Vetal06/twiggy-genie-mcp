import { HIGH_VALUE_THRESHOLD_INR, type CartSummary, type OrderPreview, type OrderView } from '@twiggy/shared';
import type { DetectedLanguageInfo } from './multilingualNlp.js';
import type { QuickActionButton, SavedDishOption } from './selectionFlow.js';

function pick(
  info: DetectedLanguageInfo,
  v: {
    en: string;
    hi?: string;
    mr?: string;
    kn?: string;
    te?: string;
    ta?: string;
    hinglish?: string;
    ur?: string;
    bn?: string;
  },
): string {
  if (info.lang === 'hinglish') return v.hinglish ?? v.en;
  if (info.lang === 'hi') return info.script === 'native' ? (v.hi ?? v.hinglish ?? v.en) : (v.hinglish ?? v.en);
  if (info.lang === 'mr') return v.mr ?? v.hinglish ?? v.en;
  if (info.lang === 'kn') return v.kn ?? v.en;
  if (info.lang === 'te') return v.te ?? v.en;
  if (info.lang === 'ta') return v.ta ?? v.en;
  if (info.lang === 'ur') return v.ur ?? v.hinglish ?? v.en;
  if (info.lang === 'bn') return v.bn ?? v.en;
  return v.en;
}

export function getAnythingElseActions(info: DetectedLanguageInfo): QuickActionButton[] {
  return [
    {
      label: pick(info, {
        en: 'Add more',
        hi: 'और जोड़ें',
        mr: 'अजून जोडा',
        kn: 'ಇನ್ನಷ್ಟು ಸೇರಿಸಿ',
        te: 'మరిన్ని జోడించండి',
        ta: 'மேலும் சேர்',
        hinglish: 'Aur add karo',
      }),
      value: 'add more',
    },
    {
      label: pick(info, {
        en: 'Checkout',
        hi: 'चेकआउट',
        mr: 'चेकआउट',
        kn: 'ಚೆಕ್‌ಔಟ್',
        te: 'చెక్అవుట్',
        ta: 'செக்அவுட்',
        hinglish: 'Checkout',
      }),
      value: 'checkout',
    },
  ];
}

export function getCartQuickActions(info: DetectedLanguageInfo): QuickActionButton[] {
  return [
    {
      label: pick(info, {
        en: 'Preview Cart / Checkout',
        hi: 'बिल देखें / चेकआउट',
        mr: 'बिल पहा / चेकआउट',
        kn: 'ಬಿಲ್ ನೋಡಿ / ಚೆಕ್‌ಔಟ್',
        te: 'బిల్ చూడండి / చెక్అవుట్',
        ta: 'பில் பார் / செக்அவுட்',
        hinglish: 'Preview Cart / Checkout',
      }),
      value: 'preview cart',
    },
    getAnythingElseActions(info)[0],
  ];
}

export function formatLocalizedCartViewReply(info: DetectedLanguageInfo, cart: CartSummary): string {
  const plural = cart.itemCount === 1 ? '' : 's';
  const header = pick(info, {
    en: `Here's your cart (${cart.itemCount} item${plural}):`,
    hi: `यह रहा आपका कार्ट (${cart.itemCount} आइटम):`,
    mr: `हा आहे तुमचा कार्ट (${cart.itemCount} पदार्थ):`,
    kn: `ನಿಮ್ಮ ಕಾರ್ಟ್ ಇಲ್ಲಿದೆ (${cart.itemCount} ಐಟಂ):`,
    te: `మీ కార్ట్ ఇక్కడ ఉంది (${cart.itemCount} ఐటమ్):`,
    ta: `உங்கள் கார்ட் இதோ (${cart.itemCount} உணவு):`,
    hinglish: `Ye raha aapka cart (${cart.itemCount} item${plural}):`,
  });
  return `${header}\n${formatLocalizedCartSnapshot(info, cart)}`;
}

export function formatLocalizedCartSnapshot(info: DetectedLanguageInfo, cart: CartSummary): string {
  if (cart.items.length === 0) {
    return pick(info, {
      en: 'Cart is empty (Total: ₹0).',
      hi: 'कार्ट खाली है (कुल: ₹0)।',
      mr: 'कार्ट रिकामा आहे (एकूण: ₹0).',
      kn: 'ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ (ಒಟ್ಟು: ₹0).',
      te: 'కార్ట్ ఖాళీగా ఉంది (మొత్తం: ₹0).',
      ta: 'கார்ட் காலியாக உள்ளது (மொத்தம்: ₹0).',
      hinglish: 'Cart khaali hai (Total: ₹0).',
    });
  }
  const lines = cart.items.map((i) => `• ${i.quantity}× ${i.name} — ₹${i.lineTotal}`);
  const summary = pick(info, {
    en: `Subtotal: ₹${cart.subtotal} · Delivery: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **Total: ₹${cart.total}**`,
    hi: `उप-योग: ₹${cart.subtotal} · डिलीवरी: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **कुल: ₹${cart.total}**`,
    mr: `रक्कम: ₹${cart.subtotal} · डिलिव्हरी: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **एकूण: ₹${cart.total}**`,
    kn: `ಉಪ-ಮೊತ್ತ: ₹${cart.subtotal} · ಡೆಲಿವರಿ: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **ಒಟ್ಟು: ₹${cart.total}**`,
    te: `సబ్‌టోటల్: ₹${cart.subtotal} · డెలివరీ: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **మొత్తం: ₹${cart.total}**`,
    ta: `உப-மொத்தம்: ₹${cart.subtotal} · டெலிவரி: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **மொத்தம்: ₹${cart.total}**`,
    hinglish: `Subtotal: ₹${cart.subtotal} · Delivery: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **Total: ₹${cart.total}**`,
  });
  return `${lines.join('\n')}\n${summary}`;
}

export function formatLocalizedAddedReply(
  info: DetectedLanguageInfo,
  dishName: string,
  unitPrice: number,
  quantity: number,
  cart?: CartSummary,
): string {
  const qtyPrefix = quantity > 1 ? `${quantity}× ` : '';
  const lineTotal = unitPrice * quantity;
  const lead = pick(info, {
    en: `Added ${qtyPrefix}${dishName} (₹${lineTotal}). Anything else?`,
    hi: `**${qtyPrefix}${dishName}** (₹${lineTotal}) कार्ट में जोड़ दिया गया है। क्या कुछ और चाहिए?`,
    mr: `**${qtyPrefix}${dishName}** (₹${lineTotal}) कार्टमध्ये जोडले आहे. अजून काही हवे आहे का?`,
    kn: `**${qtyPrefix}${dishName}** (₹${lineTotal}) ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲಾಗಿದೆ. ಇನ್ನೇನಾದರೂ ಬೇಕೇ?`,
    te: `**${qtyPrefix}${dishName}** (₹${lineTotal}) కార్ట్‌లో చేర్చబడింది. ఇంకేమైనా కావాలా?`,
    ta: `**${qtyPrefix}${dishName}** (₹${lineTotal}) கார்ட்டில் சேர்க்கப்பட்டது. வேறு ஏதாவது வேண்டுமா?`,
    hinglish: `Done! **${qtyPrefix}${dishName}** (₹${lineTotal}) cart mein add kar diya hai. Kuch aur chahiye?`,
  });
  const summary = cart ? `\n\n${formatLocalizedCartSnapshot(info, cart)}` : '';
  return `${lead}${summary}`;
}

export function formatLocalizedOptionsReply(
  info: DetectedLanguageInfo,
  intro: string,
  options: SavedDishOption[],
  footerNote = '',
): string {
  const lines = options.map(
    (o) => `${o.index}. **${o.dishName}** — **${o.restaurantName}** — ₹${o.price} (~${o.etaMinutes} min)`,
  );
  const prompt = pick(info, {
    en: `Reply with a **number**, **dish name** (typos okay!), or **"this one"**.`,
    hi: `जोड़ने के लिए **नंबर**, **डिश का नाम**, या **"यह वाला"** लिखें।`,
    mr: `जोडण्यासाठी **नंबर**, **पदार्थाचे नाव**, किंवा **"हा वाला"** लिहा.`,
    kn: `ಸೇರಿಸಲು **ಸಂಖ್ಯೆ**, **ಖಾದ್ಯದ ಹೆಸರು**, ಅಥವಾ **"ಇದು"** ಎಂದು ಉತ್ತರಿಸಿ.`,
    te: `జోడించడానికి **నంబర్**, **వంటకం పేరు**, లేదా **"ఇది"** అని రిప్లై ఇవ్వండి.`,
    ta: `சேர்க்க **எண்**, **உணவுப் பெயர்**, அல்லது **"இது"** என பதிலளிக்கவும்.`,
    hinglish: `Add karne ke liye **number**, **dish name** (typo chalega!), ya **"ye wala"** likho.`,
  });
  return `${intro}\n${lines.join('\n')}${footerNote}\n\n${prompt}`;
}

export function formatLocalizedSearchIntro(
  info: DetectedLanguageInfo,
  label: string,
  city: string,
  isIceCream = false,
): string {
  if (isIceCream) {
    return pick(info, {
      en: `Exact **ice cream** isn't on the menu right now — here are the available **Dessert** options in **${city}**:`,
      hi: `अभी मेन्यू में **आइसक्रीम** उपलब्ध नहीं है — **${city}** में ये सुरक्षित **मिठाई / डेज़र्ट** विकल्प उपलब्ध हैं:`,
      mr: `सध्या मेनूमध्ये **आइस्क्रीम** उपलब्ध नाही — **${city}** मधील हे सुरक्षित **गोड पदार्थ (Desserts)** पहा:`,
      kn: `ಸದ್ಯ ಮೆನುವಿನಲ್ಲಿ **ಐಸ್‌ಕ್ರೀಮ್** ಇಲ್ಲ — **${city}** ನಲ್ಲಿ ಲಭ್ಯವಿರುವ **ಸಿಹಿತಿಂಡಿ** ಆಯ್ಕೆಗಳು ಇಲ್ಲಿವೆ:`,
      te: `ప్రస్తుతం మెనూలో **ఐస్‌క్రీమ్** లేదు — **${city}** లో అందుబాటులో ఉన్న **డెజర్ట్స్** ఇక్కడ ఉన్నాయి:`,
      ta: `தற்போது மெனுவில் **ஐஸ்கிரீம்** இல்லை — **${city}** நகரில் கிடைக்கும் **இனிப்பு** வகைகள் இதோ:`,
      hinglish: `Abhi menu mein exact **ice cream** nahi hai — **${city}** mein ye safe **Dessert** options available hain:`,
    });
  }
  return pick(info, {
    en: `Here are the top safe **${label}** options in **${city}**:`,
    hi: `बिल्कुल! **${city}** में आपके लिए **${label}** के सबसे अच्छे सुरक्षित विकल्प:`,
    mr: `नक्कीच! **${city}** मधील **${label}** चे सर्वोत्तम सुरक्षित पर्याय:`,
    kn: `ಖಂಡಿತ! **${city}** ನಲ್ಲಿ ನಿಮಗಾಗಿ ಉತ್ತಮ ಸುರಕ್ಷಿತ **${label}** ಆಯ್ಕೆಗಳು:`,
    te: `తప్పకుండా! **${city}** లో మీ కోసం ఉత్తమ సురక్షిత **${label}** ఎంపికలు:`,
    ta: `நிச்சயமாக! **${city}** நகரில் உங்களுக்கான சிறந்த பாதுகாப்பான **${label}** உணவுகள்:`,
    hinglish: `Bilkul! **${city}** mein aapke liye best safe **${label}** options ye rahe:`,
  });
}

export function formatLocalizedRestaurantsHeader(info: DetectedLanguageInfo, city: string): string {
  return pick(info, {
    en: `Here are open safe restaurants in **${city}**:`,
    hi: `**${city}** में ये सुरक्षित और खुले रेस्टोरेंट उपलब्ध हैं:`,
    mr: `**${city}** मधील ही सुरक्षित आणि सुरू असलेली रेस्टॉरंट्स पहा:`,
    kn: `**${city}** ನಲ್ಲಿ ತೆರೆದಿರುವ ಸುರಕ್ಷಿತ ರೆಸ್ಟೋರೆಂಟ್‌ಗಳು ಇಲ್ಲಿವೆ:`,
    te: `**${city}** లో తెరిచి ఉన్న సురక్షిత రెస్టారెంట్లు ఇక్కడ ఉన్నాయి:`,
    ta: `**${city}** நகரில் திறந்துள்ள பாதுகாப்பான உணவகங்கள் இதோ:`,
    hinglish: `**${city}** ke open aur safe restaurants ye rahe:`,
  });
}

export function formatLocalizedPreviewReply(
  info: DetectedLanguageInfo,
  preview: OrderPreview,
  lead = '',
): string {
  const lines = preview.items.map((i) => `• ${i.quantity}× ${i.name} (${i.restaurantName}) — ₹${i.lineTotal}`);
  const warningBlock = preview.warnings.length > 0 ? `\n\n⚠️ ${preview.warnings.join('\n⚠️ ')}` : '';
  const title = pick(info, {
    en: '**Order Preview**',
    hi: '**ऑर्डर प्रीव्यू**',
    mr: '**ऑर्डर प्रीव्ह्यू**',
    kn: '**ಆರ್ಡರ್ ಪ್ರೀವ್ಯೂ**',
    te: '**ఆర్డర్ ప్రివ్యూ**',
    ta: '**ஆர்டர் முன்னோட்டம்**',
    hinglish: '**Order Preview**',
  });
  const totalsLine = pick(info, {
    en: `Subtotal: ₹${preview.subtotal} · Delivery: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**Total: ₹${preview.total}** · ETA: ~${preview.estimatedEtaMinutes} min`,
    hi: `उप-योग: ₹${preview.subtotal} · डिलीवरी: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**कुल: ₹${preview.total}** · समय: ~${preview.estimatedEtaMinutes} मिनट`,
    mr: `रक्कम: ₹${preview.subtotal} · डिलिव्हरी: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**एकूण: ₹${preview.total}** · वेळ: ~${preview.estimatedEtaMinutes} मिनिटे`,
    kn: `ಉಪ-ಮೊತ್ತ: ₹${preview.subtotal} · ಡೆಲಿವರಿ: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**ಒಟ್ಟು: ₹${preview.total}** · ಸಮಯ: ~${preview.estimatedEtaMinutes} ನಿಮಿಷ`,
    te: `సబ్‌టోటల్: ₹${preview.subtotal} · డెలివరీ: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**మొత్తం: ₹${preview.total}** · సమయం: ~${preview.estimatedEtaMinutes} నిమిషాలు`,
    ta: `உப-மொத்தம்: ₹${preview.subtotal} · டெலிவரி: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**மொத்தம்: ₹${preview.total}** · நேரம்: ~${preview.estimatedEtaMinutes} நிமிடங்கள்`,
    hinglish: `Subtotal: ₹${preview.subtotal} · Delivery: ₹${preview.deliveryFee} · GST: ₹${preview.gst}\n**Total: ₹${preview.total}** · ETA: ~${preview.estimatedEtaMinutes} min`,
  });
  const addrLine = pick(info, {
    en: `Delivering to: *${preview.deliveryAddress}*`,
    hi: `डिलीवरी पता: *${preview.deliveryAddress}*`,
    mr: `डिलिव्हरी पत्ता: *${preview.deliveryAddress}*`,
    kn: `ಡೆಲಿವರಿ ವಿಳಾಸ: *${preview.deliveryAddress}*`,
    te: `డెలివరీ చిరునామా: *${preview.deliveryAddress}*`,
    ta: `டெலிவரி முகவரி: *${preview.deliveryAddress}*`,
    hinglish: `Delivery address: *${preview.deliveryAddress}*`,
  });
  const safetyLine = pick(info, {
    en: `Safety: Diet verified ✓ · Allergens verified ✓`,
    hi: `सुरक्षा: डाइट सत्यापित ✓ · एलर्जी सत्यापित ✓`,
    mr: `सुरक्षा: आहार तपासले ✓ · ॲलर्जी तपासले ✓`,
    kn: `ಸುರಕ್ಷತೆ: ಡಯಟ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ ✓ · ಅಲರ್ಜಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ ✓`,
    te: `భద్రత: డైట్ నిర్ధారించబడింది ✓ · అలర్జీలు నిర్ధారించబడ్డాయి ✓`,
    ta: `பாதுகாப்பு: டயட் சரிபார்க்கப்பட்டது ✓ · அலர்ஜி சரிபார்க்கப்பட்டது ✓`,
    hinglish: `Safety: Diet verified ✓ · Allergens verified ✓`,
  });
  const confirmPrompt = preview.requiresHighValueReconfirmation
    ? pick(info, {
        en: `\n\nBecause this total (**₹${preview.total}**) is above **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}**, please confirm twice before placing. Place this order?`,
        hi: `\n\nयह कुल राशि (**₹${preview.total}**) **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}** से अधिक है, इसलिए ऑर्डर करने से पहले दो बार पुष्टि करनी होगी। क्या आप ऑर्डर प्लेस करना चाहते हैं?`,
        mr: `\n\nएकूण रक्कम (**₹${preview.total}**) **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}** पेक्षा जास्त असल्याने दोनदा संमती आवश्यक आहे. ऑर्डर द्यायची का?`,
        kn: `\n\nಒಟ್ಟು ಮೊತ್ತ (**₹${preview.total}**) **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}** ಮೀರಿದೆ, ಆದ್ದರಿಂದ ಎರಡು ಬಾರಿ ದೃಢೀಕರಿಸಿ. ಆರ್ಡರ್ ಮಾಡಲೇ?`,
        te: `\n\nమొత్తం (**₹${preview.total}**) **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}** దాటింది కాబట్టి రెండుసార్లు నిర్ధారించాలి. ఆర్డర్ చేయమంటారా?`,
        ta: `\n\nமொத்தம் (**₹${preview.total}**) **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}** ஐ தாண்டியுள்ளது, எனவே இருமுறை உறுதிப்படுத்தவும். ஆர்டர் செய்யலாமா?`,
        hinglish: `\n\nYe total (**₹${preview.total}**) **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}** se upar hai, isliye double confirmation lagega. Kya order place karein?`,
      })
    : pick(info, {
        en: `\n\n**Place this order?** (Reply **"yes"** or **"no"**.)`,
        hi: `\n\n**क्या यह ऑर्डर प्लेस करें?** (**"yes"** या **"no"** लिखें।)`,
        mr: `\n\n**ही ऑर्डर द्यायची का?** (**"yes"** किंवा **"no"** लिहा.)`,
        kn: `\n\n**ಈ ಆರ್ಡರ್ ಮಾಡಲೇ?** (**"yes"** ಅಥವಾ **"no"** ಎಂದು ಉತ್ತರಿಸಿ.)`,
        te: `\n\n**ఈ ఆర్డర్ చేయమంటారా?** (**"yes"** లేదా **"no"** అని రిప్లై ఇవ్వండి.)`,
        ta: `\n\n**இந்த ஆர்டரை செய்யலாமா?** (**"yes"** அல்லது **"no"** என பதிலளிக்கவும்.)`,
        hinglish: `\n\n**Order place karein?** (**"yes"** ya **"no"** reply karo.)`,
      });

  return [lead, lead ? '' : undefined, title, ...lines, totalsLine, addrLine, safetyLine, warningBlock || undefined, confirmPrompt]
    .filter((s) => s !== undefined)
    .join('\n');
}

export function formatLocalizedPaymentPrompt(info: DetectedLanguageInfo, total: number): string {
  return pick(info, {
    en: `Exact cart confirmed (**₹${total}**)! Now choose a demo payment method (**UPI**, **COD**, **Card**, or **Pluxee**) to place your order.`,
    hi: `कार्ट की पुष्टि हो गई (**₹${total}**)! अब ऑर्डर प्लेस करने के लिए भुगतान तरीका चुनें (**UPI**, **COD**, **Card**, या **Pluxee**)।`,
    mr: `कार्ट कन्फर्म झाले (**₹${total}**)! आता ऑर्डर देण्यासाठी पेमेंट पद्धत निवडा (**UPI**, **COD**, **Card**, किंवा **Pluxee**).`,
    kn: `ಕಾರ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ (**₹${total}**)! ಈಗ ಪಾವತಿ ವಿಧಾನ ಆಯ್ಕೆಮಾಡಿ (**UPI**, **COD**, **Card**, ಅಥವಾ **Pluxee**).`,
    te: `కార్ట్ నిర్ధారించబడింది (**₹${total}**)! ఇప్పుడు పేమెంట్ విధానం ఎంచుకోండి (**UPI**, **COD**, **Card**, లేదా **Pluxee**).`,
    ta: `கார்ட் உறுதிப்படுத்தப்பட்டது (**₹${total}**)! இப்போது கட்டண முறையைத் தேர்ந்தெடுக்கவும் (**UPI**, **COD**, **Card**, அல்லது **Pluxee**).`,
    hinglish: `Exact cart confirm ho gaya (**₹${total}**)! Ab order place karne ke liye demo payment chuno (**UPI**, **COD**, **Card**, ya **Pluxee**).`,
  });
}

export function formatLocalizedOrderPlaced(
  info: DetectedLanguageInfo,
  order: OrderView,
  paymentDesc: string,
): string {
  return pick(info, {
    en: `Order **${order.id}** is **PLACED** (${paymentDesc})! Total: **₹${order.total}** arriving in ~**${order.estimatedEtaMinutes} min** at *${order.deliveryAddress}*. Say **"track"** anytime for live updates.`,
    hi: `आपका ऑर्डर **${order.id}** **प्लेस हो गया है** (${paymentDesc})! कुल राशि: **₹${order.total}** · अनुमानित समय: ~**${order.estimatedEtaMinutes} मिनट**। लाइव अपडेट के लिए कभी भी **"track"** लिखें।`,
    mr: `तुमची ऑर्डर **${order.id}** **नोंदवली गेली आहे** (${paymentDesc})! एकूण रक्कम: **₹${order.total}** · अंदाजे वेळ: ~**${order.estimatedEtaMinutes} मिनिटे**. लाइव्ह अपडेटसाठी **"track"** लिहा.`,
    kn: `ನಿಮ್ಮ ಆರ್ಡರ್ **${order.id}** **ಪ್ಲೇಸ್ ಆಗಿದೆ** (${paymentDesc})! ಒಟ್ಟು: **₹${order.total}** · ಅಂದಾಜು ~**${order.estimatedEtaMinutes} ನಿಮಿಷ**. ಲೈವ್ ಟ್ರ್ಯಾಕ್‌ಗೆ **"track"** ಎಂದು ಹೇಳಿ.`,
    te: `మీ ఆర్డర్ **${order.id}** **నమోదు చేయబడింది** (${paymentDesc})! మొత్తం: **₹${order.total}** · అంచనా ~**${order.estimatedEtaMinutes} నిమిషాలు**. లైవ్ ట్రాకింగ్ కోసం **"track"** అని రాయండి.`,
    ta: `உங்கள் ஆர்டர் **${order.id}** **பதிவு செய்யப்பட்டது** (${paymentDesc})! மொத்தம்: **₹${order.total}** · சுமார் ~**${order.estimatedEtaMinutes} நிமிடங்கள்**. நேரலை நிலைக்கு **"track"** என அனுப்பவும்.`,
    hinglish: `Badhiya! Order **${order.id}** **PLACED** ho gaya hai (${paymentDesc})! Total: **₹${order.total}**, lagbhag ~**${order.estimatedEtaMinutes} min** mein *${order.deliveryAddress}* par pahunchega. Live status ke liye **"track"** likho.`,
  });
}

export function formatLocalizedTrackReply(info: DetectedLanguageInfo, order: OrderView): string {
  const etaPart = order.remainingMinutes > 0 ? ` (~${order.remainingMinutes} min)` : '';
  return pick(info, {
    en: `Order **${order.id}** is currently **${order.status}**${etaPart}.\n\nThank you for ordering with Twiggy Genie! Need anything else, or would you like to add more items?`,
    hi: `आपका ऑर्डर **${order.id}** अभी **${order.status}** स्थिति में है${etaPart}।\n\nट्विगी जिनी से ऑर्डर करने के लिए धन्यवाद! क्या आप कुछ और जोड़ना चाहेंगे?`,
    mr: `तुमची ऑर्डर **${order.id}** सध्या **${order.status}** स्थितीत आहे${etaPart}.\n\nट्विगी जिनीवरून ऑर्डर केल्याबद्दल धन्यवाद! अजून काही हवे आहे का?`,
    kn: `ನಿಮ್ಮ ಆರ್ಡರ್ **${order.id}** ಪ್ರಸ್ತುತ **${order.status}** ಸ್ಥಿತಿಯಲ್ಲಿದೆ${etaPart}.\n\nಟ್ವಿಗ್ಗಿ ಜೀನಿಯಿಂದ ಆರ್ಡರ್ ಮಾಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು! ಇನ್ನೇನಾದರೂ ಬೇಕೇ?`,
    te: `మీ ఆర్డర్ **${order.id}** ప్రస్తుతం **${order.status}** స్థితిలో ఉంది${etaPart}.\n\nట్విగ్గీ జీనీతో ఆర్డర్ చేసినందుకు ధన్యవాదాలు! ఇంకేమైనా కావాలా?`,
    ta: `உங்கள் ஆர்டர் **${order.id}** தற்போது **${order.status}** நிலையில் உள்ளது${etaPart}.\n\nட்விக்கி ஜீனியில் ஆர்டர் செய்ததற்கு நன்றி! வேறு ஏதாவது வேண்டுமா?`,
    hinglish: `Aapka order **${order.id}** abhi **${order.status}** par hai${etaPart}.\n\nTwiggy Genie se order karne ke liye shukriya! Kuch aur chahiye ya aur items add karein?`,
  });
}

export function formatLocalizedNoOrderToTrack(info: DetectedLanguageInfo): string {
  return pick(info, {
    en: "You don't have a placed order yet to track. Pick a dish, confirm the preview, and choose payment first — then I'll share your live order ID and tracker!",
    hi: 'अभी ट्रैक करने के लिए कोई प्लेस किया गया ऑर्डर नहीं है। पहले कोई डिश चुनें, प्रीव्यू कन्फ़र्म करें और भुगतान तरीका चुनें।',
    mr: 'सध्या ट्रॅक करण्यासाठी कोणतीही ऑर्डर नाही. आधी पदार्थ निवडा, प्रीव्ह्यू कन्फर्म करा आणि पेमेंट पद्धत निवडा.',
    kn: 'ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಇನ್ನೂ ಯಾವುದೇ ಆರ್ಡರ್ ಇಲ್ಲ. ಮೊದಲು ಖಾದ್ಯವನ್ನು ಆರಿಸಿ, ಪ್ರೀವ್ಯೂ ದೃಢೀಕರಿಸಿ ಮತ್ತು ಪಾವತಿ ಆಯ್ಕೆಮಾಡಿ.',
    te: 'ట్రాక్ చేయడానికి ఇంకా ఆర్డర్ ఏదీ లేదు. ముందుగా వంటకం ఎంచుకుని, ప్రివ్యూ నిర్ధారించి పేమెంట్ ఎంచుకోండి.',
    ta: 'கண்காணிக்க இன்னும் எந்த ஆர்டரும் இல்லை. முதலில் உணவைத் தேர்ந்தெடுத்து, முன்னோட்டத்தை உறுதிசெய்து கட்டண முறையைத் தேர்ந்தெடுக்கவும்.',
    hinglish: 'Abhi track karne ke liye koi order place nahi hua hai. Pehle koi dish chuno, preview confirm karo aur payment select karo — phir live tracker mil jayega!',
  });
}

export function formatLocalizedRemovedItem(
  info: DetectedLanguageInfo,
  itemName: string,
  cartNow: CartSummary,
): string {
  if (cartNow.items.length === 0) {
    return pick(info, {
      en: `Removed **${itemName}** (and won't suggest it again this session). Your cart is now empty (Total: **₹0**) — what would you like instead?`,
      hi: `मैंने **${itemName}** कार्ट से हटा दिया है। आपका कार्ट अब खाली है (कुल: **₹0**) — इसकी जगह क्या ऑर्डर करना चाहेंगे?`,
      mr: `मी **${itemName}** कार्टमधून काढले आहे. तुमचा कार्ट आता रिकामा आहे (एकूण: **₹0**) — त्याऐवजी काय मागवायचे?`,
      kn: `**${itemName}** ಅನ್ನು ಕಾರ್ಟ್‌ನಿಂದ ತೆಗೆದುಹಾಕಲಾಗಿದೆ. ನಿಮ್ಮ ಕಾರ್ಟ್ ಈಗ ಖಾಲಿಯಾಗಿದೆ (ಒಟ್ಟು: **₹0**) — ಬದಲಿಗೆ ಏನು ಬೇಕು?`,
      te: `**${itemName}** ను కార్ట్ నుండి తొలగించాను. మీ కార్ట్ ఇప్పుడు ఖాళీగా ఉంది (మొత్తం: **₹0**) — బదులుగా ఏమి కావాలి?`,
      ta: `**${itemName}** கார்ட்டிலிருந்து நீக்கப்பட்டது. உங்கள் கார்ட் இப்போது காலியாக உள்ளது (மொத்தம்: **₹0**) — அதற்கு பதிலாக என்ன வேண்டும்?`,
      hinglish: `**${itemName}** cart se hata diya hai! Ab aapka cart khaali hai (Total: **₹0**) — iske badle kya order karein?`,
    });
  }
  return pick(info, {
    en: `Removed **${itemName}** and kept everything else.\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
    hi: `**${itemName}** कार्ट से हटा दिया है और बाकी आइटम सुरक्षित हैं।\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
    mr: `**${itemName}** कार्टमधून काढले आहे आणि बाकी पदार्थ तसेच ठेवले आहेत.\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
    kn: `**${itemName}** ಅನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ.\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
    te: `**${itemName}** ను తొలగించాను.\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
    ta: `**${itemName}** நீக்கப்பட்டது.\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
    hinglish: `**${itemName}** cart se remove kar diya aur baaki items safe hain.\n\n${formatLocalizedCartSnapshot(info, cartNow)}`,
  });
}

export function formatLocalizedCartEmpty(info: DetectedLanguageInfo, city: string): string {
  return pick(info, {
    en: `Your cart is empty. Tell me what dish you want to add (for example: **"add 1 masala dosa"** or **"search restaurants in ${city}"**)!`,
    hi: `आपका कार्ट खाली है। बताइए क्या जोड़ना है — जैसे **"1 मसाला डोसा जोड़ो"** या **"${city} में रेस्टोरेंट दिखाओ"**!`,
    mr: `तुमचा कार्ट रिकामा आहे. काय जोडायचे ते सांगा — उदा. **"1 मसाला डोसा द्या"** किंवा **"${city} मधील रेस्टॉरंट दाखवा"**!`,
    kn: `ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ. ಏನು ಸೇರಿಸಬೇಕೆಂದು ಹೇಳಿ (ಉದಾ: **"${city} ರೆಸ್ಟೋರೆಂಟ್ ಹುಡುಕಿ"**)!`,
    te: `మీ కార్ట్ ఖాళీగా ఉంది. ఏమి జోడించాలో చెప్పండి (ఉదా: **"${city} రెస్టారెంట్లు చూపించు"**)!`,
    ta: `உங்கள் கார்ட் காலியாக உள்ளது. என்ன சேர்க்க வேண்டும் என்று சொல்லுங்கள் (உதா: **"${city} ரெஸ்டாரண்ட் காட்டு"**)!`,
    hinglish: `Aapka cart abhi khaali hai. Batao kya add karna hai — jaise **"1 masala dosa add karo"** ya **"${city} mein restaurants dikhao"**!`,
  });
}

export function formatLocalizedPlainNoCancel(info: DetectedLanguageInfo, cartNow: CartSummary): string {
  return pick(info, {
    en: `Okay, I cancelled the confirmation — your order was **not** placed and your cart is still intact:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nWhat would you like to change?`,
    hi: `ठीक है, कन्फ़र्मेशन रद्द कर दिया गया है — आपका ऑर्डर प्लेस **नहीं** हुआ है और कार्ट सुरक्षित है:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nक्या बदलाव करना चाहेंगे?`,
    mr: `ठीक आहे, कन्फर्मेशन रद्द केले आहे — तुमची ऑर्डर दिलेली **नाही** आणि कार्ट सुरक्षित आहे:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nकाय बदल करायचा आहे?`,
    kn: `ಸರಿ, ದೃಢೀಕರಣ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ — ನಿಮ್ಮ ಕಾರ್ಟ್ ಸುರಕ್ಷಿತವಾಗಿದೆ:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nಏನು ಬದಲಾಯಿಸಬೇಕು?`,
    te: `సరే, నిర్ధారణ రద్దు చేయబడింది — మీ కార్ట్ సురక్షితంగా ఉంది:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nఏమి మార్చాలనుకుంటున్నారు?`,
    ta: `சரி, உறுதிப்படுத்தல் ரத்து செய்யப்பட்டது — உங்கள் கார்ட் பாதுகாப்பாக உள்ளது:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nஎன்ன மாற்ற வேண்டும்?`,
    hinglish: `Theek hai, confirmation cancel kar diya — aapka order place **nahi** hua aur cart bilkul safe hai:\n${formatLocalizedCartSnapshot(info, cartNow)}\n\nKya change karna chahoge?`,
  });
}
