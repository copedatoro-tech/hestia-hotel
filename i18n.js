// ============================================================
// HESTIA i18n — fișier central
// Orchestrează traducerile și notifică UI-ul la schimbare
// ============================================================

const LANGUAGE_REGISTRY = [
  { code: 'ro', label: 'Română',    flag: '🇷🇴' },
  { code: 'en', label: 'English',   flag: '🇬🇧' },
  { code: 'hu', label: 'Magyar',    flag: '🇭🇺' },
  { code: 'it', label: 'Italiano',  flag: '🇮🇹' },
  { code: 'fr', label: 'Français',  flag: '🇫🇷' },
  { code: 'es', label: 'Español',   flag: '🇪🇸' },
  { code: 'de', label: 'Deutsch',   flag: '🇩🇪' },
  { code: 'pt', label: 'Português', flag: '🇵🇹' },
  { code: 'zh', label: '中文',       flag: '🇨🇳' },
];

const _cache = {};

async function _loadLang(code) {
  if (_cache[code]) return _cache[code];
  try {
    const mod = await import(`./lang.${code}.js`);
    _cache[code] = mod.default;
    return _cache[code];
  } catch (e) {
    console.warn(`[i18n] Nu s-a putut încărca limba "${code}":`, e);
    if (code !== 'ro') return _loadLang('ro');
    return {};
  }
}

const i18n = {
  _lang: (function () {
    try { 
      return localStorage.getItem('hestia_lang') || 'ro'; 
    } catch (e) { 
      return 'ro'; 
    }
  })(),

  _tr: {},
  _ro: {},
  languages: LANGUAGE_REGISTRY,

  get lang() { 
    return this._lang; 
  },

  set lang(code) {
    this._lang = code;
    try { 
      localStorage.setItem('hestia_lang', code); 
    } catch (e) {}
  },

  // Traducere sincronă cu fallback inteligent
  t(key) {
    if (!key) return '';
    const tr = this._tr;
    
    // Verificăm în limba activă, apoi în fallback (RO), altfel returnăm cheia
    if (tr[key] !== undefined) return tr[key];
    if (this._ro[key] !== undefined) return this._ro[key];
    
    // Tratament special pentru chei generate dinamic (ex: camera_simpla)
    const formattedKey = key.toLowerCase().replace(/\s+/g, '_');
    if (tr[formattedKey] !== undefined) return tr[formattedKey];
    if (this._ro[formattedKey] !== undefined) return this._ro[formattedKey];

    return key;
  },

  month(idx, short) {
    const tr = this._tr;
    const monthsSource = (tr.months || this._ro.months || []);
    const shortMonthsSource = (tr.months_short || this._ro.months_short || []);
    return short ? (shortMonthsSource[idx] || '') : (monthsSource[idx] || '');
  },

  // Schimbă limba și RE-RANDEAZĂ interfața imediat
  async setLang(code) {
    // Validare: verifică dacă codul de limbă există
    if (!LANGUAGE_REGISTRY.find(l => l.code === code)) {
      console.warn(`[i18n] Limbă necunoscută: "${code}"`);
      return;
    }

    this._lang = code;
    try { 
      localStorage.setItem('hestia_lang', code); 
    } catch (e) {}
    
    this._tr = await _loadLang(code);
    
    // NOTIFICARE UI: Apelăm funcția globală din app-main.js pentru a actualiza ecranele
    if (window._hestiaApplyLanguage) {
      window._hestiaApplyLanguage();
    }
  },

  async init() {
    this._ro = await _loadLang('ro');
    this._tr = this._lang === 'ro' ? this._ro : await _loadLang(this._lang);
    
    // Sincronizare inițială în caz că app-main s-a încărcat deja
    if (window._hestiaApplyLanguage) {
      window._hestiaApplyLanguage();
    }
  },
};

// Exportăm și funcția t direct pentru a fi folosită ușor în ui_renderer.js
export const t = (key) => i18n.t(key);
export default i18n;

// Exponem pe window pentru acces global
window.i18n = i18n;