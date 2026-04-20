// ── Translations Data ──────────────────────────────────────────
// Sincronizat cu ui_renderer.js și app-main.js
const HESTIA_TRANSLATIONS = {
    ro: {
        nav_dashboard: "Dashboard",
        nav_reservations: "Rezervări",
        nav_communication: "Comunicare",
        nav_settings: "Setări",
        nav_logout: "Deconectare",
        dashboard_title: "Panou de Control",
        greeting: "Bun venit!",
        room: "Camera",
        rm: "Cam.",
        status: "Status",
        available: "Disponibil",
        occupied: "Ocupat",
        until: "până la",
        price: "Preț",
        price_per_night: "Preț/Noapte",
        actions: "Acțiuni",
        edit: "Editează",
        services_config: "Configurare Servicii",
        no_guests_for_services: "Nu există oaspeți cazați pentru a aloca servicii.",
        manage_rooms: "Gestionare Camere",
        services_schedule: "Orar Servicii",
        chronological_list: "Listă Cronologică",
        no_scheduled_services: "Niciun serviciu programat pentru această zi.",
        add_new_service: "Adaugă Serviciu Nou",
        timeline_hours: "Timeline pe Ore",
        choose_date: "Alege data",
        logout_confirm: "Sigur doriți să vă deconectați?",
        months: ["Ianuarie","Februarie","Martie","Aprilie","Mai","Iunie","Iulie","August","Septembrie","Octombrie","Noiembrie","Decembrie"],
        months_short: ["Ian","Feb","Mar","Apr","Mai","Iun","Iul","Aug","Sep","Oct","Nov","Dec"]
    },
    en: {
        nav_dashboard: "Dashboard",
        nav_reservations: "Reservations",
        nav_communication: "Communication",
        nav_settings: "Settings",
        nav_logout: "Logout",
        dashboard_title: "Control Panel",
        greeting: "Welcome!",
        room: "Room",
        rm: "Rm.",
        status: "Status",
        available: "Available",
        occupied: "Occupied",
        until: "until",
        price: "Price",
        price_per_night: "Price/Night",
        actions: "Actions",
        edit: "Edit",
        services_config: "Services Configuration",
        no_guests_for_services: "No checked-in guests to assign services.",
        manage_rooms: "Manage Rooms",
        services_schedule: "Services Schedule",
        chronological_list: "Chronological List",
        no_scheduled_services: "No services scheduled for today.",
        add_new_service: "Add New Service",
        timeline_hours: "Hourly Timeline",
        choose_date: "Pick a date",
        logout_confirm: "Are you sure you want to logout?",
        months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
        months_short: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    },
    zh: {
        nav_dashboard: "仪表板",
        nav_reservations: "预订",
        nav_communication: "沟通",
        nav_settings: "设置",
        nav_logout: "退出登录",
        dashboard_title: "控制面板",
        greeting: "欢迎！",
        room: "客房",
        rm: "房",
        status: "状态",
        available: "可用",
        occupied: "已入住",
        until: "至",
        price: "价格",
        price_per_night: "价格/晚",
        actions: "操作",
        edit: "编辑",
        services_config: "服务配置",
        no_guests_for_services: "目前没有已入住的客房。",
        manage_rooms: "客房管理",
        services_schedule: "服务日程",
        chronological_list: "按时间顺序列表",
        no_scheduled_services: "今日无预定服务。",
        add_new_service: "添加新服务",
        timeline_hours: "按小时时间轴",
        choose_date: "选择日期",
        logout_confirm: "确定要退出登录吗？",
        months: ["一月","二月","三月","四月","五月","六月","七月","八月","九月","十月","十一月","十二月"],
        months_short: ["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"]
    }
    // ... restul limbilor (hu, it, fr, es, de, pt) se completează similar
};

// ── Language manager ──────────────────────────────────────────
const i18n = {
    _lang: (function() {
        try { return localStorage.getItem('hestia_lang') || 'ro'; } catch(e) { return 'ro'; }
    })(),

    get lang() { return this._lang; },

    set lang(code) {
        this._lang = code;
        try { localStorage.setItem('hestia_lang', code); } catch(e) {}
        // Declanșăm actualizarea UI dacă funcția există
        if (window._hestiaApplyLanguage) window._hestiaApplyLanguage();
    },

    t(key) {
        if (!key) return "";
        const langData = HESTIA_TRANSLATIONS[this._lang] || HESTIA_TRANSLATIONS['ro'];
        // Încercăm cheia exactă, apoi fallback pe RO, apoi cheia brută
        return langData[key] || HESTIA_TRANSLATIONS['ro'][key] || key;
    },

    month(idx, short) {
        const langData = HESTIA_TRANSLATIONS[this._lang] || HESTIA_TRANSLATIONS['ro'];
        return short ? langData.months_short[idx] : langData.months[idx];
    },

    languages: [
        { code: 'ro', label: 'Română',    flag: '🇷🇴' },
        { code: 'en', label: 'English',   flag: '🇬🇧' },
        { code: 'hu', label: 'Magyar',    flag: '🇭🇺' },
        { code: 'it', label: 'Italiano',  flag: '🇮🇹' },
        { code: 'fr', label: 'Français',  flag: '🇫🇷' },
        { code: 'es', label: 'Español',   flag: '🇪🇸' },
        { code: 'de', label: 'Deutsch',   flag: '🇩🇪' },
        { code: 'pt', label: 'Português', flag: '🇵🇹' },
        { code: 'zh', label: '中文',       flag: '🇨🇳' },
    ]
};

// Expunere globală pentru compatibilitate
window.i18n = i18n;
export const t = (key) => i18n.t(key);
export default i18n;