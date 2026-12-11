// Pure helpers shared by the service worker, content script, popup and test.js.
(() => {
  const SECRET = [
    /\bhttps?:\/\/\S+|\bwww\.\S+/gi,
    /[^\s@]+@[^\s@]+\.[^\s@]+/g,
    /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
    /\b(?:sk-|ghp_|AIza)[\w-]+/g,
    /(?<!\S)(?=\S*\d)(?=\S*[A-Za-z])\S{20,}/g, // long mixed letter+digit run
  ];
  const hasSecret = text => SECRET.some(re => text.search(re) !== -1);
  const maskSecrets = text => SECRET.reduce((t, re) => t.replace(re, '[hidden]'), text);

  // Mask before cutting, so a token on the window edge cannot leak its tail.
  function contextAround(before, selected, after) {
    const clean = s => maskSecrets(s).replace(/\s+/g, ' ');
    return (clean(before.slice(-5000)).slice(-600) + clean(selected) + clean(after.slice(0, 5000)).slice(0, 600)).trim();
  }

  function checkText(text, max) {
    if (!text.trim()) return 'empty';
    if (text.length > max) return 'long';
    return hasSecret(text) ? 'secret' : null;
  }

  function addHistory(list, item) {
    const rest = list.filter(x => !(x.type === item.type && x.source === item.source));
    let same = 0;
    return [item, ...rest].filter(x => x.type !== item.type || ++same <= 30);
  }

  // Several history lists as one, newest first. An entry and its own sheet row share type, source and time:
  // the first list's copy is kept (pass the local one first, it has the full result).
  // One entry and its sheet row(s) share this key; selection and delete use it too.
  const historyKey = x => `${x.type}|${x.source}|${x.time}`;
  function mergeHistory(...lists) {
    const seen = new Set();
    return lists.flat().filter(x => { const k = historyKey(x); return !seen.has(k) && seen.add(k); })
      .sort((a, b) => b.time - a.time);
  }

  function placeBox(rect, box, view) {
    const left = Math.max(8, Math.min(rect.left, view.w - box.w - 8));
    let top = rect.bottom + 6;
    if (top + box.h > view.h - 8) top = rect.top - box.h - 6;
    return { left, top: Math.max(8, Math.min(top, view.h - box.h - 8)) };
  }

  function errorKind(status, message = '') {
    if (message === 'NO_KEY') return 'nokey';
    if (status === 429) return 'quota';
    if (status === 503) return 'overloaded';
    if (status === 401 || status === 403 || (status === 400 && /api.?key/i.test(message))) return 'badkey';
    return 'other';
  }

  function errorText({ kind, message = '' }) {
    const wait = /retry in ([\d.]+)s/i.exec(message);
    return {
      secret: 'Not sent: this looks like a password, key or private address.',
      long: 'Text is too long.',
      empty: 'Nothing to translate yet.',
      nokey: 'Add an API key to use this feature.',
      badkey: 'This key isn\'t valid.',
      busy: 'Google is limiting requests. Try again in a few minutes.',
      network: 'Couldn’t reach the translation service. Check your connection and try again.',
      timeout: 'This took too long. Try again.',
      overloaded: 'The AI models are busy right now. Try again in a moment.',
      quota: wait ? `Free quota used up. Try again in ${Math.ceil(wait[1])} seconds.` : 'Free quota used up. Try again later.',
    }[kind] || 'Couldn’t translate. Try again.';
  }

  // Google sign-in/Sheets failures in plain words; null when the user just closed the window.
  function syncErrorText(message = '') {
    if (/NO_DRIVE_SCOPE|insufficient authentication scopes/i.test(message))
      return 'You didn’t allow saving to Google Drive. Sign in again and tick "See, edit, create… Google Drive files" to sync.';
    if (/did not approve|cancel|closed|access_denied/i.test(message)) return null;
    if (/WRONG_ACCOUNT/.test(message))
      return 'You picked a different Google account. Sign in with the account you sync with, or disconnect to switch accounts.';
    if (/interaction.required|login_required|consent_required|HTTP 401|invalid authentication/i.test(message)) return 'Sign in to Google again.';
    if (/failed to fetch|network|timeout|abort/i.test(message)) return 'Couldn’t reach Google. Check your connection and try again.';
    if (/HTTP 403|permission/i.test(message)) return 'Google denied access. Try signing in again.';
    return 'Couldn’t reach Google. Try again.';
  }

  // Every language Google Translate offers: [code it takes, picker label, English name]. The common ones come first.
  const LANGS = [
    ['vi', 'Tiếng Việt', 'Vietnamese'], ['en', 'English', 'English'], ['ja', '日本語', 'Japanese'],
    ['ko', '한국어', 'Korean'], ['zh-CN', '中文 (简体)', 'Chinese (Simplified)'],
    ['zh-TW', '中文 (繁體)', 'Chinese (Traditional)'], ['th', 'ไทย', 'Thai'], ['id', 'Bahasa Indonesia', 'Indonesian'],
    ['hi', 'हिन्दी', 'Hindi'], ['fr', 'Français', 'French'], ['de', 'Deutsch', 'German'],
    ['es', 'Español', 'Spanish'], ['pt', 'Português', 'Portuguese (Brazil)'], ['it', 'Italiano', 'Italian'],
    ['ru', 'Русский', 'Russian'], ['ar', 'العربية', 'Arabic'], ['ab', 'Abkhaz', 'Abkhaz'],
    ['ace', 'Acehnese', 'Acehnese'], ['ach', 'Acholi', 'Acholi'], ['aa', 'Afar', 'Afar'],
    ['af', 'Afrikaans', 'Afrikaans'], ['sq', 'Albanian – shqip', 'Albanian'], ['alz', 'Alur', 'Alur'],
    ['am', 'Amharic – አማርኛ', 'Amharic'], ['hy', 'Armenian – հայերեն', 'Armenian'],
    ['as', 'Assamese – অসমীয়া', 'Assamese'], ['av', 'Avar', 'Avar'], ['awa', 'Awadhi', 'Awadhi'],
    ['ay', 'Aymara', 'Aymara'], ['az', 'Azerbaijani – azərbaycan', 'Azerbaijani'], ['ban', 'Balinese', 'Balinese'],
    ['bal', 'Baluchi', 'Baluchi'], ['bm', 'Bambara – bamanakan', 'Bambara'], ['bci', 'Baoulé', 'Baoulé'],
    ['ba', 'Bashkir – башҡорт', 'Bashkir'], ['eu', 'Basque – euskara', 'Basque'],
    ['btx', 'Batak Karo', 'Batak Karo'], ['bts', 'Batak Simalungun', 'Batak Simalungun'],
    ['bbc', 'Batak Toba', 'Batak Toba'], ['be', 'Belarusian – беларуская', 'Belarusian'],
    ['bem', 'Bemba – Ichibemba', 'Bemba'], ['bn', 'Bengali – বাংলা', 'Bengali'], ['bew', 'Betawi', 'Betawi'],
    ['bho', 'Bhojpuri – भोजपुरी', 'Bhojpuri'], ['bik', 'Bikol', 'Bikol'], ['bs', 'Bosnian – bosanski', 'Bosnian'],
    ['br', 'Breton – brezhoneg', 'Breton'], ['bg', 'Bulgarian – български', 'Bulgarian'],
    ['bua', 'Buryat – буряад', 'Buryat'], ['yue', 'Cantonese – 粵語', 'Cantonese'],
    ['ca', 'Catalan – català', 'Catalan'], ['ceb', 'Cebuano', 'Cebuano'], ['ch', 'Chamorro', 'Chamorro'],
    ['ce', 'Chechen – нохчийн', 'Chechen'], ['ny', 'Chichewa', 'Chichewa'], ['chk', 'Chuukese', 'Chuukese'],
    ['cv', 'Chuvash – чӑваш чӗлхи', 'Chuvash'], ['co', 'Corsican', 'Corsican'],
    ['crh', 'Crimean Tatar (Cyrillic)', 'Crimean Tatar (Cyrillic)'],
    ['crh-Latn', 'Crimean Tatar (Latin)', 'Crimean Tatar (Latin)'], ['hr', 'Croatian – hrvatski', 'Croatian'],
    ['cs', 'Czech – čeština', 'Czech'], ['da', 'Danish – dansk', 'Danish'], ['fa-AF', 'Dari', 'Dari'],
    ['dv', 'Dhivehi', 'Dhivehi'], ['din', 'Dinka', 'Dinka'], ['doi', 'Dogri – डोगरी', 'Dogri'],
    ['dov', 'Dombe', 'Dombe'], ['nl', 'Dutch – Nederlands', 'Dutch'], ['dyu', 'Dyula', 'Dyula'],
    ['dz', 'Dzongkha – རྫོང་ཁ', 'Dzongkha'], ['eo', 'Esperanto', 'Esperanto'],
    ['et', 'Estonian – eesti', 'Estonian'], ['ee', 'Ewe – eʋegbe', 'Ewe'], ['fo', 'Faroese – føroyskt', 'Faroese'],
    ['fj', 'Fijian', 'Fijian'], ['tl', 'Filipino', 'Filipino'], ['fi', 'Finnish – suomi', 'Finnish'],
    ['fon', 'Fon', 'Fon'], ['fr-CA', 'French (Canada)', 'French (Canada)'], ['fy', 'Frisian – Frysk', 'Frisian'],
    ['fur', 'Friulian – furlan', 'Friulian'], ['ff', 'Fulani – Pulaar', 'Fulani'], ['gaa', 'Ga – Gã', 'Ga'],
    ['gl', 'Galician – galego', 'Galician'], ['ka', 'Georgian – ქართული', 'Georgian'],
    ['el', 'Greek – Ελληνικά', 'Greek'], ['gn', 'Guarani', 'Guarani'], ['gu', 'Gujarati – ગુજરાતી', 'Gujarati'],
    ['ht', 'Haitian Creole', 'Haitian Creole'], ['cnh', 'Hakha Chin', 'Hakha Chin'], ['ha', 'Hausa', 'Hausa'],
    ['haw', 'Hawaiian – ʻŌlelo Hawaiʻi', 'Hawaiian'], ['iw', 'Hebrew – עברית', 'Hebrew'],
    ['hil', 'Hiligaynon', 'Hiligaynon'], ['hmn', 'Hmong', 'Hmong'], ['hu', 'Hungarian – magyar', 'Hungarian'],
    ['hrx', 'Hunsrik', 'Hunsrik'], ['iba', 'Iban', 'Iban'], ['is', 'Icelandic – íslenska', 'Icelandic'],
    ['ig', 'Igbo', 'Igbo'], ['ilo', 'Ilocano', 'Ilocano'], ['iu-Latn', 'Inuktut (Latin)', 'Inuktut (Latin)'],
    ['iu', 'Inuktut (Syllabics)', 'Inuktut (Syllabics)'], ['ga', 'Irish – Gaeilge', 'Irish'],
    ['jam', 'Jamaican Patois', 'Jamaican Patois'], ['jw', 'Javanese – Jawa', 'Javanese'],
    ['kac', 'Jingpo', 'Jingpo'], ['kl', 'Kalaallisut', 'Kalaallisut'], ['kn', 'Kannada – ಕನ್ನಡ', 'Kannada'],
    ['kr', 'Kanuri', 'Kanuri'], ['pam', 'Kapampangan', 'Kapampangan'], ['kk', 'Kazakh – қазақ тілі', 'Kazakh'],
    ['kha', 'Khasi', 'Khasi'], ['km', 'Khmer – ខ្មែរ', 'Khmer'], ['cgg', 'Kiga – Rukiga', 'Kiga'],
    ['kg', 'Kikongo', 'Kikongo'], ['rw', 'Kinyarwanda – Ikinyarwanda', 'Kinyarwanda'], ['ktu', 'Kituba', 'Kituba'],
    ['trp', 'Kokborok', 'Kokborok'], ['kv', 'Komi', 'Komi'], ['gom', 'Konkani – कोंकणी', 'Konkani'],
    ['kri', 'Krio', 'Krio'], ['ku', 'Kurdish (Kurmanji) – kurdî (kurmancî)', 'Kurdish (Kurmanji)'],
    ['ckb', 'Kurdish (Sorani) – کوردیی ناوەندی', 'Kurdish (Sorani)'], ['ky', 'Kyrgyz – кыргызча', 'Kyrgyz'],
    ['lo', 'Lao – ລາວ', 'Lao'], ['ltg', 'Latgalian', 'Latgalian'], ['la', 'Latin', 'Latin'],
    ['lv', 'Latvian – latviešu', 'Latvian'], ['lij', 'Ligurian – ligure', 'Ligurian'],
    ['li', 'Limburgish', 'Limburgish'], ['ln', 'Lingala – lingála', 'Lingala'],
    ['lt', 'Lithuanian – lietuvių', 'Lithuanian'], ['lmo', 'Lombard', 'Lombard'], ['lg', 'Luganda', 'Luganda'],
    ['luo', 'Luo – Dholuo', 'Luo'], ['lb', 'Luxembourgish – Lëtzebuergesch', 'Luxembourgish'],
    ['mk', 'Macedonian – македонски', 'Macedonian'], ['mad', 'Madurese', 'Madurese'],
    ['mai', 'Maithili – मैथिली', 'Maithili'], ['mak', 'Makassar', 'Makassar'], ['mg', 'Malagasy', 'Malagasy'],
    ['ms', 'Malay – Melayu', 'Malay'], ['ms-Arab', 'Malay (Jawi)', 'Malay (Jawi)'],
    ['ml', 'Malayalam – മലയാളം', 'Malayalam'], ['mt', 'Maltese – Malti', 'Maltese'], ['mam', 'Mam', 'Mam'],
    ['gv', 'Manx – Gaelg', 'Manx'], ['mi', 'Maori – Māori', 'Maori'], ['mr', 'Marathi – मराठी', 'Marathi'],
    ['mh', 'Marshallese', 'Marshallese'], ['mwr', 'Marwadi', 'Marwadi'],
    ['mfe', 'Mauritian Creole – kreol morisien', 'Mauritian Creole'], ['chm', 'Meadow Mari', 'Meadow Mari'],
    ['mni-Mtei', 'Meiteilon (Manipuri)', 'Meiteilon (Manipuri)'], ['min', 'Minang', 'Minang'],
    ['lus', 'Mizo', 'Mizo'], ['mn', 'Mongolian – монгол', 'Mongolian'],
    ['my', 'Myanmar (Burmese) – မြန်မာ', 'Myanmar (Burmese)'],
    ['nhe', 'Nahuatl (Eastern Huasteca)', 'Nahuatl (Eastern Huasteca)'], ['ndc-ZW', 'Ndau', 'Ndau'],
    ['nr', 'Ndebele (South)', 'Ndebele (South)'], ['new', 'Nepalbhasa (Newari)', 'Nepalbhasa (Newari)'],
    ['ne', 'Nepali – नेपाली', 'Nepali'], ['bm-Nkoo', 'NKo', 'NKo'], ['no', 'Norwegian – norsk', 'Norwegian'],
    ['nus', 'Nuer – Thok Nath', 'Nuer'], ['oc', 'Occitan', 'Occitan'],
    ['or', 'Odia (Oriya) – ଓଡ଼ିଆ', 'Odia (Oriya)'], ['om', 'Oromo – Oromoo', 'Oromo'],
    ['os', 'Ossetian – ирон', 'Ossetian'], ['pag', 'Pangasinan', 'Pangasinan'], ['pap', 'Papiamento', 'Papiamento'],
    ['ps', 'Pashto – پښتو', 'Pashto'], ['fa', 'Persian – فارسی', 'Persian'], ['pl', 'Polish – polski', 'Polish'],
    ['pt-PT', 'Portuguese (Portugal)', 'Portuguese (Portugal)'],
    ['pa', 'Punjabi (Gurmukhi) – ਪੰਜਾਬੀ', 'Punjabi (Gurmukhi)'],
    ['pa-Arab', 'Punjabi (Shahmukhi)', 'Punjabi (Shahmukhi)'], ['qu', 'Quechua – Runasimi', 'Quechua'],
    ['kek', 'Qʼeqchiʼ', 'Qʼeqchiʼ'], ['rom', 'Romani', 'Romani'], ['ro', 'Romanian – română', 'Romanian'],
    ['rn', 'Rundi – Ikirundi', 'Rundi'], ['se', 'Sami (North) – davvisámegiella', 'Sami (North)'],
    ['sm', 'Samoan', 'Samoan'], ['sg', 'Sango – Sängö', 'Sango'], ['sa', 'Sanskrit – संस्कृत भाषा', 'Sanskrit'],
    ['sat-Latn', 'Santali (Latin)', 'Santali (Latin)'],
    ['sat', 'Santali (Ol Chiki) – ᱥᱟᱱᱛᱟᱲᱤ', 'Santali (Ol Chiki)'], ['gd', 'Scots Gaelic – Gàidhlig', 'Scots Gaelic'],
    ['nso', 'Sepedi – Sesotho sa Leboa', 'Sepedi'], ['sr', 'Serbian – српски', 'Serbian'],
    ['st', 'Sesotho', 'Sesotho'], ['crs', 'Seychellois Creole', 'Seychellois Creole'], ['shn', 'Shan – တႆး', 'Shan'],
    ['sn', 'Shona – chiShona', 'Shona'], ['scn', 'Sicilian – sicilianu', 'Sicilian'],
    ['szl', 'Silesian – ślōnski', 'Silesian'], ['sd', 'Sindhi – سنڌي', 'Sindhi'],
    ['si', 'Sinhala – සිංහල', 'Sinhala'], ['sk', 'Slovak – slovenčina', 'Slovak'],
    ['sl', 'Slovenian – slovenščina', 'Slovenian'], ['so', 'Somali – Soomaali', 'Somali'],
    ['su', 'Sundanese – Basa Sunda', 'Sundanese'], ['sus', 'Susu', 'Susu'], ['sw', 'Swahili – Kiswahili', 'Swahili'],
    ['ss', 'Swati', 'Swati'], ['sv', 'Swedish – svenska', 'Swedish'], ['ty', 'Tahitian', 'Tahitian'],
    ['tg', 'Tajik – тоҷикӣ', 'Tajik'], ['ber-Latn', 'Tamazight', 'Tamazight'],
    ['ber', 'Tamazight (Tifinagh)', 'Tamazight (Tifinagh)'], ['ta', 'Tamil – தமிழ்', 'Tamil'],
    ['tt', 'Tatar – татар', 'Tatar'], ['te', 'Telugu – తెలుగు', 'Telugu'], ['tet', 'Tetum', 'Tetum'],
    ['bo', 'Tibetan – བོད་སྐད་', 'Tibetan'], ['ti', 'Tigrinya – ትግርኛ', 'Tigrinya'], ['tiv', 'Tiv', 'Tiv'],
    ['tpi', 'Tok Pisin', 'Tok Pisin'], ['to', 'Tongan – lea fakatonga', 'Tongan'], ['lua', 'Tshiluba', 'Tshiluba'],
    ['ts', 'Tsonga', 'Tsonga'], ['tn', 'Tswana – Setswana', 'Tswana'], ['tcy', 'Tulu', 'Tulu'],
    ['tum', 'Tumbuka', 'Tumbuka'], ['tr', 'Turkish – Türkçe', 'Turkish'],
    ['tk', 'Turkmen – türkmen dili', 'Turkmen'], ['tyv', 'Tuvan – Тыва', 'Tuvan'], ['ak', 'Twi – Akan', 'Twi'],
    ['udm', 'Udmurt', 'Udmurt'], ['uk', 'Ukrainian – українська', 'Ukrainian'], ['ur', 'Urdu – اردو', 'Urdu'],
    ['ug', 'Uyghur – ئۇيغۇرچە', 'Uyghur'], ['uz', 'Uzbek – o‘zbek', 'Uzbek'], ['ve', 'Venda', 'Venda'],
    ['vec', 'Venetian – veneto', 'Venetian'], ['war', 'Waray', 'Waray'], ['cy', 'Welsh – Cymraeg', 'Welsh'],
    ['wo', 'Wolof', 'Wolof'], ['xh', 'Xhosa – IsiXhosa', 'Xhosa'], ['sah', 'Yakut – саха тыла', 'Yakut'],
    ['yi', 'Yiddish – ייִדיש', 'Yiddish'], ['yo', 'Yoruba – Èdè Yorùbá', 'Yoruba'],
    ['yua', 'Yucatec Maya', 'Yucatec Maya'], ['zap', 'Zapotec', 'Zapotec'], ['zu', 'Zulu – isiZulu', 'Zulu']];
  // Browser tags Google Translate knows by another code.
  const ALIASES = { he: 'iw', jv: 'jw', fil: 'tl', nb: 'no', nn: 'no' };
  const baseLang = tag => { const b = String(tag || '').toLowerCase().split(/[-_]/)[0]; return ALIASES[b] || b; };
  const sameLang = (a, b) => !!baseLang(a) && baseLang(a) === baseLang(b);
  // Closest code in LANGS for a browser or Google tag ('pt-BR' → 'pt', 'zh-HK' → 'zh-CN'), or null.
  const langCode = tag => {
    const t = String(tag || '').replace('_', '-').toLowerCase();
    return (LANGS.find(([c]) => c.toLowerCase() === t) || LANGS.find(([c]) => sameLang(c, t)))?.[0] || null;
  };
  // Name of any language code in `inLang` ('ja' in 'vi' → 'Tiếng Nhật'); the code itself if unknown.
  const langName = (code, inLang = 'en') => {
    // Chrome has no name for many of these codes, so English comes from the list.
    const known = inLang === 'en' && LANGS.find(([c]) => c === code);
    if (known) return known[2];
    try { return new Intl.DisplayNames([inLang], { type: 'language' }).of(code) || code; } catch { return code; }
  };
  // Two features, each with its own languages:
  // selection: translateFrom ('auto' = detect, or a code) → translateTo;
  // rewrite: writeFrom (the box may mix it with writeTo) → writeTo, with each version's meaning in writeFrom.
  // Until the user picks, they follow the browser's language.
  const LANG_KEYS = ['translateFrom', 'translateTo', 'writeFrom', 'writeTo'];
  function defaultLangs(uiLang) {
    const mine = langCode(uiLang) || 'en';
    return { translateFrom: 'auto', translateTo: mine, writeFrom: mine, writeTo: sameLang(mine, 'en') ? 'vi' : 'en' };
  }
  // Where a selection already in translateTo goes instead: the chosen source, else the browser's language, else English
  // (Vietnamese when translating to English).
  function backLang({ translateFrom, translateTo }, uiLang) {
    if (translateFrom !== 'auto') return translateFrom;
    const mine = langCode(uiLang) || 'en';
    if (!sameLang(mine, translateTo)) return mine;
    return sameLang(translateTo, 'en') ? 'vi' : 'en';
  }
  async function getLangs() {
    const ui = globalThis.chrome?.i18n?.getUILanguage?.() || globalThis.navigator?.language;
    const stored = await chrome.storage.local.get(LANG_KEYS);
    const langs = { ...defaultLangs(ui), ...Object.fromEntries(LANG_KEYS.filter(k => stored[k]).map(k => [k, stored[k]])) };
    return { ...langs, back: backLang(langs, ui) };
  }

  // AI models, tried in this order; one whose service has no key is skipped. Users never pick: they only add keys.
  // 'groq:' before an id is a Groq model (free tier), otherwise a Gemini one.
  const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'groq:openai/gpt-oss-120b', 'groq:openai/gpt-oss-20b'];
  const providerOf = model => (model.startsWith('groq:') ? 'groq' : 'gemini');
  const modelId = model => model.replace(/^groq:/, '');

  // macOS novelty and robotic (Eloquence) voices: on the list next to the good ones, often first, and awful to listen to.
  const BAD_VOICES = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Kathy|Organ|Superstar|Ralph|Trinoids|Whisper|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;
  // The best-sounding voice for lang: a downloaded high-quality one (Premium, Enhanced, Natural), then Chrome's Google
  // voices, then a plain on-device one; never a novelty voice while another exists. The exact variant (en-US) wins ties.
  function pickVoice(voices, lang) {
    const want = sameLang(lang, 'en') ? 'en-us' : String(lang).toLowerCase();
    const score = v => (/premium|enhanced|natural|neural/i.test(v.name) ? 8 : /^Google/.test(v.name) ? 4 : v.localService ? 2 : 0)
      + (v.lang.replace('_', '-').toLowerCase() === want ? 1 : 0) - (BAD_VOICES.test(v.name) ? 16 : 0);
    return voices.filter(v => sameLang(v.lang, lang)).sort((a, b) => score(b) - score(a))[0];
  }

  // Retrying the same input cannot fix these.
  const canRetry = kind => !['secret', 'long', 'empty'].includes(kind);

  // The service worker can be killed mid-request, leaving 'loading' behind forever.
  const isStale = (state, now) => state.status === 'loading' && now - state.startedAt > 30000;

  // The text sent to translate: one line per block (paragraph, list item), then each bold phrase on a line of its own.
  const sourceLines = blocks => [...blocks.map(b => b.text), ...blocks.flatMap(b => b.bold)].join('\n');

  // Splits that translation back into blocks and bolds each phrase where it shows up in its own block.
  // null when the line count changed (the translator merged lines): the caller shows plain text.
  function formatTranslation(blocks, translation) {
    const lines = translation.split('\n').map(s => s.trim()).filter(Boolean);
    const n = blocks.length;
    if (lines.length !== n + blocks.reduce((k, b) => k + b.bold.length, 0)) return null;
    let next = n;
    const out = blocks.map((b, i) => {
      const line = lines[i];
      const lower = line.toLocaleLowerCase();
      const marks = Array(line.length).fill(!!b.allBold);
      for (const orig of b.bold) {
        const phrase = lines[next++].toLocaleLowerCase();
        // A leading "Label:" is the part up to the colon, however the label alone came out worded.
        const colon = line.indexOf(':');
        if (b.text.startsWith(orig) && orig.endsWith(':') && colon > 0) { marks.fill(true, 0, colon + 1); continue; }
        [phrase, phrase.replace(/[\s.,:;!?…]+$/, '')].some(p => {
          const at = p.length > 1 ? lower.indexOf(p) : -1;
          if (at >= 0) marks.fill(true, at, at + p.length);
          return at >= 0;
        });
      }
      const parts = [];
      for (let j = 0; j < line.length; j++) {
        if (parts.length && parts[parts.length - 1][1] === marks[j]) parts[parts.length - 1][0] += line[j];
        else parts.push([line[j], marks[j]]);
      }
      return { li: b.li, parts };
    });
    return { text: lines.slice(0, n).join('\n'), blocks: out };
  }

  // Word-level diff via an LCS table; deletions come before additions at the same spot.
  // A correction puts the user's sentence, corrected, in the version of its own style ('chat' or 'polite'); the AI writes the other.
  const fixedSlot = r => (r.kind !== 'correction' ? '' : r.fixed === 'polite' ? 'polite' : 'chat');
  // Versions worth showing: a correction's other version is left out when it only repeats the corrected one.
  const words = x => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const shownSlots = r => ['chat', 'polite'].filter(k => r[k] && !(fixedSlot(r) && k !== fixedSlot(r) && words(r[k].text) === words(r[fixedSlot(r)].text)));
  function wordDiff(from, to) {
    const a = String(from).split(/\s+/).filter(Boolean), b = String(to).split(/\s+/).filter(Boolean);
    const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--)
      for (let j = b.length - 1; j >= 0; j--)
        lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    const out = [];
    const push = (w, kind) => out.length && out[out.length - 1][1] === kind ? out[out.length - 1][0] += ' ' + w : out.push([w, kind]);
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { push(a[i++], 'same'); j++; }
      else if (i < a.length && (j >= b.length || lcs[i + 1][j] >= lcs[i][j + 1])) push(a[i++], 'del');
      else push(b[j++], 'add');
    }
    return out;
  }

  const KNOWN_DAYS = 21, DAY_MS = 864e5;
  const newCard = now => ({ ease: 2.5, interval: 0, reps: 0, due: now });
  // SM-2 with four grades: 1 Again, 2 Hard, 3 Good, 4 Easy.
  function schedule(card, grade, now) {
    const { ease, interval, reps } = card;
    if (grade === 1) return { ...card, ease: Math.max(1.3, ease - 0.2), interval: 0, reps: 0, due: now + 60e3 };
    const good = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(interval * ease);
    const next = grade === 2 ? { ease: Math.max(1.3, ease - 0.15), interval: Math.max(1, Math.round(interval * 1.2)) }
      : grade === 4 ? { ease: ease + 0.15, interval: reps === 0 ? 3 : Math.round(good * 1.3) }
      : { ease, interval: good };
    return { ...card, ...next, reps: reps + 1, due: now + next.interval * DAY_MS };
  }
  function intervalLabel(card, grade, now) {
    const d = schedule(card, grade, now).interval;
    return !d ? '< 1 min' : d === 1 ? '1 day' : d < 30 ? `${d} days` : `${Math.round(d / 30)} mo`;
  }
  const isDue = (card, now) => { const end = new Date(now); end.setHours(23, 59, 59, 999); return card.due <= end.getTime(); };
  const isKnown = card => card.interval >= KNOWN_DAYS;

  const savedKey = (sentence, lang) => `${baseLang(lang)}|${String(sentence).trim().replace(/\s+/g, ' ').toLowerCase()}`;
  // The studied sentence is always in writeTo, whichever way the entry went.
  function studyItem(entry, kind, writeTo, now) {
    const r = entry.result || {};
    let sentence, meaning, src = r, from = r.from; // from: the meaning's language
    if (entry.type === 'rewrite') {
      const v = r[kind];
      if (!sameLang(r.to, writeTo) || !v) return null;
      sentence = v.text; meaning = v.meaning; src = { ipa: v.ipa, reading: v.reading, phrases: r.phrases }; // phrases are per result, ipa/reading per version
    } else if (sameLang(r.to, writeTo)) { sentence = r.translation; meaning = entry.source; src = {}; } // result's ipa/reading/phrases describe the source
    else if (sameLang(r.from, writeTo)) { sentence = entry.source; meaning = r.translation; from = r.to; }
    else return null;
    return { key: savedKey(sentence, writeTo), sentence, meaning: meaning || '', source: entry.source, lang: writeTo, from, kind,
      extra: { ipa: src.ipa || '', reading: src.reading || '', phrases: src.phrases || [] }, card: newCard(now), savedAt: now, updatedAt: now };
  }
  // Newer updatedAt wins per key (tie keeps local); deleted items are tombstones so removals sync too.
  function mergeSaved(local, remote) {
    const merged = { ...local };
    let toLocal = false, toRemote = false;
    for (const [k, r] of Object.entries(remote)) {
      const l = local[k];
      if (!l || r.updatedAt > l.updatedAt) { merged[k] = r; toLocal = true; }
      else if (l.updatedAt > r.updatedAt) toRemote = true;
    }
    for (const k of Object.keys(local)) if (!(k in remote)) toRemote = true;
    return { merged, toLocal, toRemote };
  }

  // Review exercise types; AI ones need an API key.
  // History older than `days` that no live saved item (a bookmark) was made from.
  const HISTORY_DAYS = 3, MAX_HISTORY_DAYS = 7;
  const historyDays = v => Math.min(MAX_HISTORY_DAYS, Math.max(1, Math.round(Number(v)) || HISTORY_DAYS));
  function expiredHistory(items, saved, days, now) {
    const kept = new Set(Object.values(saved).filter(x => !x.deleted).map(x => x.source));
    return items.filter(x => x.time < now - historyDays(days) * 864e5 && !kept.has(x.source));
  }

  const OFFLINE_TYPES = ['flashcard', 'type', 'reorder', 'listen'], AI_TYPES = ['gap', 'choice', 'error', 'tone', 'make'];

  // The word at a character offset; null on spaces, punctuation and bare numbers. Segmenter handles CJK.
  function wordAt(text, offset) {
    for (const { segment, index, isWordLike } of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text))
      if (offset >= index && offset < index + segment.length)
        return isWordLike && /\p{L}/u.test(segment) ? { word: segment, start: index, end: index + segment.length } : null;
    return null;
  }
  // Caption history, newest last. A line that grows replaces itself; rolling captions repeat the last words.
  function addLine(lines, line) {
    const last = lines[lines.length - 1];
    if (!last) return [line];
    if (line.startsWith(last)) return [...lines.slice(0, -1), line];
    if (last.endsWith(line)) return lines;
    const a = last.split(' '), b = line.split(' ');
    let k = Math.min(a.length, b.length);
    while (k > 1 && a.slice(-k).join(' ') !== b.slice(0, k).join(' ')) k--;
    return [...lines, k > 1 ? b.slice(k).join(' ') : line].slice(-6);
  }
  // The visible caption, completed backwards to the last sentence end. Without any punctuation, just the caption.
  function sentenceFrom(lines, visible) {
    const all = lines.join(' ');
    const at = all.lastIndexOf(visible);
    const parts = (at < 0 ? all : all.slice(0, at)).split(/[.!?…。！？]/);
    return `${parts.length > 1 ? parts.pop().trim() : ''} ${visible}`.trim().slice(-1000);
  }

  const api = { wordAt, addLine, sentenceFrom, HISTORY_DAYS, MAX_HISTORY_DAYS, historyDays, expiredHistory, OFFLINE_TYPES, AI_TYPES, fixedSlot, shownSlots, wordDiff, KNOWN_DAYS, newCard, schedule, intervalLabel, isDue, isKnown, savedKey, studyItem, mergeSaved, hasSecret, maskSecrets, checkText, addHistory, mergeHistory, historyKey, placeBox, errorKind, errorText, syncErrorText, canRetry, isStale, contextAround,
    LANGS, LANG_KEYS, sameLang, MODELS, providerOf, pickVoice, modelId, langCode, langName, defaultLangs, backLang, getLangs, sourceLines, formatTranslation };
  Object.assign(globalThis, api);
  if (typeof module !== 'undefined') module.exports = api;
})();
