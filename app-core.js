// ============================================================
// HESTIA HMS — app-core.js (SINCRONIZAT & OPTIMIZAT)
// ============================================================

import { initializeApp as firebaseInitializeApp, getApps, getApp }
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { getAuth, onAuthStateChanged as _onAuthStateChanged, signOut as _signOut }
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { getDatabase, ref as _ref, set as _set, get as _get }
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
    getFirestore,
    collection     as _collection,
    addDoc          as _addDoc,
    getDoc          as _getDoc,
    getDocs         as _getDocs,
    setDoc          as _setDoc,
    updateDoc       as _updateDoc,
    deleteDoc       as _deleteDoc,
    doc             as _doc,
    query           as _query,
    where           as _where,
    onSnapshot      as _onSnapshot,
    orderBy         as _orderBy,
    serverTimestamp as _serverTimestamp,
    limit           as _limit,
    startAfter      as _startAfter,
    Timestamp       as _Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import i18n from './i18n.js';

if (typeof process === 'undefined') {
    window.process = { env: {} };
}

// Re-exporturi
export const collection      = _collection;
export const addDoc          = _addDoc;
export const getDoc          = _getDoc;
export const getDocs         = _getDocs;
export const setDoc          = _setDoc;
export const updateDoc       = _updateDoc;
export const deleteDoc       = _deleteDoc;
export const doc             = _doc;
export const query           = _query;
export const where           = _where;
export const onSnapshot      = _onSnapshot;
export const orderBy         = _orderBy;
export const serverTimestamp = _serverTimestamp;
export const limit           = _limit;
export const startAfter      = _startAfter;
export const Timestamp       = _Timestamp;
export const ref             = _ref;
export const set             = _set;
export const get             = _get;
export const onAuthStateChanged = _onAuthStateChanged;
export const signOut         = _signOut;

const firebaseConfig = {
    apiKey:             "AIzaSyBKXFLkFKMEXh3xneVDASzvA3tZ_5JTu6o",
    authDomain:         "hestia-hotel.firebaseapp.com",
    databaseURL:        "https://hestia-hotel-default-rtdb.europe-west1.firebasedatabase.app",
    projectId:          "hestia-hotel",
    storageBucket:      "hestia-hotel.firebasestorage.app",
    messagingSenderId:  "883401841979",
    appId:              "1:883401841979:web:d13d9c1e6b1e93a230ab1e"
};

const firebaseApp = !getApps().length ? firebaseInitializeApp(firebaseConfig) : getApp();
export const database = getDatabase(firebaseApp);
export const auth     = getAuth(firebaseApp);
export const storage  = getStorage(firebaseApp);
export const db       = getFirestore(firebaseApp);

export const t = (key) => i18n.t(key);

export const store = {
    rooms:          [],
    reservations:   [],
    customServices: [],
    departments:    [],
    staff:          [],
    deptHours:      {},
    hotelName:      'HESTIA Hotel',
    currency:       'RON',
    language:       'ro',
    checkInTime:    '14:00',
    checkOutTime:   '11:00',
};

export let currentUser = null;

// Sincronizare automată la schimbarea stării de autentificare
_onAuthStateChanged(auth, async (user) => { 
    currentUser = user; 
    if (user) {
        console.log("[Core] Utilizator detectat:", user.uid);
        await loadFromFirestore();
        // Declanșăm un eveniment custom pentru a anunța UI-ul că datele sunt gata
        window.dispatchEvent(new CustomEvent('app-data-ready'));
    } else {
        console.log("[Core] Niciun utilizator autentificat.");
    }
});

// ── ADD RESERVATION (Sincronizat cu Store-ul Global) ──
export async function addReservation(resData) {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("Utilizatorul nu este autentificat.");

        // 1. Salvare în Firestore (Colecția de log-uri/rezervări individuale)
        const resCollection = _collection(db, `users/${user.uid}/reservations`);
        const finalData = { ...resData, createdAt: _serverTimestamp() };
        const docRef = await _addDoc(resCollection, finalData);
        
        console.log("[Core] Rezervare adăugată în Firestore cu ID:", docRef.id);

        // 2. Actualizăm store-ul local
        if (!store.reservations) store.reservations = [];
        store.reservations.push({ id: docRef.id, ...resData });

        // 3. Sincronizăm tot store-ul cu Realtime Database pentru a actualiza Dashboard-ul
        await updateStorage();

        return docRef.id;
    } catch (error) {
        console.error("[Core] Eroare la addReservation:", error);
        throw error;
    }
}

export function getDepartments() {
    if (!Array.isArray(store.departments)) return [];
    if (store.departments.length > 0 && typeof store.departments[0] === 'string') {
        return store.departments.map(d => ({
            id:    d.toLowerCase().replace(/\s+/g, '_'),
            label: d,
            color: '#008080',
            icon:  'fa-building'
        }));
    }
    return store.departments;
}

export function getServiceColor(name) {
    if (!name) return null;
    const lower = name.toLowerCase();
    const SERVICE_COLORS = [
        { keywords: ['spa', 'masaj', 'wellness'], bg: '#8e44ad' },
        { keywords: ['restaurant', 'mic dejun', 'room service', 'bar'], bg: '#e67e22' },
        { keywords: ['transfer', 'taxi', 'transport'], bg: '#2980b9' },
        { keywords: ['curățenie', 'housekeeping', 'linen'], bg: '#27ae60' },
        { keywords: ['piscin', 'pool', 'fitness', 'gym'], bg: '#16a085' },
        { keywords: ['parcare', 'parking'], bg: '#7f8c8d' },
    ];
    for (const sc of SERVICE_COLORS) {
        if (sc.keywords.some(kw => lower.includes(kw))) return { bg: sc.bg };
    }
    return null;
}

export function getPricingLabel(mode) {
    const labels = { per_service: 'per serviciu', per_day: 'pe zi', per_night: 'pe noapte', per_hour: 'pe oră', per_person: 'per persoană', custom: 'personalizat' };
    return labels[mode] || mode || '';
}

export function escapeHtml(str) {
    if (str == null) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

export function createModal(title, content) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:10000;`;
    const box = document.createElement('div');
    box.style.cssText = `background:white;padding:20px;border-radius:8px;min-width:300px;max-width:90vw;box-shadow:0 4px 15px rgba(0,0,0,0.2);`;
    box.innerHTML = `
        <h3 style="margin:0 0 12px 0;">${escapeHtml(title)}</h3>
        <div>${content}</div>
        <button id="close-modal-btn" style="margin-top:10px;width:100%;padding:8px;cursor:pointer;border-radius:6px;border:1px solid #ddd;">Închide</button>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const close = () => { if (document.body.contains(overlay)) document.body.removeChild(overlay); };
    // Regula: Pop-up se închide la click în exterior
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    box.querySelector('#close-modal-btn').addEventListener('click', close);
    return overlay;
}

export async function safeGet(path) {
    try {
        const snapshot = await _get(_ref(database, path));
        return snapshot.exists() ? snapshot.val() : null;
    } catch (error) {
        console.error(`[Core] safeGet Error at ${path}:`, error);
        return null;
    }
}

export async function safeSet(path, value) {
    try {
        await _set(_ref(database, path), value);
        return { success: true };
    } catch (error) {
        console.error(`[Core] safeSet Error at ${path}:`, error);
        return { success: false, error };
    }
}

export async function updateStorage() {
    try {
        localStorage.setItem('store', JSON.stringify(store));
        const user = auth.currentUser;
        if (user) {
            await _set(_ref(database, `users/${user.uid}/data`), store);
            console.log("[Core] Cloud storage updated (Realtime DB)");
        }
    } catch (error) {
        console.error('[Core] Error saving to Cloud:', error);
    }
}

export const saveToFirestore = updateStorage;

export async function loadFromFirestore() {
    try {
        const user = auth.currentUser;
        if (!user) return false;
        const data = await safeGet(`users/${user.uid}/data`);
        if (data) {
            // Asigură-te că listele esențiale există în obiect pentru a evita erorile în UI
            if (!data.reservations) data.reservations = [];
            if (!data.rooms) data.rooms = [];
            if (!data.staff) data.staff = [];
            if (!data.customServices) data.customServices = [];
            
            Object.assign(store, data);
            localStorage.setItem('store', JSON.stringify(store));
            console.log("[Core] Date încărcate cu succes din Cloud.");
            return true;
        }
        return false;
    } catch (error) {
        console.error('[Core] Error loading from Cloud:', error);
        return false;
    }
}

export function loadFromLocalStorage() {
    try {
        const saved = localStorage.getItem('store');
        if (saved) {
            const parsed = JSON.parse(saved);
            Object.assign(store, parsed);
        }
    } catch (e) {
        console.error('[Core] Eroare la parsarea datelor locale:', e);
    }
}

export async function initAppCore() {
    loadFromLocalStorage();
    await loadFromFirestore();
}

export const sortedRooms = () => [...store.rooms].sort((a, b) =>
    String(a.num).localeCompare(String(b.num), undefined, { numeric: true })
);

export const formatDateRO = (date) => {
    if (!date) return '';
    try {
        const d = (date instanceof Date) ? date : new Date(date + 'T00:00:00');
        if (isNaN(d.getTime())) return '';
        return d.toLocaleDateString('ro-RO');
    } catch (e) {
        return '';
    }
};

export function openHestiaCalendar(callback, options = {}) {
    const overlay = document.createElement('div');
    overlay.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;`;
    const container = document.createElement('div');
    container.style.cssText = `background:#fff;padding:20px;border-radius:12px;width:320px;box-shadow:0 10px 25px rgba(0,0,0,0.3);`;
    let viewDate = options.currentDate instanceof Date ? new Date(options.currentDate) : new Date();
    const render = () => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        container.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">
                <button id="prevMonth" style="background:none;border:none;cursor:pointer;"><i class="fas fa-chevron-left"></i></button>
                <div style="text-align:center;">
                    <select id="selectMonth" style="border:none;font-weight:bold;cursor:pointer;">
                        ${Array.from({length: 12}).map((_, i) => `<option value="${i}" ${i === month ? 'selected' : ''}>${new Intl.DateTimeFormat('ro-RO', { month: 'long' }).format(new Date(2000, i))}</option>`).join('')}
                    </select>
                    <select id="selectYear" style="border:none;font-weight:bold;cursor:pointer;">
                        ${Array.from({length: 15}).map((_, i) => { const y = new Date().getFullYear() - 2 + i; return `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`; }).join('')}
                    </select>
                </div>
                <button id="nextMonth" style="background:none;border:none;cursor:pointer;"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(7, 1fr);gap:5px;text-align:center;font-size:12px;color:#666;">
                <span>Lu</span><span>Ma</span><span>Mi</span><span>Jo</span><span>Vi</span><span>Sâ</span><span>Du</span>
            </div>
            <div id="calendarDays" style="display:grid;grid-template-columns:repeat(7, 1fr);gap:5px;margin-top:10px;"></div>
            <button id="closeCal" style="margin-top:15px;width:100%;padding:10px;background:#f0f0f0;border:none;border-radius:6px;cursor:pointer;">Anulează</button>
        `;
        const grid = container.querySelector('#calendarDays');
        const firstDay = new Date(year, month, 1).getDay();
        const offset = firstDay === 0 ? 6 : firstDay - 1;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        for (let i = 0; i < offset; i++) grid.appendChild(document.createElement('div'));
        for (let d = 1; d <= daysInMonth; d++) {
            const btn = document.createElement('button');
            btn.textContent = d;
            btn.style.cssText = `padding:8px;border:none;background:#f9f9f9;border-radius:4px;cursor:pointer;`;
            btn.onclick = () => { callback(new Date(year, month, d)); document.body.removeChild(overlay); };
            grid.appendChild(btn);
        }
        container.querySelector('#prevMonth').onclick = () => { viewDate.setMonth(viewDate.getMonth() - 1); render(); };
        container.querySelector('#nextMonth').onclick = () => { viewDate.setMonth(viewDate.getMonth() + 1); render(); };
        container.querySelector('#selectMonth').onchange = (e) => { viewDate.setMonth(parseInt(e.target.value)); render(); };
        container.querySelector('#selectYear').onchange = (e) => { viewDate.setFullYear(parseInt(e.target.value)); render(); };
        container.querySelector('#closeCal').onclick = () => { if (document.body.contains(overlay)) document.body.removeChild(overlay); };
    };
    render();
    overlay.addEventListener('click', e => { if (e.target === overlay) document.body.removeChild(overlay); });
    overlay.appendChild(container);
    document.body.appendChild(overlay);
}