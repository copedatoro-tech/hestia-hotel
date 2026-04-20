// ============================================================
// HESTIA HMS — app-core.js (COMPLET & CLOUD SYNC)
// Core Application Logic & Data Management
// ============================================================

import { 
    initializeApp, 
    getApps, 
    getApp 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { 
    getAuth,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    getDatabase,
    ref,
    set,
    get,
    onValue,
    update,
    remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import { 
    getFirestore, 
    collection, 
    addDoc, 
    onSnapshot, 
    query, 
    orderBy, 
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { getStorage, ref as storageRef, uploadBytes, getBytes } 
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import i18n from './i18n.js';
import { initBackupSystem, performBackup } from './app-backup.js';
import {
    notifyReservationCreated,
    notifyCheckoutPending,
    notifyTaskAssigned,
    notifyMessageReceived,
    notifyPaymentReceived
} from './app-notifications.js';
import {
    getCurrentSubscription,
    checkRoomLimit,
    checkUserLimit,
    hasFeatureAccess
} from './app-subscription.js';

// ── Firebase Configuration ──────────────────────────────────
const firebaseConfig = {
    apiKey: "AIzaSyBKXFLkFKMEXh3xneVDASzvA3tZ_5JTu6o",
    authDomain: "hestia-hotel.firebaseapp.com",
    databaseURL: "https://hestia-hotel-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "hestia-hotel",
    storageBucket: "hestia-hotel.firebasestorage.app",
    messagingSenderId: "883401841979",
    appId: "1:883401841979:web:d13d9c1e6b1e93a230ab1e"
};

const firebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const database = getDatabase(firebaseApp);
export const auth = getAuth(firebaseApp);
export const storage = getStorage(firebaseApp);
export const db = getFirestore(firebaseApp);

export { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp };

// ── Global Store (In-Memory Cache) ──────────────────────────
export const store = {
    rooms: [],
    reservations: [],
    customServices: [],
    roomServices: [],
    departments: [],
    nextServiceId: 1,
    workingHours: new Array(24).fill(true),
    
    subscriptionInfo: {
        planId: 'free',
        status: 'active',
        startDate: new Date().toISOString(),
        endDate: null,
        trialActive: true,
        trialDaysRemaining: 14,
        maxUsers: 1,
        maxRooms: 5,
        features: ['dashboard', 'reservations']
    },

    hotelName: 'HESTIA Hotel',
    hotelEmail: 'contact@hestia.ro',
    hotelPhone: '+40 (0) 123 456 789',
    currency: 'RON',
    language: 'ro'
};

export let currentUser = null;
onAuthStateChanged(auth, (user) => { currentUser = user; });

// ── LocalStorage Helpers ─────────────────────────────────────
export function safeGet(key, defaultValue) {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (e) { return defaultValue; }
}

export function safeSet(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { console.error('[Core] Error saving to localStorage:', e); }
}

// ── Sincronizare Cloud Principală ──────────────────────────

export async function updateStorage() {
    try {
        localStorage.setItem('store', JSON.stringify(store));
        const user = auth.currentUser;
        if (user) {
            const userRef = ref(database, `users/${user.uid}/data`);
            await set(userRef, store);
        }
    } catch (error) {
        console.error('[Core] Error saving to Cloud:', error);
    }
}

// Alias pentru compatibilitate
export const saveToFirestore = updateStorage;

export async function loadFromFirestore() {
    try {
        const user = auth.currentUser;
        if (!user) return false;
        const userRef = ref(database, `users/${user.uid}/data`);
        const snapshot = await get(userRef);
        if (snapshot.exists()) {
            const data = snapshot.val();
            Object.assign(store, data);
            localStorage.setItem('store', JSON.stringify(store));
            window.dispatchEvent(new CustomEvent('hestia-data-ready'));
            return true;
        }
        return false;
    } catch (error) {
        console.error('[Core] Error loading from Firestore:', error);
        return false;
    }
}

// ── Initialize Application ──────────────────────────────────
export async function bootstrapApp() {
    try {
        console.log('[Core] 🚀 Initializing HESTIA HMS Cloud...');
        await i18n.init();
        await initBackupSystem();
        loadFromLocalStorage();

        return new Promise((resolve) => {
            onAuthStateChanged(auth, async (user) => {
                currentUser = user;
                if (user) {
                    await loadFromFirestore();
                    await loadSubscriptionInfo();
                }
                await performBackup('auto');
                resolve(true);
            });
        });
    } catch (error) {
        console.error('[Core] ❌ Initialization error:', error);
        return false;
    }
}

export async function loadSubscriptionInfo() {
    try {
        const user = auth.currentUser;
        if (!user) {
            const stored = localStorage.getItem('subscriptionInfo');
            if (stored) store.subscriptionInfo = JSON.parse(stored);
            return;
        }
        const subscription = await getCurrentSubscription(user.uid);
        store.subscriptionInfo = subscription;
        localStorage.setItem('subscriptionInfo', JSON.stringify(subscription));
    } catch (error) { console.error('[Core] Error loading subscription:', error); }
}

export function loadFromLocalStorage() {
    try {
        const storedStore = localStorage.getItem('store');
        if (storedStore) {
            const parsed = JSON.parse(storedStore);
            Object.assign(store, parsed);
        }
    } catch (error) { console.error('[Core] Error loading from localStorage:', error); }
}

// ── ROOM MANAGEMENT ────────────────────────────────────────

export async function addRoom(roomData) {
    try {
        const user = auth.currentUser;
        const limitCheck = await checkRoomLimit(store.rooms.length, user?.uid);
        if (!limitCheck.allowed) {
            return { success: false, error: limitCheck.message, limitExceeded: true };
        }
        const newRoom = {
            num: roomData.num,
            type: roomData.type || 'Standard',
            price: roomData.price || 100,
            capacity: roomData.capacity || 2,
            status: 'available',
            amenities: roomData.amenities || [],
            createdAt: new Date().toISOString()
        };
        store.rooms.push(newRoom);
        await updateStorage();
        return { success: true, room: newRoom };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function updateRoom(roomNum, updates) {
    try {
        const roomIdx = store.rooms.findIndex(r => r.num === roomNum);
        if (roomIdx === -1) return { success: false, error: 'Room not found' };
        store.rooms[roomIdx] = { ...store.rooms[roomIdx], ...updates, updatedAt: new Date().toISOString() };
        await updateStorage();
        return { success: true, room: store.rooms[roomIdx] };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function deleteRoom(roomNum) {
    try {
        store.rooms = store.rooms.filter(r => r.num !== roomNum);
        await updateStorage();
        return { success: true };
    } catch (error) { return { success: false, error: error.message }; }
}

export function getRoom(roomNum) {
    return store.rooms.find(r => r.num === roomNum);
}

export function sortedRooms() {
    return [...store.rooms].sort((a, b) => (parseInt(a.num) || 0) - (parseInt(b.num) || 0));
}

// ── RESERVATION MANAGEMENT ────────────────────────────────

export async function addReservation(reservationData) {
    try {
        const newReservation = {
            id: Date.now(),
            guestName: reservationData.guestName,
            phone: reservationData.phone || '',
            email: reservationData.email || '',
            city: reservationData.city || '',
            country: reservationData.country || '',
            roomNum: reservationData.roomNum,
            checkIn: reservationData.checkIn,
            checkOut: reservationData.checkOut,
            nights: reservationData.nights || 1,
            totalPrice: reservationData.totalPrice || 0,
            status: 'confirmed',
            createdAt: new Date().toISOString()
        };
        store.reservations.push(newReservation);
        await updateRoom(reservationData.roomNum, { status: 'occupied' });
        notifyReservationCreated(newReservation).catch(() => {});
        return { success: true, reservation: newReservation };
    } catch (error) { return { success: false, error: error.message }; }
}

export function getReservationsByRoom(roomNum) {
    return store.reservations.filter(r => r.roomNum === roomNum);
}

// ── SERVICE MANAGEMENT ────────────────────────────────────

export async function addService(serviceData) {
    try {
        const newService = {
            id: store.nextServiceId++,
            name: serviceData.name,
            price: serviceData.price,
            createdAt: new Date().toISOString()
        };
        if (!store.customServices) store.customServices = [];
        store.customServices.push(newService);
        await updateStorage();
        return { success: true, service: newService };
    } catch (error) { return { success: false, error: error.message }; }
}

// ── UTILITY FUNCTIONS ──────────────────────────────────────

export function formatDateRO(date) {
    if (!date) return 'N/A';
    try {
        const d = new Date(date);
        return d.toLocaleDateString('ro-RO', { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (e) { return 'N/A'; }
}

export function calculateNights(checkIn, checkOut) {
    try {
        const start = new Date(checkIn);
        const end = new Date(checkOut);
        const diffTime = Math.abs(end - start);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
    } catch (e) { return 1; }
}

export function createModal(content) {
    const modal = document.createElement('div');
    modal.className = 'hestia-modal-overlay';
    modal.style.cssText = `position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 0, 0, 0.6); backdrop-filter: blur(4px); display: flex; justify-content: center; align-items: center; z-index: 2000; padding: 20px; animation: fadeIn 0.2s ease-out;`;
    
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    const modalContent = document.createElement('div');
    modalContent.style.cssText = `background: white; border-radius: 16px; box-shadow: 0 20px 50px rgba(0,0,0,0.3); width: 100%; max-width: 500px; max-height: 90vh; overflow-y: auto; position: relative; animation: slideUp 0.3s ease-out;`;
    
    modalContent.innerHTML = content;
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
    return modal;
}

export function escapeHtml(text) {
    if (!text) return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return String(text).replace(/[&<>"']/g, m => map[m]);
}

export function t(key, defaultValue = key) {
    return i18n.t(key) || defaultValue;
}

// ── CALENDAR PICKER — POPUP CENTRAT, FĂRĂ DATE ÎN TRECUT ───

export function openHestiaCalendar(displayElement, onDateSelected) {
    const today = new Date();
    today.setHours(0,0,0,0);
    let currentDate = new Date(today);

    const existing = document.getElementById('hestiaCalendarOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'hestiaCalendarOverlay';
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.background = 'rgba(0,0,0,0.55)';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.zIndex = '4000';
    overlay.style.backdropFilter = 'blur(3px)';
    overlay.style.animation = 'fadeIn 0.2s ease-out';

    const box = document.createElement('div');
    box.style.background = 'white';
    box.style.borderRadius = '16px';
    box.style.boxShadow = '0 18px 45px rgba(0,0,0,0.35)';
    box.style.padding = '18px 20px 16px';
    box.style.minWidth = '320px';
    box.style.maxWidth = '360px';
    box.style.maxHeight = '90vh';
    box.style.display = 'flex';
    box.style.flexDirection = 'column';

    function renderCalendar() {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        let startingDayOfWeek = firstDay.getDay();
        startingDayOfWeek = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1;

        let html = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <button id="hestiaCalPrev" style="background:#f0f8f8;border:none;width:30px;height:30px;border-radius:50%;cursor:pointer;">
                    <i class="fas fa-chevron-left"></i>
                </button>
                <div style="text-align:center;">
                    <div style="font-weight:700;font-size:15px;color:#008080;">
                        ${new Date(year, month).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })}
                    </div>
                    <div style="font-size:11px;color:#999;">Selectați data</div>
                </div>
                <button id="hestiaCalNext" style="background:#f0f8f8;border:none;width:30px;height:30px;border-radius:50%;cursor:pointer;">
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:10px;font-weight:700;margin-bottom:4px;color:#888;">
                <div>LU</div><div>MA</div><div>MI</div><div>JO</div><div>VI</div><div>SÂ</div><div>DU</div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">
        `;

        for (let i = 0; i < startingDayOfWeek; i++) html += '<div></div>';

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            date.setHours(0,0,0,0);
            const isPast = date < today;
            const isToday = date.getTime() === today.getTime();

            html += `
                <button class="hestia-cal-day-btn"
                    data-day="${day}"
                    style="
                        padding:8px 0;
                        border:none;
                        border-radius:8px;
                        background:${isPast ? 'transparent' : isToday ? '#e6f4f4' : '#f8fafa'};
                        color:${isPast ? '#ccc' : '#333'};
                        cursor:${isPast ? 'default' : 'pointer'};
                        font-size:12px;
                        font-weight:${isToday ? '700' : '500'};
                    "
                    ${isPast ? 'disabled' : ''}>
                    ${day}
                </button>
            `;
        }

        html += '</div>';

        box.innerHTML = html + `
            <div style="margin-top:10px;display:flex;justify-content:flex-end;">
                <button id="hestiaCalClose" style="border:none;background:transparent;color:#888;font-size:12px;cursor:pointer;">
                    Închide
                </button>
            </div>
        `;

        const prevBtn = box.querySelector('#hestiaCalPrev');
        const nextBtn = box.querySelector('#hestiaCalNext');
        const closeBtn = box.querySelector('#hestiaCalClose');

        prevBtn.onclick = (e) => {
            e.stopPropagation();
            const temp = new Date(currentDate);
            temp.setMonth(temp.getMonth() - 1);
            const lastDayPrev = new Date(temp.getFullYear(), temp.getMonth() + 1, 0);
            if (lastDayPrev < today) return;
            currentDate = temp;
            renderCalendar();
        };

        nextBtn.onclick = (e) => {
            e.stopPropagation();
            currentDate.setMonth(currentDate.getMonth() + 1);
            renderCalendar();
        };

        closeBtn.onclick = () => {
            overlay.remove();
        };

        box.querySelectorAll('.hestia-cal-day-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const d = parseInt(btn.getAttribute('data-day'), 10);
                const selected = new Date(currentDate.getFullYear(), currentDate.getMonth(), d);
                selected.setHours(0,0,0,0);
                if (selected < today) return;
                onDateSelected(selected);
                overlay.remove();
            };
        });
    }

    renderCalendar();
    overlay.appendChild(box);
    overlay.onclick = (e) => {
        if (e.target === overlay) overlay.remove();
    };
    document.body.appendChild(overlay);
}

// ── AUTH HELPERS ────────────────────────────────────────────

export function setupAuthListener(onLoggedIn, onLoggedOut) {
    onAuthStateChanged(auth, (user) => {
        if (user) onLoggedIn?.(user);
        else onLoggedOut?.();
    });
}

export async function logoutUser() {
    try {
        await signOut(auth);
        localStorage.clear();
        return true;
    } catch (error) { return false; }
}

export function getDepartments() { return store.departments || []; }

export function getDashboardStats() {
    const totalRooms = store.rooms.length;
    const occupiedRooms = store.rooms.filter(r => r.status === 'occupied').length;
    return {
        totalRooms, occupiedRooms,
        availableRooms: totalRooms - occupiedRooms,
        occupacyRate: totalRooms > 0 ? ((occupiedRooms / totalRooms) * 100).toFixed(1) : 0
    };
}

// ── EXPORTURI COMPATIBILITATE ──────────────────────────────

export function getServiceColor(type) {
    const colors = { 'housekeeping': '#3498db', 'maintenance': '#e67e22', 'reception': '#9b59b6', 'restaurant': '#e74c3c', 'admin': '#2c3e50' };
    return colors[String(type).toLowerCase()] || '#7f8c8d';
}

export function getPriorityLabel(priority) {
    const labels = { 'low': 'Scăzută', 'normal': 'Normală', 'high': 'Urgentă' };
    return labels[priority] || priority;
}

export function getStatusLabel(status) {
    const labels = { 'available': 'Disponibil', 'occupied': 'Ocupat', 'dirty': 'Murdar', 'maintenance': 'Mentenanță', 'confirmed': 'Confirmat' };
    return labels[status] || status;
}

export function getPricingLabel(pricingType) {
    const labels = { 'per-night': 'Pe noapte', 'per-stay': 'Pe sejur', 'per-person': 'Pe persoană', 'fixed': 'Preț fix' };
    return labels[pricingType] || 'Standard';
}

// ── GUEST UTILITIES ────────────────────────────────────────

export function getUniqueGuests() {
    const seen = new Map(); 
    (store.reservations || []).forEach(r => {
        const name = (r.guestName || '').trim();
        if (!name) return;
        const key = name.toLowerCase();
        if (!seen.has(key)) {
            seen.set(key, {
                guestName: name,
                phone: (r.phone || '').trim(),
                email: (r.email || '').trim(),
                city: (r.city || '').trim(),
                country: (r.country || '').trim()
            });
        }
    });
    return Array.from(seen.values()).sort((a, b) =>
        a.guestName.localeCompare(b.guestName, 'ro-RO')
    );
}

console.log('[Core] ✅ Production module ready with Cloud Sync.');