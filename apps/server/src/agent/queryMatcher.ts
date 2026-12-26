import type { TwiggyDb } from '../db/index.js';
import {
  computeEta,
  evaluateDishSafety,
  haversineDistanceKm,
  normalizeAllergens,
  type Diet,
  type DishWithMeta,
  type UserProfile,
  type VegType,
} from '@twiggy/shared';

export const DESSERT_DISH_RE = /\b(rasmalai|gulab jamun|chocolate brownie|fruit custard|peanut chikki|brownie|custard|jamun|chikki)\b/i;
export const LIGHT_MEAL_DISH_RE = /\b(idli|upma|vada|salad|khichdi|jeera rice|lemon rice|sprouts|dal|dosa|thali)\b/i;
export const SAVORY_MEAL_EXCLUDE_RE = DESSERT_DISH_RE;

// Canonicalize common typos, Hinglish, Hindi, Marathi, Kannada, Telugu & Tamil words
const MULTILINGUAL_REPLACEMENTS: Array<[RegExp, string]> = [
  // Dishes & typos
  [/\b(biruyani|biriyani|briyani|biryni|birani|biriani)\b/gi, 'biryani'],
  [/\b(paner|pneer|panir|pannir)\b/gi, 'paneer'],
  [/\b(chiken|chkn|chikn|chikan|murgh)\b/gi, 'chicken'],
  [/\b(dosha|dhosa|doshai|dosai)\b/gi, 'dosa'],
  [/\b(meduvada|medu\s*wada)\b/gi, 'medu vada'],
  [/\b(jeerarice|jira\s*rice|zeera\s*rice)\b/gi, 'jeera rice'],
  [/\b(masaladosa)\b/gi, 'masala dosa'],
  [/\b(icecreem|icecrem|icecream|ice[\s-]*creem|ice[\s-]*cream|kulfi|gelato|sundae)\b/gi, 'ice cream'],
  [/\b(gulabjamun|gulab\s*jamoon)\b/gi, 'gulab jamun'],
  [/\b(browny|brownee|brownies)\b/gi, 'brownie'],
  [/\b(rastmalai|rasmalayi|ras\s*malai)\b/gi, 'rasmalai'],
  [/\b(pao\s*bhaji|paav\s*bhaji)\b/gi, 'pav bhaji'],
  [/\b(wada\s*pav|vadapav)\b/gi, 'vada pav'],
  [/\b(panipuri|golgappa|puchka|phuchka)\b/gi, 'pani puri'],
  [/\b(bhelpuri)\b/gi, 'bhel puri'],
  [/\b(manchuriyan|manchurin)\b/gi, 'manchurian'],
  [/\b(noodle|noodls|nodles|chowmein|chow\s*mein)\b/gi, 'noodles'],
  [/\b(parota|parotta|parantha)\b/gi, 'paratha'],
  [/\b(chhole|chola)\b/gi, 'chole'],
  [/\b(prawn|prawns|shrimp|jhinga)\b/gi, 'prawn'],
  [/\b(mangwao|mangao|mangwa\s*do|mangwana|lagao|laga\s*do|dilao|dila\s*do|bhej\s*do|bhejo|de\s*do|dedo|order\s*karo|order\s*kar|pack\s*karo|jodo|daalo)\b/gi, ' add '],
  [/\b(chahiye|chahie|hona|chahunga|chahungi|khana\s*hai|khaana\s*hai|khaoonga|khaunga)\b/gi, ' want '],
  [/\b(rupaye|rupaiya|rupees|rupee|rs\.?)\b/gi, ' rs '],
  [/\b(teekha|tikha|teeka|mirchi|spicy|hot|chatpata|tangy|zesty|jhanjhanit)\b/gi, ' spicy '],
  [/\b(creamy|rich|butter|makhani)\b/gi, ' creamy '],
  [/\b(crispy|crunchy|tadka|khamang|kurkurit)\b/gi, ' crispy '],
  [/\b(comfort|homestyle|simple|sadha|saadha)\b/gi, ' comfort '],
  [/\b(halka|halki|light|mild|kam\s*teekha)\b/gi, ' light '],
  [/\b(meetha|mithai|sweet|sweets|dessert|desserts|goad|god)\b/gi, ' dessert '],
  [/\b(sasta|cheap|budget|affordable)\b/gi, ' budget '],
  [/\b(jaldi|fast|quick|urgent|turant|lavkar)\b/gi, ' quick '],
  [/\b(nashta|breakfast|tiffin)\b/gi, ' breakfast '],
  [/\b(khana|khaana|jevana|jevan|meal|lunch|dinner|filling)\b/gi, ' meal '],
  [/\b(kahan\s*hai|kidhar\s*hai|status\s*batao|track\s*karo)\b/gi, ' track order '],
  [/\b(cancel\s*karo|radd\s*karo|band\s*karo)\b/gi, ' cancel order '],
  [/\b(do\s*kar\s*do|double\s*kar\s*do|do\s*plate\s*kar\s*do)\b/gi, ' make it 2 '],
  [/\b(no|without|bina)\s+(?:pyaaz|pyaz|onion)[\s-]*(?:and\s+)?(?:lehsun|lahsun|garlic)\b|\b(?:pyaaz|pyaz)[\s-]*(?:lehsun|lahsun)\s+(?:nahi|nako)\b/gi, ' jain '],
  //Hindi & Marathi (Devanagari) - digits, dishes, cities, actions
  [/०/gu, '0'], [/१/gu, '1'], [/२/gu, '2'], [/३/gu, '3'], [/४/gu, '4'],
  [/५/gu, '5'], [/६/gu, '6'], [/७/gu, '7'], [/८/gu, '8'], [/९/gu, '9'],
  [/೦/gu, '0'], [/೧/gu, '1'], [/೨/gu, '2'], [/೩/gu, '3'], [/೪/gu, '4'],
  [/೫/gu, '5'], [/೬/gu, '6'], [/೭/gu, '7'], [/೮/gu, '8'], [/೯/gu, '9'],
  [/౦/gu, '0'], [/౧/gu, '1'], [/౨/gu, '2'], [/౩/gu, '3'], [/౪/gu, '4'],
  [/౫/gu, '5'], [/౬/gu, '6'], [/౭/gu, '7'], [/౮/gu, '8'], [/౯/gu, '9'],
  [/௦/gu, '0'], [/௧/gu, '1'], [/௨/gu, '2'], [/௩/gu, '3'], [/௪/gu, '4'],
  [/௫/gu, '5'], [/௬/gu, '6'], [/௭/gu, '7'], [/௮/gu, '8'], [/௯/gu, '9'],
  [/पनीर\s*बटर\s*मसाला/gu, ' paneer butter masala '],
  [/कढ़ाई\s*पनीर|कढाई\s*पनीर/gu, ' kadai paneer '],
  [/चिली\s*पनीर|चिल्ली\s*पनीर/gu, ' chilli paneer '],
  [/बटर\s*चिकन/gu, ' butter chicken '],
  [/दाल\s*मखनी/gu, ' dal makhani '],
  [/आलू\s*पराठा/gu, ' aloo paratha '],
  [/छोले\s*भटूरे/gu, ' chole bhature '],
  [/इडली\s*सांभर/gu, ' idli sambar '],
  [/मेदू\s*वड़ा/gu, ' medu vada '],
  [/वेज\s*हक्का\s*नूडल्स|हक्का\s*नूडल्स|नूडल्स/gu, ' veg hakka noodles '],
  [/वेज\s*मंचूरियन|मंचूरियन/gu, ' veg manchurian '],
  [/फ्राइड\s*राइस/gu, ' fried rice '],
  [/पनीर\s*बिरयानी|पनीर\s*बिर्याणी/gu, ' paneer biryani '],
  [/चिकन\s*बिरयानी|चिकन\s*बिर्याणी/gu, ' chicken biryani '],
  [/वेज\s*बिरयानी|वेज\s*बिर्याणी/gu, ' veg biryani '],
  [/मसाला\s*डोसा|मसाला\s*दोसा/gu, ' masala dosa '],
  [/गुलाब\s*जामुन|गुलाबजाम/gu, ' gulab jamun '],
  [/रसमलाई/gu, ' rasmalai '],
  [/पाव\s*भाजी/gu, ' pav bhaji '],
  [/वडा\s*पाव|वड़ा\s*पाव/gu, ' vada pav '],
  [/पानी\s*पूरी|पानीपुरी/gu, ' pani puri '],
  [/भेल\s*पूरी|भेलपुरी/gu, ' bhel puri '],
  [/फ्रूट\s*कस्टर्ड/gu, ' fruit custard '],
  [/चॉकलेट\s*ब्राउनी|ब्राउनी/gu, ' chocolate brownie '],
  [/चिक्की/gu, ' peanut chikki '],
  [/खिचड़ी|खिचडी/gu, ' millet khichdi '],
  [/बिरयानी|बिर्याणी/gu, ' biryani '],
  [/पनीर/gu, ' paneer '],
  [/चिकन/gu, ' chicken '],
  [/मटन/gu, ' mutton '],
  [/मछली|फिश/gu, ' fish '],
  [/अंडा|अंडे/gu, ' egg '],
  [/जैन/gu, ' jain '],
  [/कम\s*तीखा|कमी\s*तिखट/gu, ' less spicy '],
  [/तीखा|तीखे|तिखट|झणझणीत/gu, ' spicy '],
  [/हल्का|हल्की|हलकं|हलके|साधं/gu, ' light '],
  [/नॉन\s*वेज|नॉनव्हेज/gu, ' nonveg '],
  [/वेज|शाकाहारी|व्हेज|सात्विक/gu, ' veg '],
  [/मीठा|मिठाई|गोड|डेजर्ट|आइसक्रीम|आइस्क्रीम|आईस्क्रीम/gu, ' dessert '],
  [/डोसा|दोसा/gu, ' dosa '],
  [/इडली/gu, ' idli '],
  [/सलाद|सॅलड/gu, ' salad '],
  [/थाली/gu, ' veg thali '],
  [/साउथ\s*इंडियन|दक्षिण\s*भारतीय/gu, ' south indian '],
  [/नॉर्थ\s*इंडियन|उत्तर\s*भारतीय/gu, ' north indian '],
  [/चाइनीज|चायनीज/gu, ' chinese '],
  [/लंच|दुपारचं\s*जेवण|जेवण|खाना/gu, ' lunch '],
  [/डिनर|रात्रीचं\s*जेवण/gu, ' dinner '],
  [/रुपये|रुपए|रु\.|रुपया/gu, ' rs '],
  [/के\s*अंदर|च्या\s*आत|पेक्षा\s*कमी|से\s*कम/gu, ' under '],
  [/कुछ\s*अच्छा|काहीतरी\s*छान|काहीही\s*चांगलं/gu, ' something nice '],
  [/बेंगलुरु|बंगलौर|बंगळूर/gu, ' bengaluru '],
  [/मुंबई/gu, ' mumbai '],
  [/पुणे|पुण्यातील/gu, ' pune '],
  [/नई\s*दिल्ली|दिल्ली/gu, ' delhi '],
  [/हैदराबाद/gu, ' hyderabad '],
  [/चेन्नई/gu, ' chennai '],
  [/मेरा\s*कार्ट|माझे\s*कार्ट|कार्ट\s*दिखाओ|कार्ट\s*दाखवा/gu, ' view cart '],
  [/बिल\s*दिखाओ|बिल\s*दाखवा|चेकआउट|प्रिव्यू|प्रीव्ह्यू/gu, ' preview cart '],
  [/ट्रैक\s*करो|ऑर्डर\s*कहाँ|ऑर्डर\s*कुठे|स्टेटस\s*बताओ/gu, ' track order '],
  [/रद्द\s*करो|कैंसल\s*करो|रद्द\s*करा/gu, ' cancel order '],
  [/हटाओ|निकालो|काढा/gu, ' remove '],
  [/बदलो|बदला/gu, ' swap '],
  [/कार्ट/gu, ' cart '],
  [/मेन्यू|मेनू/gu, ' menu '],
  [/रेस्टोरेंट|रेस्टॉरंट|हॉटेल|हॉटेल्स/gu, ' restaurant '],
  [/खोजो|शोधा|शोध|बताओ|सुचवा/gu, ' search '],
  [/दिखाओ|दाखवा/gu, ' show '],
  [/डालो|जोड़ो|घाला|टाका|भेजो|पाठवा|लगाओ|ऑर्डर\s*करो|ऑर्डर\s*करा|मंगवाओ/gu, ' add '],
  [/चाहिए|पाहिजे|हवे|हवा|हवं|द्या|दे\s*दो/gu, ' want '],
  [/मुझे|मला|हमको|आम्हाला|मेरा|मेरी|माझे/gu, ' '],
  [/एक(?=\s|$|[.,!?])/gu, ' 1 '],
  [/दो(?=\s|$|[.,!?])|दोन(?=\s|$|[.,!?])/gu, ' 2 '],
  [/तीन(?=\s|$|[.,!?])/gu, ' 3 '],
  // Kannada
  [/ಪನೀರ್\s*ಬಟರ್\s*ಮಸಾಲಾ/gu, ' paneer butter masala '],
  [/ಬಟರ್\s*ಚಿಕನ್/gu, ' butter chicken '],
  [/ಇಡ್ಲಿ\s*ಸಾಂಬಾರ್/gu, ' idli sambar '],
  [/ಪನೀರ್\s*ಬಿರಿಯಾನಿ/gu, ' paneer biryani '],
  [/ಚಿಕನ್\s*ಬಿರಿಯಾನಿ/gu, ' chicken biryani '],
  [/ಮಸಾಲೆ\s*ದೋಸೆ/gu, ' masala dosa '],
  [/ಗುಲಾಬ್\s*ಜಾಮೂನ್/gu, ' gulab jamun '],
  [/ರಸಮಲೈ/gu, ' rasmalai '],
  [/ಬ್ರೌನಿ/gu, ' chocolate brownie '],
  [/ಬಿರಿಯಾನಿ/gu, ' biryani '],
  [/ಪನೀರ್/gu, ' paneer '],
  [/ಚಿಕನ್/gu, ' chicken '],
  [/ಜೈನ್/gu, ' jain '],
  [/ಕಡಿಮೆ\s*ಖಾರ/gu, ' less spicy '],
  [/ಖಾರವಾದ|ಖಾರ|ಮಸಾಲೆಯುಕ್ತ/gu, ' spicy '],
  [/ಹಗುರವಾದ|ಹಗುರ/gu, ' light '],
  [/ವೆಜ್|ಸಸ್ಯಾಹಾರಿ/gu, ' veg '],
  [/ಸಿಹಿ|ಐಸ್\s*ಕ್ರೀಮ್/gu, ' dessert '],
  [/ದೋಸೆ/gu, ' dosa '],
  [/ಇಡ್ಲಿ/gu, ' idli '],
  [/ಊಟ|ಭೋಜನ/gu, ' lunch '],
  [/ಒಳಗೆ|ಕಡಿಮೆ/gu, ' under '],
  [/ರೂಪಾಯಿ/gu, ' rs '],
  [/ಬೆಂಗಳೂರು/gu, ' bengaluru '],
  [/ಮುಂಬೈ/gu, ' mumbai '],
  [/ಪುಣೆ/gu, ' pune '],
  [/ದೆಹಲಿ/gu, ' delhi '],
  [/ಹೈದರಾಬಾದ್/gu, ' hyderabad '],
  [/ಚೆನ್ನೈ/gu, ' chennai '],
  [/ಕಾರ್ಟ್\s*ತೋರಿಸಿ/gu, ' view cart '],
  [/ಆರ್ಡರ್\s*ಎಲ್ಲಿದೆ|ಟ್ರ್ಯಾಕ್/gu, ' track order '],
  [/ರದ್ದು\s*ಮಾಡಿ/gu, ' cancel order '],
  [/ತೆಗೆಯಿರಿ/gu, ' remove '],
  [/ಕಾರ್ಟ್/gu, ' cart '],
  [/ಮೆನು/gu, ' menu '],
  [/ರೆಸ್ಟೋರೆಂಟ್/gu, ' restaurant '],
  [/ಪ್ರಿವ್ಯೂ/gu, ' preview '],
  [/ಹುಡುಕಿ/gu, ' search '],
  [/ತೋರಿಸಿ/gu, ' show '],
  [/ಸೇರಿಸಿ|ಹಾಕಿ|ಕಳುಹಿಸಿ|ಆರ್ಡರ್/gu, ' add '],
  [/ಬೇಕು|ಬೇಕಾಗಿದೆ|ಕೊಡಿ/gu, ' want '],
  [/ನನಗೆ/gu, ' '],
  [/ಒಂದು/gu, ' 1 '],
  [/ಎರಡು/gu, ' 2 '],
  // Telugu
  [/పనీర్\s*బటర్\s*మసాలా/gu, ' paneer butter masala '],
  [/బటర్\s*చికెన్/gu, ' butter chicken '],
  [/ఇడ్లీ\s*సాంబార్/gu, ' idli sambar '],
  [/పనీర్\s*బిర్యానీ/gu, ' paneer biryani '],
  [/చికెన్\s*బిర్యానీ/gu, ' chicken biryani '],
  [/మసాలా\s*దోస/gu, ' masala dosa '],
  [/గులాబ్\s*జామూన్/gu, ' gulab jamun '],
  [/రసమలై/gu, ' rasmalai '],
  [/బ్రౌనీ/gu, ' chocolate brownie '],
  [/బిర్యానీ/gu, ' biryani '],
  [/పనీర్/gu, ' paneer '],
  [/చికెన్/gu, ' chicken '],
  [/జైన్/gu, ' jain '],
  [/తక్కువ\s*కారం/gu, ' less spicy '],
  [/కారం|స్పైసీ/gu, ' spicy '],
  [/తేలికపాటి|తేలిక/gu, ' light '],
  [/వెజ్|శాకాహారి/gu, ' veg '],
  [/స్వీట్|ఐస్\s*క్రీమ్/gu, ' dessert '],
  [/దోస/gu, ' dosa '],
  [/ఇడ్లీ/gu, ' idli '],
  [/లంచ్|భోజనం/gu, ' lunch '],
  [/లోపు|తక్కువ/gu, ' under '],
  [/రూపాయలు/gu, ' rs '],
  [/బెంగళూరు/gu, ' bengaluru '],
  [/ముంబై/gu, ' mumbai '],
  [/పుణె/gu, ' pune '],
  [/ఢిల్లీ/gu, ' delhi '],
  [/హైదరాబాద్/gu, ' hyderabad '],
  [/చెన్నై/gu, ' chennai '],
  [/కార్ట్\s*చూపించు/gu, ' view cart '],
  [/ఆర్డర్\s*ఎక్కడ|ట్రాక్/gu, ' track order '],
  [/రద్దు\s*చేయండి/gu, ' cancel order '],
  [/తీసేయండి/gu, ' remove '],
  [/కార్ట్/gu, ' cart '],
  [/మెనూ/gu, ' menu '],
  [/రెస్టారెంట్లు|రెస్టారెంట్/gu, ' restaurant '],
  [/ప్రివ్యూ/gu, ' preview '],
  [/వెతకండి/gu, ' search '],
  [/చూపించు|చూపించండి/gu, ' show '],
  [/వేయండి|చేర్చండి|పంపండి|ఆర్డర్/gu, ' add '],
  [/కావాలి|ఇవ్వండి/gu, ' want '],
  [/నాకు/gu, ' '],
  [/ఒకటి|ఒక/gu, ' 1 '],
  [/రెండు/gu, ' 2 '],
  // Tamil
  [/பன்னீர்\s*பட்டர்\s*மசாலா/gu, ' paneer butter masala '],
  [/பட்டர்\s*சிக்கன்/gu, ' butter chicken '],
  [/இட்லி\s*சாம்பார்/gu, ' idli sambar '],
  [/பன்னீர்\s*பிரியாணி/gu, ' paneer biryani '],
  [/சிக்கன்\s*பிரியாணி/gu, ' chicken biryani '],
  [/மசாலா\s*தோசை/gu, ' masala dosa '],
  [/குலாப்\s*ஜாமுன்/gu, ' gulab jamun '],
  [/ரசமலாய்/gu, ' rasmalai '],
  [/பிரவுனி/gu, ' chocolate brownie '],
  [/பிரியாணி/gu, ' biryani '],
  [/பன்னீர்/gu, ' paneer '],
  [/சிக்கன்/gu, ' chicken '],
  [/ஜைன்/gu, ' jain '],
  [/குறைந்த\s*காரம்/gu, ' less spicy '],
  [/காரமான|காரம்/gu, ' spicy '],
  [/லேசான/gu, ' light '],
  [/வெஜ்|சைவம்/gu, ' veg '],
  [/இனிப்பு|ஐஸ்கிரீம்/gu, ' dessert '],
  [/தோசை/gu, ' dosa '],
  [/இட்லி/gu, ' idli '],
  [/மதிய\s*உணவு|உணவு/gu, ' lunch '],
  [/குள்|கீழ்/gu, ' under '],
  [/ரூபாய்/gu, ' rs '],
  [/பெங்களூரு/gu, ' bengaluru '],
  [/மும்பை/gu, ' mumbai '],
  [/புனே/gu, ' pune '],
  [/டெல்லி/gu, ' delhi '],
  [/ஹைதராபாத்/gu, ' hyderabad '],
  [/சென்னை/gu, ' chennai '],
  [/கார்ட்\s*காட்டு/gu, ' view cart '],
  [/ஆர்டர்\s*எங்கே|ட்ராக்/gu, ' track order '],
  [/ரத்து\s*செய்/gu, ' cancel order '],
  [/நீக்கு/gu, ' remove '],
  [/கார்ட்/gu, ' cart '],
  [/மெனு/gu, ' menu '],
  [/ரெஸ்டாரண்ட்/gu, ' restaurant '],
  [/பிரிவியூ/gu, ' preview '],
  [/தேடு/gu, ' search '],
  [/காட்டு|காண்பி/gu, ' show '],
  [/சேர்க்கவும்|சேர்|அனுப்புங்க|ஆர்டர்/gu, ' add '],
  [/வேண்டும்|கொடுங்க|தாங்க/gu, ' want '],
  [/எனக்கு/gu, ' '],
  [/ஒன்று|ஒரு|ஒன்னு/gu, ' 1 '],
  [/இரண்டு|ரெண்டு/gu, ' 2 '],
  // Urdu (Perso-Arabic + digits)
  [/پنیر\s*بٹر\s*مصالحہ/gu, ' paneer butter masala '],
  [/مسالہ\s*ڈوسہ|مصالحہ\s*ڈوسہ/gu, ' masala dosa '],
  [/گلاب\s*جامن/gu, ' gulab jamun '],
  [/پنیر\s*بریانی/gu, ' paneer biryani '],
  [/چکن\s*بریانی/gu, ' chicken biryani '],
  [/بریانی/gu, ' biryani '],
  [/پنییر|پنیر/gu, ' paneer '],
  [/چکن/gu, ' chicken '],
  [/ڈوسہ/gu, ' dosa '],
  [/اڈلی/gu, ' idli '],
  [/ویج|سبزی/gu, ' veg '],
  [/جین/gu, ' jain '],
  [/کم\s*مصالحہ|کم\s*تیز|ہلکا/gu, ' less spicy '],
  [/تیز|مصالحے\s*دار|چٹپٹا/gu, ' spicy '],
  [/میٹھا|مٹھائی|آئس\s*کریم/gu, ' dessert '],
  [/کھانا|لنچ/gu, ' lunch '],
  [/ڈنر/gu, ' dinner '],
  [/کے\s*اندر|سے\s*کم/gu, ' under '],
  [/روپے/gu, ' rs '],
  [/ممبئی/gu, ' mumbai '],
  [/بنگلورو/gu, ' bengaluru '],
  [/دہلی|نئی\s*دہلی/gu, ' delhi '],
  [/حیدرآباد/gu, ' hyderabad '],
  [/پونے/gu, ' pune '],
  [/چنئی/gu, ' chennai '],
  [/کارٹ\s*دکھائیں/gu, ' view cart '],
  [/آرڈر\s*کہاں/gu, ' track order '],
  [/منسوخ|کینسل/gu, ' cancel order '],
  [/ہٹائیں/gu, ' remove '],
  [/کارٹ/gu, ' cart '],
  [/مینو/gu, ' menu '],
  [/ریسٹورنٹ/gu, ' restaurant '],
  [/پریویو/gu, ' preview '],
  [/دکھائیں|تلاش/gu, ' search '],
  [/شامل\s*کریں|بھیجیں|آرڈر\s*کریں/gu, ' add '],
  [/چاہیے/gu, ' want '],
  [/مجھے|میرا/gu, ' '],
  [/ایک(?=\s|$)/gu, ' 1 '],
  [/دو(?=\s|$)/gu, ' 2 '],
  // Bengali (Bangla)
  [/পনির\s*বাটার\s*মশালা/gu, ' paneer butter masala '],
  [/বাটার\s*চিকেন/gu, ' butter chicken '],
  [/মশলা\s*ধোসা|মসালা\s*দোসা/gu, ' masala dosa '],
  [/গোলাপ\s*জামুন/gu, ' gulab jamun '],
  [/রসমালাই/gu, ' rasmalai '],
  [/পনির\s*বিরিয়ানি/gu, ' paneer biryani '],
  [/চিকেন\s*বিরিয়ানি/gu, ' chicken biryani '],
  [/বিরিয়ানি/gu, ' biryani '],
  [/পনির/gu, ' paneer '],
  [/চিকেন/gu, ' chicken '],
  [/ধোসা|দোসা/gu, ' dosa '],
  [/ইডলি/gu, ' idli '],
  [/ভেজ|নিরামিষ/gu, ' veg '],
  [/জৈন/gu, ' jain '],
  [/কম\s*ঝাল|হালকা/gu, ' less spicy '],
  [/ঝাল/gu, ' spicy '],
  [/মিষ্টি|আইসক্রিম/gu, ' dessert '],
  [/লাঞ্চ|খাবার|দুপুরের\s*খাবার/gu, ' lunch '],
  [/ডিনার|রাতের\s*খাবার/gu, ' dinner '],
  [/এর\s*মধ্যে|মধ্যে|কম/gu, ' under '],
  [/টাকা/gu, ' rs '],
  [/বেঙ্গালুরু|ব্যাঙ্গালোর/gu, ' bengaluru '],
  [/মুম্বাই/gu, ' mumbai '],
  [/পুনে/gu, ' pune '],
  [/দিল্লি/gu, ' delhi '],
  [/হায়দ্রাবাদ/gu, ' hyderabad '],
  [/চেন্নাই/gu, ' chennai '],
  [/কার্ট\s*দেখাও/gu, ' view cart '],
  [/অর্ডার\s*কোথায়/gu, ' track order '],
  [/বাতিল/gu, ' cancel order '],
  [/সরাও|বাদ\s*দাও/gu, ' remove '],
  [/কার্ট/gu, ' cart '],
  [/মেনু/gu, ' menu '],
  [/রেস্টুরেন্ট/gu, ' restaurant '],
  [/প্রিভিউ/gu, ' preview '],
  [/খোঁজো|দেখাও/gu, ' search '],
  [/যোগ\s*করো|অর্ডার\s*করো|দাও/gu, ' add '],
  [/চাই|লাগবে/gu, ' want '],
  [/আমার|আমাকে/gu, ' '],
  [/একটা|একটি|এক(?=\s|$)/gu, ' 1 '],
  [/দুটো|দুই(?=\s|$)/gu, ' 2 '],
  // Romanized Indian languages (Marathi, Kannada, Telugu, Tamil, Bengali)
  [/\b(pahije|paahije|hava|have|havi)\b/gi, ' want '],
  [/\b(dya|ghya|dakhva|dakhwa|pathva)\b/gi, ' show '],
  [/\b(changla|changli|changlya)\b/gi, ' good '],
  [/\b(tikhat|jhanjhanit)\b/gi, ' spicy '],
  [/\b(beku|kodi|kaavali|kavali|ivvandi|venum|vendum|kudunga|dao|chaichi|chai)\b/gi, ' want '],
  [/\b(ellide|ekkada|enga|engay|kothay)\b/gi, ' track order '],
  [/\b(ondu|oka|okati|oru|onnu|ekta|ektu)\b/gi, ' 1 '],
  [/\b(eradu|rendu|duto)\b/gi, ' 2 '],
  [/\b(oota|bhojanam|saapadu|khabar)\b/gi, ' lunch '],
  [/\b(mishti|sweetu|goad)\b/gi, ' dessert '],
  [/\b(khaara|kaaram|jhal)\b/gi, ' spicy '],
  [/\b(madhe|madhle|madhye|moddhe|ke\s*andar|ni\s*andar|chya\s*aat|lopu|olage|de\s*andar)\b/gi, ' under '],
  [/\b(taka|rupaye|rupaya|rupiya|rupiye|rupees|rupee)\b/gi, ' rs '],
  [/\b(joiye|joie|chahida|chaahida|venam|quiero|veux|möchte)\b/gi, ' want '],
  [/\b(khavanu|jamaan|bhojan|khaana|khana|comida|nourriture|essen)\b/gi, ' food '],
];

export function normalizeUserText(raw: string): string {
  let out = raw
    .toLowerCase()
    .replace(/[૦-૯]/gu, (ch) => String(ch.charCodeAt(0) - 0x0ae6))
    .replace(/[০-৯]/gu, (ch) => String(ch.charCodeAt(0) - 0x09e6))
    .replace(/[੦-੯]/gu, (ch) => String(ch.charCodeAt(0) - 0x0a66))
    .replace(/[൦-൯]/gu, (ch) => String(ch.charCodeAt(0) - 0x0d66))
    .replace(/[۰-۹]/gu, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/gu, (ch) => String(ch.charCodeAt(0) - 0x0660));
  for (const [re, rep] of MULTILINGUAL_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export interface ParsedFoodIntent {
  normalizedText: string;
  isDrinks: boolean;
  isIceCream: boolean;
  isDessert: boolean;
  isMealOrLight: boolean;
  isBrowseRequest: boolean;
  isAddToCartRequest: boolean;
  isSearchRestaurantsRequest: boolean;
  isGetMenuRequest: boolean;
  isPureRefinement: boolean;
  unsupportedItemRequested?: string;
  cityHint?: string;
  restaurantIdHint?: string;
  dishIdHint?: string;
  specificDishTokens: string[];
  cuisine?: string;
  requestedLabel: string;
  quantity: number;
  maxPrice?: number;
  maxEta?: number;
  minSpice?: number;
  maxSpice?: number;
  vegOnly: boolean;
  jainOnly: boolean;
  restaurantNameHint?: string;
  isTrulyVague: boolean;
}

const KNOWN_DISH_PHRASES: Array<{ phrase: string; tokens: string[]; label: string; cuisine?: string }> = [
  { phrase: 'hyderabadi chicken biryani', tokens: ['chicken', 'biryani'], label: 'Hyderabadi Chicken Biryani' },
  { phrase: 'chicken biryani', tokens: ['chicken', 'biryani'], label: 'chicken biryani' },
  { phrase: 'paneer biryani', tokens: ['paneer', 'biryani'], label: 'paneer biryani' },
  { phrase: 'mutton biryani', tokens: ['mutton', 'biryani'], label: 'mutton biryani' },
  { phrase: 'egg biryani', tokens: ['egg', 'biryani'], label: 'egg biryani' },
  { phrase: 'veg dum biryani', tokens: ['veg', 'biryani'], label: 'veg dum biryani' },
  { phrase: 'veg biryani', tokens: ['veg', 'biryani'], label: 'veg biryani' },
  { phrase: 'mysore masala dosa', tokens: ['mysore', 'dosa'], label: 'Mysore Masala Dosa' },
  { phrase: 'masala dosa', tokens: ['masala', 'dosa'], label: 'Masala Dosa' },
  { phrase: 'idli sambar', tokens: ['idli'], label: 'Idli Sambar' },
  { phrase: 'medu vada', tokens: ['medu', 'vada'], label: 'Medu Vada' },
  { phrase: 'rava upma', tokens: ['upma'], label: 'Rava Upma' },
  { phrase: 'jeera rice', tokens: ['jeera', 'rice'], label: 'Jeera Rice' },
  { phrase: 'lemon rice', tokens: ['lemon', 'rice'], label: 'Lemon Rice' },
  { phrase: 'egg fried rice', tokens: ['egg', 'fried rice'], label: 'Egg Fried Rice' },
  { phrase: 'schezwan fried rice', tokens: ['schezwan', 'rice'], label: 'Schezwan Fried Rice' },
  { phrase: 'fried rice', tokens: ['fried rice'], label: 'fried rice' },
  { phrase: 'paneer butter masala', tokens: ['paneer', 'butter masala'], label: 'Paneer Butter Masala' },
  { phrase: 'kadai paneer', tokens: ['kadai', 'paneer'], label: 'Kadai Paneer' },
  { phrase: 'chilli paneer', tokens: ['chilli', 'paneer'], label: 'Chilli Paneer' },
  { phrase: 'paneer tikka salad', tokens: ['paneer', 'salad'], label: 'Paneer Tikka Salad' },
  { phrase: 'butter chicken', tokens: ['butter', 'chicken'], label: 'Butter Chicken' },
  { phrase: 'chettinad chicken', tokens: ['chettinad', 'chicken'], label: 'Chettinad Chicken' },
  { phrase: 'chicken kathi roll', tokens: ['kathi', 'roll'], label: 'Chicken Kathi Roll' },
  { phrase: 'grilled chicken bowl', tokens: ['grilled', 'chicken'], label: 'Grilled Chicken Bowl' },
  { phrase: 'kung pao chicken', tokens: ['kung pao'], label: 'Kung Pao Chicken' },
  { phrase: 'veg hakka noodles', tokens: ['hakka', 'noodles'], label: 'Veg Hakka Noodles' },
  { phrase: 'veg manchurian', tokens: ['manchurian'], label: 'Veg Manchurian' },
  { phrase: 'dal makhani', tokens: ['dal', 'makhani'], label: 'Dal Makhani' },
  { phrase: 'aloo paratha', tokens: ['paratha'], label: 'Aloo Paratha' },
  { phrase: 'chole bhature', tokens: ['chole'], label: 'Chole Bhature' },
  { phrase: 'rogan josh', tokens: ['rogan'], label: 'Rogan Josh' },
  { phrase: 'prawn curry', tokens: ['prawn'], label: 'Prawn Curry' },
  { phrase: 'crab masala', tokens: ['crab'], label: 'Crab Masala' },
  { phrase: 'fish fry', tokens: ['fish'], label: 'Fish Fry' },
  { phrase: 'pav bhaji', tokens: ['pav bhaji'], label: 'Pav Bhaji' },
  { phrase: 'vada pav', tokens: ['vada pav'], label: 'Vada Pav' },
  { phrase: 'pani puri', tokens: ['pani puri'], label: 'Pani Puri' },
  { phrase: 'bhel puri', tokens: ['bhel puri'], label: 'Bhel Puri' },
  { phrase: 'sprouts chaat', tokens: ['sprouts'], label: 'Sprouts Chaat' },
  { phrase: 'quinoa salad', tokens: ['quinoa'], label: 'Quinoa Salad' },
  { phrase: 'millet khichdi', tokens: ['khichdi'], label: 'Millet Khichdi' },
  { phrase: 'veg thali', tokens: ['thali'], label: 'Veg Thali' },
  { phrase: 'gulab jamun', tokens: ['gulab jamun'], label: 'Gulab Jamun', cuisine: 'Desserts' },
  { phrase: 'chocolate brownie', tokens: ['brownie'], label: 'Chocolate Brownie', cuisine: 'Desserts' },
  { phrase: 'fruit custard', tokens: ['custard'], label: 'Fruit Custard', cuisine: 'Desserts' },
  { phrase: 'peanut chikki', tokens: ['chikki'], label: 'Peanut Chikki', cuisine: 'Desserts' },
  { phrase: 'rasmalai', tokens: ['rasmalai'], label: 'Rasmalai', cuisine: 'Desserts' },
  { phrase: 'dabeli', tokens: ['dabeli'], label: 'Dabeli', cuisine: 'Street Food' },
  // Broad single-token dishes
  { phrase: 'biryani', tokens: ['biryani'], label: 'biryani' },
  { phrase: 'dosa', tokens: ['dosa'], label: 'dosa' },
  { phrase: 'idli', tokens: ['idli'], label: 'idli' },
  { phrase: 'upma', tokens: ['upma'], label: 'upma' },
  { phrase: 'vada', tokens: ['vada'], label: 'vada' },
  { phrase: 'paneer', tokens: ['paneer'], label: 'paneer' },
  { phrase: 'chicken', tokens: ['chicken'], label: 'chicken' },
  { phrase: 'mutton', tokens: ['mutton'], label: 'mutton' },
  { phrase: 'noodles', tokens: ['noodles'], label: 'noodles' },
  { phrase: 'manchurian', tokens: ['manchurian'], label: 'manchurian' },
  { phrase: 'salad', tokens: ['salad'], label: 'salad' },
  { phrase: 'khichdi', tokens: ['khichdi'], label: 'khichdi' },
  { phrase: 'paratha', tokens: ['paratha'], label: 'paratha' },
  { phrase: 'thali', tokens: ['thali'], label: 'thali' },
  { phrase: 'rice', tokens: ['rice'], label: 'rice' },
  { phrase: 'brownie', tokens: ['brownie'], label: 'brownie', cuisine: 'Desserts' },
  { phrase: 'custard', tokens: ['custard'], label: 'custard', cuisine: 'Desserts' },
  { phrase: 'chikki', tokens: ['chikki'], label: 'chikki', cuisine: 'Desserts' },
  { phrase: 'chaat', tokens: ['chaat'], label: 'chaat', cuisine: 'Street Food' },
  { phrase: 'dal', tokens: ['dal'], label: 'dal' },
  { phrase: 'chole', tokens: ['chole'], label: 'chole bhature' },
];

export function extractCityHint(normText: string): string | undefined {
  const m = normText.match(/\b(bengaluru|bangalore|mumbai|bombay|delhi|new delhi|hyderabad|pune|chennai|madras)\b/i);
  if (!m) return undefined;
  const key = m[1].toLowerCase();
  if (key === 'bangalore') return 'Bengaluru';
  if (key === 'bombay') return 'Mumbai';
  if (key === 'new delhi' || key === 'delhi') return 'Delhi';
  if (key === 'madras') return 'Chennai';
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function extractQuantity(text: string): number {
  const wordMap: Record<string, number> = {
    one: 1, ek: 1,
    two: 2, do: 2,
    three: 3, teen: 3,
    four: 4, char: 4,
    five: 5, paanch: 5,
    six: 6,
    ten: 10, das: 10,
  };
  const beforeItem = text.match(/\b(\d{1,2})\s+(?:x\s+)?(?:plate|plates|order|orders|bowl|bowls|paneer|chicken|veg|biryani|dosa|masala|idli|vada|rice|thali|dessert|brownie|rasmalai|gulab|paratha|noodles|salad|roll|custard|chikki|pav|puri|chaat|khichdi|upma|dal|chole)/i);
  if (beforeItem) return Math.max(1, Math.min(50, Number(beforeItem[1])));
  const forMatch = text.match(/\bfor\s+(two|three|four|five|six|ten|\d{1,2})\b/i);
  if (forMatch) {
    const val = wordMap[forMatch[1].toLowerCase()] ?? Number(forMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.min(50, val);
  }
  const makeMatch = text.match(/\bmake\s+it\s+(one|two|three|four|five|ten|ek|do|teen|\d{1,2})\b/i);
  if (makeMatch) {
    const val = wordMap[makeMatch[1].toLowerCase()] ?? Number(makeMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.min(50, val);
  }
  const leadingNum = text.match(/(?:^|\b(?:order|get|want|need|buy|give|add|add_cart|add_to_cart)\s+)(\d{1,2})\b/i);
  if (leadingNum) return Math.max(1, Math.min(50, Number(leadingNum[1])));
  return 1;
}

const NON_FOOD_STOPWORDS = new Set([
  'i', 'me', 'my', 'mine', 'we', 'our', 'you', 'your', 'it', 'its', 'this', 'that', 'these', 'those',
  'want', 'need', 'would', 'like', 'love', 'craving', 'feeling', 'feel', 'order', 'add', 'buy', 'get', 'give',
  'show', 'list', 'find', 'search', 'suggest', 'recommend', 'pick', 'choose', 'select', 'put', 'send', 'deliver',
  'looking', 'ask', 'asking', 'check', 'view', 'open', 'make', 'set', 'change', 'swap', 'replace', 'keep', 'remove',
  'please', 'pls', 'plz', 'thanks', 'thank', 'hey', 'hi', 'hello', 'namaste', 'bro', 'yaar', 'genie', 'twiggy',
  'am', 'is', 'are', 'was', 'be', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'can', 'could', 'will',
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'for', 'from', 'in', 'on', 'at', 'by', 'with', 'without', 'into',
  'some', 'something', 'anything', 'nothing', 'everything', 'any', 'all', 'more', 'most', 'less', 'else', 'another',
  'good', 'nice', 'best', 'top', 'great', 'tasty', 'yummy', 'delicious', 'popular', 'trending', 'special', 'fresh',
  'available', 'open', 'near', 'nearby', 'here', 'there', 'now', 'today', 'tonight', 'urgent', 'quick', 'fast',
  'food', 'foods', 'dish', 'dishes', 'item', 'items', 'option', 'options', 'choice', 'choices', 'menu', 'restaurant',
  'restaurants', 'cart', 'preview', 'checkout', 'bill', 'budget', 'cheap', 'affordable', 'under', 'below', 'max',
  'within', 'above', 'over', 'less', 'than', 'min', 'mins', 'minute', 'minutes', 'arrives', 'arrive', 'arriving',
  'eta', 'time', 'rs', 'inr', 'rupees', 'price', 'people', 'person', 'two', 'three', 'four', 'five', 'six', 'ten',
  'one', 'ek', 'do', 'teen', 'char', 'paanch', 'das', 'karo', 'kardo', 'chahiye', 'dikhao', 'daalo', 'jodo',
  'bhej', 'bhejo', 'hai', 'ka', 'ki', 'ke', 'se', 'me', 'mei', 'ko', 'kuch', 'accha', 'acha', 'bhi', 'nahi',
  'no', 'not', 'only', 'just', 'free', 'allergy', 'allergic', 'avoid', 'avoids', 'peanut', 'peanuts', 'groundnut',
  'dairy', 'milk', 'lactose', 'gluten', 'wheat', 'soy', 'soya', 'egg', 'eggs', 'shellfish', 'nut', 'nuts',
  'veg', 'vegetarian', 'jain', 'nonveg', 'spicy', 'light', 'mild', 'hot', 'creamy', 'crispy', 'comfort',
  'bengaluru', 'bangalore', 'mumbai', 'bombay', 'delhi', 'hyderabad', 'pune', 'chennai', 'madras',
  'ok', 'okay', 'yes', 'yeah', 'yep', 'haan', 'sure', 'help', 'idk', 'whatever', 'they', 'surprise', 'hungry', 'bhook',
  'mujhe', 'mera', 'meri', 'mere', 'aaj', 'abhi', 'kya', 'kaun', 'koi', 'wala', 'wali', 'wale', 'batao', 'bata', 'bataiye', 'sujhao',
  'de', 'dedo', 'pe', 'par', 'tak', 'kitna', 'kitne', 'kahan', 'liye', 'saath', 'track', 'cancel', 'swap', 'make',
  'mane', 'maru', 'tamne', 'che', 'chhe', 'rupiya', 'khavanu', 'joiye', 'mainu', 'menu', 'chahida', 'enikku',
  'venam', 'khabar', 'amar', 'amake', 'quiero', 'para', 'por', 'favor', 'avec', 'sans', 'pour', 'bitte', 'und',
  'actually', 'basically', 'honestly', 'really', 'simply', 'maybe', 'probably', 'very', 'too', 'much', 'rather', 'cold', 'warm',
  'hone', 'hona', 'honi', 'mein', 'andar', 'achha', 'bina', 'toh', 'nako', 'naahi', 'nahin', 'hain', 'hogi', 'hoga',
  'kar', 'karna', 'karni', 'karne', 'mann', 'khaane', 'khane', 'moongphali', 'shengdane', 'illa', 'ledu', 'illai',
]);

function extractResidualFoodTokens(normText: string): string[] {
  return normText
    .replace(/\b[rd]\d{3,4}\b/gi, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !NON_FOOD_STOPWORDS.has(tok))
    .slice(0, 4);
}

export function parseFoodIntent(rawMessage: string, userDiet: Diet): ParsedFoodIntent {
  const norm = normalizeUserText(rawMessage);
  const cityHint = extractCityHint(norm);
  const restaurantIdHint = rawMessage.match(/\b(R\d{3})\b/i)?.[1]?.toUpperCase();
  const dishIdHint = rawMessage.match(/\b(D\d{4})\b/i)?.[1]?.toUpperCase();

  const isDrinks = /\b(drink|drinks|beverage|beverages|juice|lassi|chai|tea|coffee|shake|milkshake|soda|cooler|lemonade|buttermilk|mojito)\b/.test(norm);
  const isIceCream = /\bice cream\b/.test(norm);
  const isDessert = isIceCream || /\b(dessert|cake|brownie|custard|gulab jamun|rasmalai|chikki)\b/.test(norm);
  const isMealOrLight =
    /\b(meal|meals|lunch|dinner|breakfast|light|healthy|filling|savory|snack|snacks|quick)\b/.test(norm) &&
    !isDessert &&
    !isDrinks;

  const isSearchRestaurantsRequest =
    /\b(search[_\s]+restaurants?|find restaurants?|list restaurants?|show restaurants?|suggest restaurants?|recommend restaurants?|which restaurants?)\b/.test(norm) ||
    (/\brestaurants?\b/.test(norm) && (Boolean(cityHint) || /\b(search|find|show|list|near|all|suggest|recommend|good)\b/.test(norm)));

  const isGetMenuRequest =
    /\b(get[_\s]+menu|show\s+menu|view\s+menu|open\s+menu)\b/.test(norm) ||
    (/\bmenu\b/.test(norm) && (Boolean(restaurantIdHint) || /\bmenu\s+(?:of|for|from)\b/.test(norm)));

  const maxPriceMatch =
    norm.match(/(?:under|below|max|within|less than|<=?)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i) ??
    norm.match(/(?:₹|rs\.?|inr)?\s*(\d{2,5})\s*(?:rs\.?|inr)?\s*(?:under|below|max|within|ke andar)/i);
  const maxPrice = maxPriceMatch ? Number(maxPriceMatch[1]) : undefined;
  const maxEtaMatch = norm.match(/(?:in|within|under|arrives in)\s*(\d{1,3})\s*(?:min|mins|minutes)/i);
  const maxEta = maxEtaMatch ? Number(maxEtaMatch[1]) : undefined;

  const minSpice = /\bspicy\b/.test(norm) && !/\b(less spicy|not spicy|not too spicy)\b/.test(norm) ? 3 : undefined;
  const maxSpice = /\b(light|not spicy|not too spicy|less spicy|mild)\b/.test(norm) ? 2 : undefined;
  const vegOnly = /\b(veg|vegetarian)\b/.test(norm);
  const jainOnly = /\bjain\b/.test(norm) || userDiet === 'jain';
  const unsupportedGlobalMatch = norm.match(
    /\b(pizza|pizzas|burger|burgers|pasta|sushi|taco|tacos|momos|sandwich|shawarma|ramen|cheesecake)\b/i,
  );
  const unsupportedWord = unsupportedGlobalMatch?.[1]?.toLowerCase();
  const restNameMatch =
    rawMessage.match(/\b(?:from|of)\s+([a-z][a-z\s'&-]{2,35}\d+)\b/i) ??
    norm.match(/\b(?:menu\s+(?:of|for)|restaurant\s+)([a-z][a-z\s'&-]{2,35}\d*)\b/i);
  const restaurantNameHint = restNameMatch?.[1]?.trim();

  let cuisine: string | undefined;
  if (isDessert) cuisine = 'Desserts';
  else if (/\bchinese\b/.test(norm)) cuisine = 'Chinese';
  else if (/\bsouth indian\b/.test(norm)) cuisine = 'South Indian';
  else if (/\bnorth indian\b/.test(norm)) cuisine = 'North Indian';
  else if (/\bstreet food|chaat\b/.test(norm)) cuisine = 'Street Food';
  else if (/\bseafood|prawn|fish|crab\b/.test(norm)) cuisine = 'Seafood';

  let matchedPhrase: (typeof KNOWN_DISH_PHRASES)[number] | undefined;
  for (const entry of KNOWN_DISH_PHRASES) {
    if (norm.includes(entry.phrase)) {
      matchedPhrase = entry;
      if (!cuisine && entry.cuisine) cuisine = entry.cuisine;
      break;
    }
  }

  const residualTokens =
    !matchedPhrase &&
    !dishIdHint &&
    !restaurantIdHint &&
    !restaurantNameHint &&
    !isSearchRestaurantsRequest &&
    !isGetMenuRequest &&
    !isDrinks &&
    !isDessert &&
    !isMealOrLight &&
    !cuisine
      ? extractResidualFoodTokens(norm)
      : [];

  const specificDishTokens = matchedPhrase?.tokens ?? residualTokens;
  const unsupportedItemRequested =
    unsupportedWord && matchedPhrase
      ? `${matchedPhrase.label} ${unsupportedWord}`.trim()
      : unsupportedWord && residualTokens.includes(unsupportedWord)
        ? unsupportedWord
        : undefined;
  const isPureRefinement = Boolean(
    (maxPrice !== undefined ||
      maxEta !== undefined ||
      minSpice !== undefined ||
      maxSpice !== undefined ||
      vegOnly ||
      /\bjain\b/.test(norm) ||
      cityHint) &&
      !matchedPhrase &&
      residualTokens.length === 0 &&
      !isDessert &&
      !isDrinks &&
      !isMealOrLight &&
      !cuisine &&
      !isSearchRestaurantsRequest &&
      !isGetMenuRequest &&
      !dishIdHint &&
      !restaurantIdHint &&
      !restaurantNameHint,
  );
  const hasExplicitAddVerb =
    /\b(add[_\s]+to[_\s]+cart|add[_\s]+cart|add|put\s+in\s+cart|jodo|daalo|ghala)\b/.test(norm) &&
    !/^\s*(add more|more items|add more items)\s*$/.test(norm);
  const hasWantWithQtyAndDish =
    /\bwant\b/.test(norm) &&
    /\b\d{1,2}\b/.test(norm) &&
    (Boolean(matchedPhrase || dishIdHint) || specificDishTokens.length > 0) &&
    !/\b(show|list|options|suggest|search)\b/.test(norm);
  const hasExplicitDirectQtyOrder =
    /\b(order|buy)\s+\d{1,2}\b/.test(norm) ||
    /\bfor\s+(two|three|four|five|ten|\d{1,2})\b/.test(norm) ||
    /\bunder\s+\d+\s+.*in\s+\d+\s+min/.test(norm) ||
    ((Boolean(matchedPhrase || dishIdHint) || specificDishTokens.length > 0) &&
      /\b(order|buy|add|add_cart|add_to_cart|want)\s+(?:\d{1,2}|a|an)\b/.test(norm)) ||
    hasWantWithQtyAndDish ||
    (hasExplicitAddVerb && (Boolean(matchedPhrase || dishIdHint || restaurantIdHint) || specificDishTokens.length > 0));

  const isAddToCartRequest =
    !isSearchRestaurantsRequest &&
    !isGetMenuRequest &&
    !isIceCream &&
    !isDrinks &&
    (hasExplicitAddVerb || hasWantWithQtyAndDish) &&
    (Boolean(matchedPhrase || dishIdHint) || specificDishTokens.length > 0 || /\b\d{1,2}\b/.test(norm));

  const isBrowseRequest =
    isIceCream ||
    isDrinks ||
    isSearchRestaurantsRequest ||
    isGetMenuRequest ||
    /\b(show|list|options|available|suggest|recommend|choices|what.*have|menu|ask for|give me some|looking for)\b/.test(norm) ||
    !hasExplicitDirectQtyOrder;

  const requestedLabel = isDrinks
    ? 'drinks / beverages'
    : isIceCream
      ? 'ice cream / desserts'
      : matchedPhrase?.label ??
        (residualTokens.length > 0 ? residualTokens.join(' ') : undefined) ??
        restaurantNameHint ??
        restaurantIdHint ??
        cuisine ??
        (isMealOrLight ? 'light / savory meal' : minSpice ? 'spicy dishes' : 'matching dishes');

  const hasFoodSignal = Boolean(
    isDrinks ||
      isDessert ||
      isMealOrLight ||
      isSearchRestaurantsRequest ||
      isGetMenuRequest ||
      isAddToCartRequest ||
      cuisine ||
      matchedPhrase ||
      residualTokens.length > 0 ||
      dishIdHint ||
      restaurantIdHint ||
      restaurantNameHint ||
      minSpice ||
      maxSpice ||
      cityHint ||
      /\b(creamy|crispy|comfort)\b/.test(norm) ||
      vegOnly ||
      /\bjain\b/.test(norm) ||
      maxPrice ||
      maxEta,
  );

  const cleanedNorm = norm
    .replace(/^(?:show me|suggest|give me|find me|i want to)\s+/i, '')
    .replace(/[.!?,]/g, '')
    .trim();

  const isTrulyVague =
    !hasFoodSignal &&
    (/^(hi|hello|hey|namaste|something nice|something good|anything good|food|hungry|bhook lagi|surprise me|order food|kuch bhi|kuch accha|idk|help|order more|order more items|add more|add more items|more items|more food|more)$/.test(
      cleanedNorm,
    ) ||
      /\b(hungry|bhookh?|suggest something|something nice|something good|anything good|surprise me|what should i eat|what to eat|kuch bhi|kuch accha|kya khaun|kya khau)\b/.test(
        cleanedNorm,
      ) ||
      norm.split(/\s+/).filter(Boolean).length <= 2);

  return {
    normalizedText: norm,
    isDrinks,
    isIceCream,
    isDessert,
    isMealOrLight,
    isBrowseRequest,
    isAddToCartRequest,
    isSearchRestaurantsRequest,
    isGetMenuRequest,
    isPureRefinement,
    unsupportedItemRequested,
    cityHint,
    restaurantIdHint,
    dishIdHint,
    specificDishTokens,
    cuisine,
    requestedLabel,
    quantity: extractQuantity(norm),
    maxPrice,
    maxEta,
    minSpice,
    maxSpice,
    vegOnly,
    jainOnly,
    restaurantNameHint,
    isTrulyVague,
  };
}

export interface MatchedDishResult extends DishWithMeta {
  matchScore: number;
}

export async function findMatchingDishesInDb(
  db: TwiggyDb,
  user: UserProfile,
  intent: ParsedFoodIntent,
  options: {
    city?: string;
    excludeAllergens?: string[];
    excludeDishIds?: string[];
    excludeDishNames?: string[];
    limit?: number;
  } = {},
): Promise<MatchedDishResult[]> {
  const excludedIds = new Set((options.excludeDishIds ?? []).map((id) => id.toUpperCase()));
  const excludedNames = new Set((options.excludeDishNames ?? []).map((n) => n.toLowerCase().trim()));
  const targetCity =
    options.city ??
    intent.cityHint ??
    (intent.dishIdHint || intent.restaurantIdHint ? 'all' : user.city);
  const effectiveDiet: Diet = intent.jainOnly
    ? 'jain'
    : intent.vegOnly && (user.diet === 'nonveg' || user.diet === 'eggetarian')
      ? 'veg'
      : user.diet;
  const effectiveAllergens = normalizeAllergens([...user.allergens, ...(options.excludeAllergens ?? [])]);

  const rows =
    targetCity.toLowerCase() === 'all'
      ? await db.query<{
          id: string;
          restaurant_id: string;
          name: string;
          veg_type: VegType;
          jain_friendly: boolean;
          spice_level: number;
          allergens_json: string;
          price: number;
          prep_minutes: number;
          rating: number;
          r_name: string;
          r_city: string;
          r_cuisine: string;
          r_open: boolean;
          r_lat: number;
          r_lng: number;
        }>(
          `SELECT d.*, r.name AS r_name, r.city AS r_city, r.cuisine AS r_cuisine, r.is_open AS r_open, r.lat AS r_lat, r.lng AS r_lng
           FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id WHERE r.is_open = TRUE`,
        )
      : await db.query<{
          id: string;
          restaurant_id: string;
          name: string;
          veg_type: VegType;
          jain_friendly: boolean;
          spice_level: number;
          allergens_json: string;
          price: number;
          prep_minutes: number;
          rating: number;
          r_name: string;
          r_city: string;
          r_cuisine: string;
          r_open: boolean;
          r_lat: number;
          r_lng: number;
        }>(
          `SELECT d.*, r.name AS r_name, r.city AS r_city, r.cuisine AS r_cuisine, r.is_open AS r_open, r.lat AS r_lat, r.lng AS r_lng
           FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id WHERE r.is_open = TRUE AND LOWER(r.city) = LOWER($1)`,
          [targetCity],
        );

  const matches: MatchedDishResult[] = [];
  for (const row of rows) {
    if (excludedIds.has(row.id.toUpperCase())) continue;
    const baseRowName = row.name.replace(/\s*\((regular|large|combo|special)\)\s*/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (excludedNames.has(baseRowName) || excludedNames.has(row.name.toLowerCase())) continue;
    const allergens = normalizeAllergens(JSON.parse(row.allergens_json || '[]') as string[]);
    const safety = evaluateDishSafety(
      { name: row.name, vegType: row.veg_type, jainFriendly: Boolean(row.jain_friendly), allergens },
      { diet: effectiveDiet, allergens: effectiveAllergens },
    );
    if (!safety.safe) continue;

    const lowerName = row.name.toLowerCase();
    const lowerRest = row.r_name.toLowerCase();
    const lowerCuisine = row.r_cuisine.toLowerCase();

    // Never return desserts when the user asked for a meal/lunch/dinner/light savory item!
    if (intent.isMealOrLight && !intent.isDessert && (lowerCuisine === 'desserts' || DESSERT_DISH_RE.test(lowerName))) {
      continue;
    }

    let score = 0;

    // 0. Exact Dish ID or Restaurant ID hint
    if (intent.dishIdHint) {
      if (row.id.toUpperCase() === intent.dishIdHint) score += 150;
      else continue;
    }
    if (intent.restaurantIdHint) {
      if (row.restaurant_id.toUpperCase() === intent.restaurantIdHint) score += 100;
      else continue;
    }

    // 1. Restaurant hint explicitly requested ("from Spice House 7")
    if (intent.restaurantNameHint) {
      if (lowerRest.includes(intent.restaurantNameHint.toLowerCase())) score += 80;
      else continue;
    }

    // 2. Specific dish tokens MUST match the DISH NAME (never accidentally match restaurant name like "Biryani Express"!)
    if (intent.specificDishTokens.length > 0) {
      const matchedCount = intent.specificDishTokens.filter((tok) => lowerName.includes(tok)).length;
      if (matchedCount === intent.specificDishTokens.length) {
        score += 100 + matchedCount * 10;
      } else {
        continue; // Strictly reject dishes that don't match what the user asked for!
      }
    } else if (intent.isDessert) {
      if (DESSERT_DISH_RE.test(lowerName) || lowerCuisine === 'desserts') score += 70;
      else continue;
    } else if (intent.cuisine) {
      if (lowerCuisine === intent.cuisine.toLowerCase()) score += 60;
      else continue;
    } else if (intent.normalizedText.includes('creamy') && /\b(butter masala|dal makhani|rasmalai|custard|paneer)\b/.test(lowerName)) {
      score += 60;
    } else if (intent.normalizedText.includes('crispy') && /\b(dosa|vada|bhature|fish fry|bhel|pani puri)\b/.test(lowerName)) {
      score += 60;
    } else if (intent.normalizedText.includes('comfort') && /\b(khichdi|dal|thali|paratha|idli|upma)\b/.test(lowerName)) {
      score += 60;
    } else if (intent.isMealOrLight) {
      if (intent.normalizedText.includes('light') && (LIGHT_MEAL_DISH_RE.test(lowerName) || lowerCuisine === 'healthy')) {
        score += 60;
      } else if (!DESSERT_DISH_RE.test(lowerName)) {
        score += 35;
      } else {
        continue;
      }
    }

    const distanceKm = haversineDistanceKm(user.lat, user.lng, Number(row.r_lat), Number(row.r_lng));
    const { travelMinutes, etaMinutes } = computeEta(Number(row.prep_minutes), distanceKm);

    if (typeof intent.maxPrice === 'number' && Number(row.price) > intent.maxPrice) continue;
    if (typeof intent.maxEta === 'number' && etaMinutes > intent.maxEta) continue;
    if (typeof intent.minSpice === 'number' && Number(row.spice_level) < intent.minSpice) continue;
    if (typeof intent.maxSpice === 'number' && Number(row.spice_level) > intent.maxSpice) continue;

    matches.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      restaurantName: row.r_name,
      restaurantIsOpen: Boolean(row.r_open),
      restaurantCity: row.r_city,
      cuisine: row.r_cuisine,
      name: row.name,
      vegType: row.veg_type,
      jainFriendly: Boolean(row.jain_friendly),
      spiceLevel: Number(row.spice_level),
      allergens,
      price: Number(row.price),
      prepMinutes: Number(row.prep_minutes),
      travelMinutes,
      etaMinutes,
      distanceKm,
      rating: Number(row.rating),
      safeForUser: true,
      blockedReasons: [],
      matchScore: score + Number(row.rating) * 5,
    });
  }

  matches.sort((a, b) => b.matchScore - a.matchScore || b.rating - a.rating || a.price - b.price);
  return matches.slice(0, options.limit ?? 12);
}
