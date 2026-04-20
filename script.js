// ============================================================
// HESTIA - Hotel Management System v11
// Navigatie: Dashboard | Rezervari | Comunicare | Setari
// Firebase Auth + Firestore sync + localStorage fallback
// Requires i18n.js loaded before this file
// ============================================================

import { initializeApp }
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut }
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, updateDoc }
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey:            "AIzaSyBKXFLkFKMEXh3xneVDASzvA3tZ_5JTu6o",
    authDomain:        "hestia-hotel.firebaseapp.com",
    databaseURL:       "https://hestia-hotel-default-rtdb.europe-west1.firebasedatabase.app",
    projectId:         "hestia-hotel",
    storageBucket:     "hestia-hotel.firebasestorage.app",
    messagingSenderId: "883401841979",
    appId:             "1:883401841979:web:d13d9c1e6b1e93a230ab1e"
};

const _app = initializeApp(firebaseConfig);
const auth = getAuth(_app);
const db   = getFirestore(_app);

// ── Auth guard ────────────────────────────────────────────────
let currentUser = null;
onAuthStateChanged(auth, (user) => {
    if (!user) window.location.href = 'login.html';
    else currentUser = user;
});

// ── SERVICE COLOR PALETTE ─────────────────────────────────────
const SERVICE_COLORS = [
    { bg: '#1a6e8e', light: '#d0eaf5' },
    { bg: '#8e4a1a', light: '#f5e0d0' },
    { bg: '#1a8e4a', light: '#d0f5e0' },
    { bg: '#7a1a8e', light: '#ead0f5' },
    { bg: '#8e8e1a', light: '#f5f5d0' },
    { bg: '#8e1a4a', light: '#f5d0e0' },
    { bg: '#1a4a8e', light: '#d0dff5' },
    { bg: '#3d8e1a', light: '#ddf5d0' },
];

const MONTH_COLORS = [
    { header: '#2d6a6a', row: '#f0f9f9' },
    { header: '#5D3A1A', row: '#fff8f0' },
    { header: '#2d4a6a', row: '#f0f5ff' },
];

// ── DEFAULT DEPARTMENTS ───────────────────────────────────────
const DEFAULT_DEPARTMENTS = [
    { id: 'receptie',    label: 'Recepție',     icon: 'fa-concierge-bell', color: '#2d6a6a' },
    { id: 'bucatarie',   label: 'Bucătărie',    icon: 'fa-utensils',       color: '#8e4a1a' },
    { id: 'restaurant',  label: 'Restaurant',   icon: 'fa-wine-glass-alt', color: '#7a1a8e' },
    { id: 'wellness',    label: 'Wellness/Spa',  icon: 'fa-spa',            color: '#1a8e4a' },
    { id: 'housekeeping',label: 'Housekeeping', icon: 'fa-broom',          color: '#1a4a8e' },
    { id: 'tehnic',      label: 'Tehnic',       icon: 'fa-tools',          color: '#8e8e1a' },
];

function getServiceColor(serviceName) {
    if (!serviceName) return SERVICE_COLORS[0];
    let hash = 0;
    for (let i = 0; i < serviceName.length; i++) hash = serviceName.charCodeAt(i) + ((hash << 5) - hash);
    return SERVICE_COLORS[Math.abs(hash) % SERVICE_COLORS.length];
}

function getDeptColor(deptId) {
    const d = getDepartments().find(d => d.id === deptId);
    return d ? d.color : '#2d6a6a';
}

// ── DATA STORES ───────────────────────────────────────────────
function safeGet(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch(e) { return fallback; }
}
function safeSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) {}
}

let rooms          = safeGet('hestia_rooms', []);
let customServices = safeGet('hestia_services', []);
let roomServices   = safeGet('hestia_room_services', []);
let workingHours   = safeGet('hestia_working_hours', Array.from({length: 24}, (_, h) => h >= 6 && h <= 23));
let departments    = safeGet('hestia_departments', DEFAULT_DEPARTMENTS);
let nextServiceId  = customServices.length ? Math.max(...customServices.map(s => s.id)) + 1 : 1;
let nextDeptId     = departments.length ? Math.max(...departments.map(d => typeof d.id === 'number' ? d.id : 0)) + 1 : 100;

function getDepartments() {
    return departments && departments.length ? departments : DEFAULT_DEPARTMENTS;
}

// ── Firestore sync ────────────────────────────────────────────
const HOTEL_DOC = () => doc(db, "hestia_hotels", "main");

async function loadFromFirestore() {
    try {
        const snap = await getDoc(HOTEL_DOC());
        if (snap.exists()) {
            const data = snap.data();
            if (data.rooms)          { rooms = data.rooms; safeSet('hestia_rooms', rooms); }
            if (data.customServices) { customServices = data.customServices; safeSet('hestia_services', customServices); }
            if (data.roomServices)   { roomServices = data.roomServices; safeSet('hestia_room_services', roomServices); }
            if (data.workingHours)   { workingHours = data.workingHours; safeSet('hestia_working_hours', workingHours); }
            if (data.departments)    { departments = data.departments; safeSet('hestia_departments', departments); }
            if (customServices.length) nextServiceId = Math.max(...customServices.map(s => s.id)) + 1;
        }
    } catch(e) {
        console.warn("Firestore load failed, using localStorage:", e);
    }
}

async function saveToFirestore() {
    try {
        await setDoc(HOTEL_DOC(), { rooms, customServices, roomServices, workingHours, departments }, { merge: true });
    } catch(e) {
        console.warn("Firestore save failed:", e);
    }
}

function updateStorage() {
    safeSet('hestia_rooms', rooms);
    safeSet('hestia_services', customServices);
    safeSet('hestia_room_services', roomServices);
    safeSet('hestia_working_hours', workingHours);
    safeSet('hestia_departments', departments);
    saveToFirestore();
}

const t = key => i18n.t(key);

function getTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function formatDateRO(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr + 'T00:00:00');
    return `${d.getDate()} ${i18n.month(d.getMonth(), true)} ${d.getFullYear()}`;
}

function getPricingLabel(mode) {
    const map = {
        per_service: t('pricing_per_service'),
        per_person:  t('pricing_per_person'),
        per_hour:    t('pricing_per_hour'),
        per_night:   t('pricing_per_night'),
        custom:      t('pricing_custom')
    };
    return map[mode] || t('pricing_per_service');
}

function sortedRooms() {
    return [...rooms].sort((a, b) => {
        const na = parseInt(a.num) || a.num;
        const nb = parseInt(b.num) || b.num;
        return na > nb ? 1 : na < nb ? -1 : 0;
    });
}

function getConflicts() {
    const grouped = {};
    roomServices.forEach(rs => {
        if (!rs.time) return;
        const key = rs.serviceName + '||' + rs.time + '||' + (rs.date || '');
        if (!grouped[key]) grouped[key] = { serviceName: rs.serviceName, time: rs.time, date: rs.date || '', rooms: [] };
        grouped[key].rooms.push(rs.roomNum);
    });
    return Object.values(grouped).filter(g => g.rooms.length > 1);
}

function hasConflict(roomNum, serviceName, time, date) {
    if (!time) return false;
    return roomServices.some(rs =>
        rs.serviceName === serviceName &&
        rs.time === time &&
        (rs.date || '') === (date || '') &&
        rs.roomNum !== roomNum
    );
}

function isRoomCurrentlyOccupied(room) {
    const today = getTodayStr();
    return room.status === 'Ocupat' && room.checkIn && room.checkOut &&
           today >= room.checkIn && today < room.checkOut;
}

// ── CUSTOM CALENDAR ───────────────────────────────────────────
function openHestiaCalendar({ initialValue, minDate, highlightDate, onSelect }) {
    const existing = document.getElementById('hestiaCalendarPopup');
    if (existing) existing.remove();

    let viewDate = initialValue
        ? new Date(initialValue + 'T00:00:00')
        : (minDate ? new Date(minDate + 'T00:00:00') : new Date());

    const overlay = document.createElement('div');
    overlay.id = 'hestiaCalendarPopup';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:9999;display:flex;justify-content:center;align-items:center;background:rgba(0,0,0,0.5);';

    function render() {
        const year = viewDate.getFullYear(), month = viewDate.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const todayStr = getTodayStr();
        const monthLabel = `${i18n.month(month)} ${year}`;
        let firstDay = new Date(year, month, 1).getDay();
        let emptySlots = firstDay === 0 ? 6 : firstDay - 1;
        let daysHtml = '';
        for (let i = 0; i < emptySlots; i++) daysHtml += '<div></div>';
        for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
            const isToday = iso === todayStr, isSelected = iso === initialValue;
            const isHighlighted = highlightDate && iso === highlightDate;
            const isPast = minDate && iso < minDate;
            let bg = 'transparent', color = '#333', border = 'none', fontWeight = 'normal', opacity = '1', cursor = 'pointer';
            if (isPast) { opacity = '0.3'; cursor = 'not-allowed'; }
            else if (isSelected) { bg = 'var(--hestia-green)'; color = 'white'; fontWeight = 'bold'; border = '2px solid var(--hestia-green)'; }
            else if (isHighlighted) { bg = 'var(--hestia-brown)'; color = 'white'; fontWeight = 'bold'; }
            else if (isToday) { border = '2px solid var(--hestia-green)'; color = 'var(--hestia-green)'; fontWeight = 'bold'; }
            daysHtml += `<div class="hcal-day" data-iso="${iso}" data-past="${isPast?'1':'0'}" style="display:flex;justify-content:center;align-items:center;height:38px;border-radius:50%;background:${bg};color:${color};border:${border};font-weight:${fontWeight};opacity:${opacity};cursor:${cursor};font-size:14px;">${d}</div>`;
        }
        overlay.innerHTML = `<div style="background:white;border-radius:16px;border:3px solid var(--hestia-green);overflow:hidden;width:360px;max-width:95vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
            <div style="background:var(--hestia-green);padding:16px 20px;display:flex;justify-content:space-between;align-items:center;">
                <button id="hcalPrev" style="background:rgba(255,255,255,0.2);border:none;color:white;width:36px;height:36px;border-radius:50%;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-chevron-left"></i></button>
                <span style="color:white;font-size:18px;font-weight:bold;">${monthLabel}</span>
                <button id="hcalNext" style="background:rgba(255,255,255,0.2);border:none;color:white;width:36px;height:36px;border-radius:50%;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(7,1fr);padding:12px 16px 4px;gap:4px;">
                ${['Lu','Ma','Mi','Jo','Vi','Sâ','Du'].map(d=>`<div style="text-align:center;font-size:12px;font-weight:bold;color:var(--hestia-brown);padding:4px 0;">${d}</div>`).join('')}
            </div>
            <div style="display:grid;grid-template-columns:repeat(7,1fr);padding:4px 16px 16px;gap:4px;">${daysHtml}</div>
            <div style="padding:0 16px 16px;display:flex;gap:8px;">
                <button id="hcalToday" style="flex:1;padding:10px;background:var(--hestia-green);color:white;border:none;border-radius:10px;cursor:pointer;font-size:14px;font-weight:bold;"><i class="fas fa-calendar-day"></i> Azi</button>
                <button id="hcalCancel" style="flex:1;padding:10px;background:#f0f0f0;color:#555;border:none;border-radius:10px;cursor:pointer;font-size:14px;font-weight:bold;"><i class="fas fa-times"></i> Anulează</button>
            </div>
            ${highlightDate?`<div style="padding:0 16px 14px;font-size:12px;color:#888;text-align:center;"><span style="display:inline-block;width:12px;height:12px;background:var(--hestia-brown);border-radius:50%;margin-right:4px;vertical-align:middle;"></span>Data sosirii: <strong>${formatDateRO(highlightDate)}</strong></div>`:''}
        </div>`;
        overlay.querySelector('#hcalPrev').onclick = (e) => { e.stopPropagation(); viewDate.setMonth(viewDate.getMonth()-1); render(); };
        overlay.querySelector('#hcalNext').onclick = (e) => { e.stopPropagation(); viewDate.setMonth(viewDate.getMonth()+1); render(); };
        overlay.querySelector('#hcalToday').onclick = (e) => { e.stopPropagation(); const ti=getTodayStr(); if(minDate&&ti<minDate)return; onSelect(ti); overlay.remove(); };
        overlay.querySelector('#hcalCancel').onclick = (e) => { e.stopPropagation(); overlay.remove(); };
        overlay.querySelectorAll('.hcal-day').forEach(cell => {
            if (cell.dataset.past==='1') return;
            cell.onclick = (e) => { e.stopPropagation(); onSelect(cell.dataset.iso); overlay.remove(); };
        });
        overlay.onclick = (e) => { if(e.target===overlay) overlay.remove(); };
    }
    render();
    document.body.appendChild(overlay);
}

// ── LANGUAGE DROPDOWN ─────────────────────────────────────────
function buildLangDropdown(containerId) {
    const container = document.getElementById(containerId || 'langDropdownContainer');
    if (!container) return;

    if (window._hestiaLangCloseHandler) {
        document.removeEventListener('click', window._hestiaLangCloseHandler, true);
    }

    const current = i18n.languages.find(l => l.code === i18n.lang) || i18n.languages[0];

    container.innerHTML = `<div style="position:relative;">
        <button id="langToggleBtn_${containerId||'main'}" style="width:100%;background:rgba(255,255,255,0.15);border:2px solid rgba(255,255,255,0.3);color:white;padding:10px 14px;border-radius:10px;cursor:pointer;font-size:15px;display:flex;align-items:center;gap:8px;justify-content:space-between;">
            <span>${current.flag} ${current.label}</span>
            <i class="fas fa-chevron-up" style="font-size:12px;transition:transform 0.2s;" id="langChevron_${containerId||'main'}"></i>
        </button>
        <div id="langMenu_${containerId||'main'}" style="display:none;position:fixed;background:white;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.25);overflow:hidden;z-index:9990;min-width:200px;max-height:320px;overflow-y:auto;border:1px solid #ddd;">
            ${i18n.languages.map(l=>`<button class="lang-option" data-code="${l.code}" style="width:100%;background:${l.code===i18n.lang?'rgba(0,128,128,0.08)':'white'};border:none;padding:10px 16px;cursor:pointer;font-size:14px;display:flex;align-items:center;gap:10px;color:${l.code===i18n.lang?'var(--hestia-green)':'#333'};font-weight:${l.code===i18n.lang?'bold':'normal'};text-align:left;"><span style="font-size:18px;">${l.flag}</span> ${l.label}${l.code===i18n.lang?' <i class="fas fa-check" style="margin-left:auto;color:var(--hestia-green);"></i>':''}</button>`).join('')}
        </div>
    </div>`;

    const btnId  = `langToggleBtn_${containerId||'main'}`;
    const menuId = `langMenu_${containerId||'main'}`;
    const chevId = `langChevron_${containerId||'main'}`;

    const btn  = container.querySelector(`#${btnId}`);
    const menu = container.querySelector(`#${menuId}`);
    const chev = container.querySelector(`#${chevId}`);

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = menu.style.display === 'block';
        if (!isOpen) {
            const rect = btn.getBoundingClientRect();
            const menuH = Math.min(320, i18n.languages.length * 44);
            menu.style.top  = (rect.top - menuH - 4) > 8 ? (rect.top - menuH - 4) + 'px' : (rect.bottom + 4) + 'px';
            menu.style.left  = rect.left + 'px';
            menu.style.width = rect.width + 'px';
        }
        menu.style.display = isOpen ? 'none' : 'block';
        chev.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
    });

    container.querySelectorAll('.lang-option').forEach(optBtn => {
        optBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            i18n.lang = optBtn.getAttribute('data-code');
            menu.style.display = 'none';
            chev.style.transform = 'rotate(0deg)';
            applyLanguage();
        });
    });

    window._hestiaLangCloseHandler = () => {
        ['main','login'].forEach(id => {
            const m = document.getElementById(`langMenu_${id}`);
            const c = document.getElementById(`langChevron_${id}`);
            if (m && m.style.display === 'block') {
                m.style.display = 'none';
                if (c) c.style.transform = 'rotate(0deg)';
            }
        });
    };
    document.addEventListener('click', window._hestiaLangCloseHandler, true);
}

// ── applyLanguage ─────────────────────────────────────────────
function applyLanguage() {
    const navMap = [
        { id: 'navDashboard',    icon: 'fa-th-large',       key: 'nav_dashboard' },
        { id: 'navReservations', icon: 'fa-calendar-alt',   key: 'nav_reservations' },
        { id: 'navCommunication',icon: 'fa-comments',       key: 'nav_communication' },
        { id: 'navSettings',     icon: 'fa-cog',            key: 'nav_schedule' },
    ];
    navMap.forEach(({id, icon, key}) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = `<i class="fas ${icon}"></i> ${t(key)}`;
    });

    const openBtn = document.getElementById('openModalBtn');
    if (openBtn) openBtn.innerHTML = `<i class="fas fa-plus"></i> ${t('btn_new_reservation')}`;

    const logoutBtn = document.getElementById('navLogout');
    if (logoutBtn) logoutBtn.innerHTML = `<i class="fas fa-sign-out-alt"></i> ${t('logout')}`;

    _updateReservationModalLabels();
    buildLangDropdown('langDropdownContainer');

    const activeNav = document.querySelector('.nav-link.active');
    if (activeNav) {
        const id = activeNav.id;
        if      (id === 'navDashboard')       { document.getElementById('pageTitle').innerText = t('greeting');                renderDashboard(); }
        else if (id === 'navReservations')    { document.getElementById('pageTitle').innerText = t('page_reservations_title'); renderTimeline(); }
        else if (id === 'navCommunication')   { document.getElementById('pageTitle').innerText = 'Comunicare Departamente';    renderCommunication(); }
        else if (id === 'navSettings')        { document.getElementById('pageTitle').innerText = 'Setări';                     renderSettings(); }
    }
}

function _updateReservationModalLabels() {
    const fields = {
        'labelGuestName':  'guest_name',
        'labelRoomSelect': 'room_number_label',
        'labelCheckIn':    'check_in',
        'labelCheckOut':   'check_out'
    };
    Object.entries(fields).forEach(([id, key]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = t(key) + ':';
    });
    const mt = document.getElementById('modalNewResTitle');
    if (mt) mt.textContent = t('modal_new_reservation');
    const cb = document.querySelector('#reservationModal .btn-confirm');
    if (cb) cb.textContent = t('btn_confirm_reservation');
}

let renderDashboard, renderTimeline, renderCommunication, renderSettings;

// ============================================================
document.addEventListener('DOMContentLoaded', async () => {

    await loadFromFirestore();

    const mainModal        = document.getElementById('reservationModal');
    const guestNameInput   = document.getElementById('guestName');
    const roomSelect       = document.getElementById('roomSelect');
    const checkInDisplay   = document.getElementById('checkInDisplay');
    const checkOutDisplay  = document.getElementById('checkOutDisplay');
    const navDashboard     = document.getElementById('navDashboard');
    const navReservations  = document.getElementById('navReservations');
    const navCommunication = document.getElementById('navCommunication');
    const navSettings      = document.getElementById('navSettings');
    const navLogout        = document.getElementById('navLogout');
    const pageTitle        = document.getElementById('pageTitle');
    const dashboardSection = document.getElementById('dashboardSection');
    const infoSection      = document.getElementById('infoSection');
    const dynamicContent   = document.getElementById('dynamicContent');

    let timelineDate        = new Date();
    let selectedCheckInRaw  = null;
    let selectedCheckOutRaw = null;
    let timelineView        = 'month';
    let dragRoomNum = null, dragStartDate = null, dragEndDate = null, isDragging = false;

    function populateRoomSelect() {
        const sorted = sortedRooms();
        roomSelect.innerHTML = sorted.map(r => `<option value="${r.num}">${t('room_detail_title')} ${r.num} - ${r.type}</option>`).join('');
    }

    // ══════════════════════════════════════════════════════════
    // DASHBOARD — grid camere + tabel rezervări
    // ══════════════════════════════════════════════════════════
    renderDashboard = function() {
        const sorted = sortedRooms();
        const conflicts = getConflicts();

        let conflictHtml = '';
        if (conflicts.length > 0) {
            conflictHtml = `<div id="conflictBadge" style="background:#c0392b;color:white;padding:12px 20px;border-radius:10px;margin-bottom:20px;display:flex;align-items:center;gap:10px;font-size:15px;cursor:pointer;" onclick="window._switchPage('settings')">
                <i class="fas fa-exclamation-triangle"></i>
                <strong>${conflicts.length} ${t('conflict_badge')}</strong>
                <span style="text-decoration:underline;font-weight:normal;margin-left:4px;">${t('open_schedule')}</span>
            </div>`;
        }

        let gridHtml = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:10px;margin-bottom:32px;">';
        sorted.forEach(room => {
            const realOcc = isRoomCurrentlyOccupied(room);
            const isReserved = room.status === 'Ocupat' && !realOcc;
            const bc  = realOcc ? '#c0392b' : (isReserved ? '#e67e22' : 'var(--hestia-green)');
            const bg  = realOcc ? '#fdecea' : (isReserved ? '#fef5e7' : '#eafaf1');
            const icon= realOcc ? 'fa-lock' : (isReserved ? 'fa-clock' : 'fa-check');
            const svcCount = roomServices.filter(rs => rs.roomNum === room.num).length;

            gridHtml += `<div class="room-grid-card" data-roomnum="${room.num}"
                style="background:${bg};border-radius:12px;border:2px solid ${bc};padding:12px 8px;cursor:pointer;text-align:center;transition:transform 0.15s,box-shadow 0.15s;position:relative;"
                title="${room.type}${realOcc?' — '+room.guest:''}">
                ${svcCount > 0 ? `<span style="position:absolute;top:4px;right:6px;background:var(--hestia-brown);color:white;border-radius:10px;font-size:10px;padding:1px 6px;">${svcCount}</span>` : ''}
                <div style="font-size:20px;font-weight:bold;color:${bc};">${room.num}</div>
                <div style="font-size:10px;color:#888;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${room.type}</div>
                <div style="margin-top:6px;"><i class="fas ${icon}" style="font-size:13px;color:${bc};"></i></div>
                ${realOcc ? `<div style="font-size:10px;color:#c0392b;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${room.guest}</div>` : ''}
            </div>`;
        });
        gridHtml += '</div>';

        let tableRows = '';
        sorted.forEach(room => {
            const realOcc = isRoomCurrentlyOccupied(room);
            const idx = rooms.indexOf(room);
            let statusHtml = '';
            if (realOcc) {
                statusHtml = `<span style="color:#c0392b;font-weight:bold;"><i class="fas fa-circle" style="font-size:10px;margin-right:5px;"></i>${t('status_occupied')}${room.checkOut?`<br><small style="font-weight:normal;color:#888;">${t('until')} ${formatDateRO(room.checkOut)}</small>`:''}</span>`;
            } else if (room.status==='Ocupat' && room.checkIn && getTodayStr() < room.checkIn) {
                statusHtml = `<span style="color:var(--hestia-green);font-weight:bold;"><i class="fas fa-circle" style="font-size:10px;margin-right:5px;"></i>${t('status_available')}<br><small style="font-weight:normal;color:#e67e22;">${t('reserved_from')} ${formatDateRO(room.checkIn)}</small></span>`;
            } else {
                statusHtml = `<span style="color:var(--hestia-green);font-weight:bold;"><i class="fas fa-circle" style="font-size:10px;margin-right:5px;"></i>${t('status_available')}</span>`;
            }
            tableRows += `<tr>
                <td><strong>${t('room_detail_title')} ${room.num}</strong><br><small style="color:#888;">${room.type}</small></td>
                <td>${room.guest!=='-'?room.guest:'<span style="color:#bbb;">&#8212;</span>'}</td>
                <td>${statusHtml}</td>
                <td style="display:flex;justify-content:space-between;align-items:center;">${room.price}${realOcc?`<button class="release-btn" data-index="${idx}" style="color:var(--hestia-brown);background:none;border:none;cursor:pointer;font-size:18px;"><i class="fas fa-sign-out-alt"></i></button>`:''}</td>
            </tr>`;
        });

        dashboardSection.innerHTML = `
            ${conflictHtml}
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <h3 style="margin:0;color:var(--hestia-green);">${t('rooms_count')} (${rooms.length})</h3>
                <button id="addRoomBtnDash" class="btn-primary" style="padding:8px 16px;font-size:14px;"><i class="fas fa-plus"></i> ${t('btn_add_room')}</button>
            </div>
            ${gridHtml}
            <h3 style="color:var(--hestia-green);margin-bottom:14px;border-top:2px solid #eee;padding-top:20px;">${t('col_guest')} / ${t('col_status')}</h3>
            <table class="hestia-table">
                <thead><tr>
                    <th style="width:150px;">${t('col_room')}</th>
                    <th>${t('col_guest')}</th>
                    <th>${t('col_status')}</th>
                    <th>${t('col_price_night')}</th>
                </tr></thead>
                <tbody>${tableRows}</tbody>
            </table>`;

        dashboardSection.querySelectorAll('.room-grid-card').forEach(card => {
            card.addEventListener('mouseenter', () => {
                card.style.transform = 'translateY(-3px)';
                card.style.boxShadow = '0 6px 20px rgba(0,0,0,0.15)';
            });
            card.addEventListener('mouseleave', () => {
                card.style.transform = '';
                card.style.boxShadow = '';
            });
            card.addEventListener('click', () => {
                const roomNum = card.getAttribute('data-roomnum');
                const idx = rooms.findIndex(r => r.num === roomNum);
                if (idx >= 0) openRoomDetailModal(idx, true);
            });
        });

        document.getElementById('addRoomBtnDash').onclick = () => openRoomModal(null);

        dashboardSection.querySelectorAll('.release-btn').forEach(btn => {
            btn.onclick = function() {
                const idx = parseInt(this.getAttribute('data-index'));
                if (confirm(`${t('confirm_release')} ${rooms[idx].num}?`)) {
                    const num = rooms[idx].num;
                    rooms[idx].guest="-"; rooms[idx].status="Disponibil";
                    rooms[idx].checkIn=null; rooms[idx].checkOut=null; rooms[idx].services=[];
                    roomServices = roomServices.filter(rs => rs.roomNum !== num);
                    updateStorage(); renderDashboard();
                }
            };
        });
    };

    // ══════════════════════════════════════════════════════════
    // REZERVĂRI — timeline cu celule colorate îmbunătățit
    // ══════════════════════════════════════════════════════════
    function getReservationDetail(room, dateStr) {
        if (room.reservations && room.reservations.length) {
            const r = room.reservations.find(r => dateStr >= r.checkIn && dateStr < r.checkOut);
            if (r) return r;
        }
        if (room.checkIn && room.checkOut && dateStr >= room.checkIn && dateStr < room.checkOut)
            return { guest: room.guest, checkIn: room.checkIn, checkOut: room.checkOut, id: 'legacy' };
        return null;
    }

    function buildUnifiedTimeline(months3) {
        const sorted = sortedRooms();
        const todayStr = getTodayStr();

        let allDays = [];
        months3.forEach(({year, month}, mIdx) => {
            const dim = new Date(year, month+1, 0).getDate();
            for (let d = 1; d <= dim; d++) {
                const iso = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
                allDays.push({ iso, d, month, year, mIdx });
            }
        });

        const isSingle = months3.length === 1;

        // Culori îmbunătățite pentru timeline
        // Liber: verde deschis (#c8ecd4)
        // Ocupat: maro închis (#5D3A1A)
        // Border: gri închis (#888)

        let html = `<div class="timeline-scroll-wrapper"><table class="timeline-table timeline-table-v2" style="border-collapse:collapse;"><thead>`;

        html += `<tr><th class="sticky-col sticky-header" style="min-width:80px;z-index:15;border:1px solid #666;">${t('col_room')}</th>`;
        months3.forEach(({year, month}, mIdx) => {
            const dim = new Date(year, month+1, 0).getDate();
            const mc = MONTH_COLORS[mIdx % MONTH_COLORS.length];
            html += `<th colspan="${dim}" style="background:${mc.header};color:white;font-size:13px;padding:7px 4px;text-align:center;position:sticky;top:0;z-index:10;border:1px solid #555;border-right:${mIdx < months3.length-1?'4px solid rgba(255,255,255,0.6)':'1px solid #555'};">
                ${i18n.month(month)} ${year}
            </th>`;
        });
        html += `</tr>`;

        html += `<tr><th class="sticky-col sticky-header" style="z-index:15;background:#f0f0f0;border:1px solid #666;"></th>`;
        allDays.forEach(({iso, d, mIdx}) => {
            const isToday   = iso === todayStr;
            const date      = new Date(iso+'T00:00:00');
            const dow       = date.getDay();
            const isWeekend = dow===0||dow===6;
            const mc        = MONTH_COLORS[mIdx % MONTH_COLORS.length];
            const isFirst   = d === 1 && !isSingle;
            let bgDay, colorDay, borderStyle;
            if (isToday) {
                bgDay = mc.header; colorDay = 'white'; borderStyle = '2px solid #222';
            } else if (isWeekend) {
                bgDay = '#dde8e8'; colorDay = mc.header; borderStyle = '1px solid #777';
            } else {
                bgDay = '#f0f0f0'; colorDay = '#444'; borderStyle = '1px solid #888';
            }
            html += `<th class="day-header-cell sticky-header" data-date="${iso}"
                style="min-width:30px;padding:4px 1px;font-size:11px;background:${bgDay};color:${colorDay};
                position:sticky;top:30px;z-index:10;text-align:center;font-weight:${isToday?'bold':'normal'};
                border:${borderStyle};
                ${isFirst?'border-left:3px solid #555;':''}">
                ${d}
            </th>`;
        });
        html += `</tr></thead><tbody>`;

        sorted.forEach(room => {
            html += `<tr><td class="sticky-col" style="font-size:13px;padding:6px 10px;white-space:nowrap;border:1px solid #888;background:#fff;">${room.num}<br><small style="color:#aaa;">${room.type}</small></td>`;
            allDays.forEach(({iso, d, mIdx}) => {
                const res     = getReservationDetail(room, iso);
                const occ     = !!res;
                const isFirst = d === 1 && !isSingle;
                const title   = occ ? `${res.guest} (${formatDateRO(res.checkIn)} → ${formatDateRO(res.checkOut)})` : t('status_available');

                // Liber = verde deschis; Ocupat = maro închis
                const bgColor = occ ? '#4a2208' : '#d4f0dc';
                const borderColor = occ ? '#3a1a06' : '#7aba8e';

                html += `<td class="timeline-cell-v2" data-room="${room.num}" data-date="${iso}" data-occ="${occ?'1':'0'}"
                    style="background:${bgColor};
                    border:1px solid ${borderColor};
                    ${isFirst?'border-left:3px solid #555;':''}
                    height:30px;min-width:30px;cursor:pointer;user-select:none;"
                    title="${title}">
                </td>`;
            });
            html += '</tr>';
        });

        html += '</tbody></table></div>';
        return html;
    }

    renderTimeline = function() {
        const year = timelineDate.getFullYear(), month = timelineDate.getMonth();
        let months3 = [];
        if (timelineView === 'month') {
            months3 = [{year, month}];
        } else {
            for (let i = 0; i < 3; i++) {
                const d = new Date(year, month+i, 1);
                months3.push({year: d.getFullYear(), month: d.getMonth()});
            }
        }

        let legendColors = '';
        if (timelineView === '3months') {
            legendColors = months3.map(({year, month}, mIdx) => {
                const mc = MONTH_COLORS[mIdx % MONTH_COLORS.length];
                return `<span style="display:flex;align-items:center;gap:5px;font-size:12px;">
                    <span style="width:14px;height:14px;background:${mc.header};display:inline-block;border-radius:3px;opacity:0.9;"></span>
                    ${i18n.month(month, true)} ${year}
                </span>`;
            }).join('');
        }

        dynamicContent.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
            <h3 style="margin:0;">${t('page_reservations_title')}</h3>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <div style="display:flex;border:2px solid var(--hestia-green);border-radius:8px;overflow:hidden;">
                    <button id="viewMonth" style="padding:8px 16px;border:none;cursor:pointer;font-size:14px;font-weight:bold;background:${timelineView==='month'?'var(--hestia-green)':'white'};color:${timelineView==='month'?'white':'var(--hestia-green)'};">
                        <i class="fas fa-calendar-alt"></i> ${t('view_month')}
                    </button>
                    <button id="view3Month" style="padding:8px 16px;border:none;cursor:pointer;font-size:14px;font-weight:bold;background:${timelineView==='3months'?'var(--hestia-green)':'white'};color:${timelineView==='3months'?'white':'var(--hestia-green)'};">
                        <i class="fas fa-calendar"></i> ${t('view_3months')}
                    </button>
                </div>
                <button id="prevTimeline" class="btn-primary" style="padding:8px 15px;"><i class="fas fa-chevron-left"></i></button>
                <button id="nextTimeline" class="btn-primary" style="padding:8px 15px;"><i class="fas fa-chevron-right"></i></button>
            </div>
        </div>
        <div style="display:flex;gap:12px;margin-bottom:12px;flex-wrap:wrap;align-items:center;">
            <span style="display:flex;align-items:center;gap:6px;font-size:13px;">
                <span style="width:16px;height:12px;background:#4a2208;display:inline-block;border-radius:2px;border:1px solid #3a1a06;"></span>${t('legend_occupied')}
            </span>
            <span style="display:flex;align-items:center;gap:6px;font-size:13px;">
                <span style="width:16px;height:12px;background:#d4f0dc;display:inline-block;border-radius:2px;border:1px solid #7aba8e;"></span>${t('legend_available')}
            </span>
            ${legendColors}
            <span style="font-size:12px;color:#888;margin-left:auto;"><i class="fas fa-mouse-pointer"></i> ${t('drag_to_select')}</span>
        </div>
        <div id="timelineTableContainer" style="border:2px solid #888;border-radius:10px;overflow:hidden;">
            ${buildUnifiedTimeline(months3)}
        </div>`;

        document.getElementById('viewMonth').onclick  = () => { timelineView='month';   renderTimeline(); };
        document.getElementById('view3Month').onclick = () => { timelineView='3months'; renderTimeline(); };
        document.getElementById('prevTimeline').onclick = () => { timelineDate.setMonth(timelineDate.getMonth()-(timelineView==='3months'?3:1)); renderTimeline(); };
        document.getElementById('nextTimeline').onclick = () => { timelineDate.setMonth(timelineDate.getMonth()+(timelineView==='3months'?3:1)); renderTimeline(); };

        bindTimelineCells();
    };

    function bindTimelineCells() {
        const cells = document.querySelectorAll('.timeline-cell-v2');
        cells.forEach(cell => {
            cell.addEventListener('mouseenter', function() {
                const roomNum = this.getAttribute('data-room');
                const date    = this.getAttribute('data-date');
                const occ     = this.getAttribute('data-occ') === '1';
                if (occ && !isDragging) showTimelineTooltip(this, roomNum, date);
                if (isDragging && dragRoomNum === roomNum) {
                    dragEndDate = date;
                    highlightDragSelection(dragRoomNum, dragStartDate, dragEndDate);
                }
            });
            cell.addEventListener('mouseleave', () => hideTimelineTooltip());
            cell.addEventListener('mousedown', function(e) {
                e.preventDefault();
                const roomNum = this.getAttribute('data-room');
                const date    = this.getAttribute('data-date');
                const occ     = this.getAttribute('data-occ') === '1';
                if (occ) { openReservationPopup(roomNum, date); return; }
                isDragging = true; dragRoomNum = roomNum; dragStartDate = date; dragEndDate = date;
                highlightDragSelection(dragRoomNum, dragStartDate, dragEndDate);
            });
        });

        document.addEventListener('mouseup', function onUp() {
            if (isDragging) {
                isDragging = false;
                clearDragHighlight();
                if (dragStartDate && dragEndDate && dragRoomNum) {
                    const start = dragStartDate <= dragEndDate ? dragStartDate : dragEndDate;
                    const end   = dragStartDate <= dragEndDate ? dragEndDate   : dragStartDate;
                    const endPlusOne = new Date(end+'T00:00:00');
                    endPlusOne.setDate(endPlusOne.getDate()+1);
                    const checkOut = endPlusOne.toISOString().split('T')[0];
                    openNewReservationFromDrag(dragRoomNum, start, checkOut);
                }
                dragRoomNum = null; dragStartDate = null; dragEndDate = null;
            }
        });
    }

    function highlightDragSelection(roomNum, startDate, endDate) {
        clearDragHighlight();
        const start = startDate <= endDate ? startDate : endDate;
        const end   = startDate <= endDate ? endDate   : startDate;
        document.querySelectorAll(`.timeline-cell-v2[data-room="${roomNum}"]`).forEach(cell => {
            const d = cell.getAttribute('data-date');
            if (d >= start && d <= end) {
                cell.style.outline = '2px solid var(--hestia-green)';
                cell.style.opacity = '0.75';
                cell.style.background = 'var(--hestia-green)';
            }
        });
    }

    function clearDragHighlight() {
        document.querySelectorAll('.timeline-cell-v2').forEach(cell => {
            cell.style.outline = '';
            cell.style.opacity = '';
            const occ = cell.getAttribute('data-occ') === '1';
            cell.style.background = occ ? '#4a2208' : '#d4f0dc';
        });
    }

    let tooltipEl = null;
    function showTimelineTooltip(cell, roomNum, date) {
        hideTimelineTooltip();
        const room = rooms.find(r => r.num === roomNum);
        if (!room) return;
        const res = getReservationDetail(room, date);
        if (!res) return;
        const tooltip = document.createElement('div');
        tooltip.id = 'hestiaTimelineTooltip';
        tooltip.style.cssText = 'position:fixed;z-index:9998;background:rgba(30,30,30,0.95);color:white;padding:10px 14px;border-radius:10px;font-size:13px;pointer-events:none;max-width:220px;box-shadow:0 4px 16px rgba(0,0,0,0.3);line-height:1.6;';
        tooltip.innerHTML = `<strong style="font-size:14px;">${t('room_detail_title')} ${roomNum}</strong><br><i class="fas fa-user"></i> ${res.guest}<br><i class="fas fa-sign-in-alt"></i> ${formatDateRO(res.checkIn)}<br><i class="fas fa-sign-out-alt"></i> ${formatDateRO(res.checkOut)}`;
        document.body.appendChild(tooltip);
        tooltipEl = tooltip;
        const rect = cell.getBoundingClientRect();
        let top = rect.bottom + 6, left = rect.left;
        if (top + 120 > window.innerHeight) top = rect.top - 120;
        if (left + 220 > window.innerWidth) left = window.innerWidth - 230;
        tooltip.style.top = top + 'px';
        tooltip.style.left = left + 'px';
    }

    function hideTimelineTooltip() {
        if (tooltipEl) { tooltipEl.remove(); tooltipEl = null; }
    }

    function openReservationPopup(roomNum, date) {
        const room = rooms.find(r => r.num === roomNum);
        if (!room) return;
        const res = getReservationDetail(room, date);
        if (!res) return;
        openTimelineDetailModal(room, rooms.indexOf(room), res);
    }

    function openNewReservationFromDrag(roomNum, checkIn, checkOut) {
        selectedCheckInRaw = checkIn;
        selectedCheckOutRaw = checkOut;
        populateRoomSelect();
        const opt = roomSelect.querySelector(`option[value="${roomNum}"]`);
        if (opt) opt.selected = true;
        checkInDisplay.innerText = formatDateRO(checkIn);
        checkOutDisplay.innerText = formatDateRO(checkOut);
        _updateReservationModalLabels();
        mainModal.style.display = 'flex';
    }

    // ── Full Reservation Detail Modal (with services) ─────────
    function openTimelineDetailModal(room, idx, res) {
        const modal = createModal(`
        <div class="modal-content" style="width:640px;">
            <div class="modal-header" style="background:var(--hestia-brown);">
                <h2><i class="fas fa-calendar-check"></i> ${t('room_detail_title')} ${room.num}</h2>
                <span class="close-btn" id="closeTDM">&times;</span>
            </div>
            <div class="modal-body" style="padding:24px 28px;">
                <div class="form-group"><label>${t('col_guest')}:</label><input type="text" id="tdmGuest" value="${res.guest}"></div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
                    <div class="form-group">
                        <label>Check-in:</label>
                        <div id="tdmCheckInBtn" class="custom-picker-trigger" style="cursor:pointer;">
                            <span id="tdmCheckInDisplay">${res.checkIn ? formatDateRO(res.checkIn) : t('pick_date')}</span>
                            <i class="fas fa-sign-in-alt"></i>
                        </div>
                        <input type="hidden" id="tdmCheckIn" value="${res.checkIn || ''}">
                    </div>
                    <div class="form-group">
                        <label>Check-out:</label>
                        <div id="tdmCheckOutBtn" class="custom-picker-trigger" style="cursor:pointer;">
                            <span id="tdmCheckOutDisplay">${res.checkOut ? formatDateRO(res.checkOut) : t('pick_date')}</span>
                            <i class="fas fa-sign-out-alt"></i>
                        </div>
                        <input type="hidden" id="tdmCheckOut" value="${res.checkOut || ''}">
                    </div>
                </div>
                ${buildInlineServicesSection(room.num)}
                <div style="display:flex;gap:10px;margin-top:16px;">
                    <button class="btn-confirm" id="saveTDM" style="flex:1;padding:13px;"><i class="fas fa-save"></i> ${t('btn_save_changes')}</button>
                    <button id="releaseTDM" style="padding:13px 16px;background:#c0392b;color:white;border:none;border-radius:12px;cursor:pointer;font-weight:bold;font-size:14px;" title="${t('btn_release_room')}"><i class="fas fa-sign-out-alt"></i></button>
                </div>
            </div>
        </div>`);

        document.getElementById('closeTDM').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };
        document.getElementById('tdmCheckInBtn').onclick = () => {
            openHestiaCalendar({ initialValue: document.getElementById('tdmCheckIn').value, onSelect: (iso) => { document.getElementById('tdmCheckIn').value=iso; document.getElementById('tdmCheckInDisplay').textContent=formatDateRO(iso); } });
        };
        document.getElementById('tdmCheckOutBtn').onclick = () => {
            const ci = document.getElementById('tdmCheckIn').value;
            openHestiaCalendar({ initialValue: document.getElementById('tdmCheckOut').value, minDate: ci||undefined, highlightDate: ci||undefined, onSelect: (iso) => { document.getElementById('tdmCheckOut').value=iso; document.getElementById('tdmCheckOutDisplay').textContent=formatDateRO(iso); } });
        };
        document.getElementById('saveTDM').onclick = () => {
            const newGuest=document.getElementById('tdmGuest').value.trim();
            const newCI=document.getElementById('tdmCheckIn').value;
            const newCO=document.getElementById('tdmCheckOut').value;
            if(!newGuest||!newCI||!newCO){alert(t('fill_all_fields'));return;}
            if (res.id === 'legacy') { rooms[idx].guest=newGuest; rooms[idx].checkIn=newCI; rooms[idx].checkOut=newCO; }
            else {
                const ri = (rooms[idx].reservations||[]).findIndex(r=>r.id===res.id);
                if(ri>=0){ rooms[idx].reservations[ri].guest=newGuest; rooms[idx].reservations[ri].checkIn=newCI; rooms[idx].reservations[ri].checkOut=newCO; }
            }
            updateStorage(); modal.remove(); renderTimeline();
        };
        document.getElementById('releaseTDM').onclick = () => {
            if(confirm(`${t('confirm_release')} ${room.num}?`)) {
                if(res.id==='legacy') { rooms[idx].guest="-"; rooms[idx].status="Disponibil"; rooms[idx].checkIn=null; rooms[idx].checkOut=null; rooms[idx].services=[]; }
                else { rooms[idx].reservations=(rooms[idx].reservations||[]).filter(r=>r.id!==res.id); }
                roomServices=roomServices.filter(rs=>rs.roomNum!==room.num);
                updateStorage(); modal.remove(); renderTimeline();
            }
        };
        bindInlineServicesSection(room.num, modal);
    }

    // ── Inline Services Section Builder ──────────────────────
    function buildInlineServicesSection(roomNum) {
        if (!customServices.length) {
            return `<div style="background:#f9f9f9;border-radius:10px;padding:14px;margin-top:16px;border:1px dashed #ddd;font-size:13px;color:#aaa;text-align:center;">
                <i class="fas fa-concierge-bell" style="font-size:20px;display:block;margin-bottom:6px;"></i>
                Niciun serviciu în catalog. Adăugați din Setări → Catalog Servicii.
            </div>`;
        }

        const assignedForRoom = roomServices.filter(rs => rs.roomNum === roomNum);

        let html = `<div style="border-top:2px solid #eee;margin-top:16px;padding-top:16px;">
            <div style="font-size:13px;font-weight:bold;color:var(--hestia-brown);margin-bottom:10px;"><i class="fas fa-concierge-bell"></i> Servicii atribuite camerei</div>
            <div id="inlineSvcList_${roomNum}" style="display:flex;flex-direction:column;gap:8px;">`;

        customServices.forEach(svc => {
            const assigned     = assignedForRoom.find(rs => rs.serviceName === svc.name);
            const isChecked    = !!assigned;
            const assignedTime = assigned ? assigned.time : '';
            const assignedDate = assigned ? (assigned.date||'') : '';
            const conflict     = isChecked && hasConflict(roomNum, svc.name, assignedTime, assignedDate);
            const effPrice     = assigned && assigned.customPrice !== undefined ? assigned.customPrice : svc.price;
            const effMode      = assigned && assigned.customPricingMode ? assigned.customPricingMode : svc.pricingMode;
            const effNote      = assigned ? (assigned.customNote||'') : '';
            const col          = getServiceColor(svc.name);
            const bc           = conflict ? '#c0392b' : (isChecked ? col.bg : '#e0e0e0');
            const bg           = conflict ? 'rgba(192,57,43,0.04)' : (isChecked ? col.light : '#fafafa');

            html += `<div style="border:2px solid ${bc};border-radius:10px;background:${bg};overflow:hidden;">
                <div style="display:flex;align-items:center;gap:10px;padding:9px 12px;flex-wrap:wrap;">
                    <input type="checkbox" class="inline-svc-check" data-roomnum="${roomNum}" data-svcname="${svc.name}" ${isChecked?'checked':''}
                        style="width:16px;height:16px;cursor:pointer;accent-color:${col.bg};flex-shrink:0;">
                    <div style="flex:1;min-width:110px;">
                        <span style="font-weight:bold;color:${col.bg};font-size:14px;">${svc.name}</span>
                        <small style="color:#888;display:block;">${effPrice} RON / ${getPricingLabel(effMode)}</small>
                    </div>
                    ${isChecked ? `<input type="time" class="inline-svc-time" data-roomnum="${roomNum}" data-svcname="${svc.name}" value="${assignedTime}"
                        style="border:2px solid ${conflict?'#c0392b':col.bg};border-radius:6px;padding:3px 7px;font-size:13px;width:100px;">
                    <button class="inline-svc-edit-btn" data-roomnum="${roomNum}" data-svcname="${svc.name}"
                        style="background:${col.bg};color:white;border:none;border-radius:7px;padding:5px 10px;cursor:pointer;font-size:12px;white-space:nowrap;">
                        <i class="fas fa-sliders-h"></i> Modifică
                    </button>` : ''}
                    ${conflict ? `<span style="color:#c0392b;font-size:11px;font-weight:bold;"><i class="fas fa-exclamation-triangle"></i> Conflict</span>` : ''}
                </div>
                ${isChecked && effNote ? `<div style="padding:4px 12px 8px;font-size:11px;color:#888;border-top:1px solid ${bc}20;"><i class="fas fa-sticky-note"></i> ${effNote}</div>` : ''}
            </div>`;
        });

        html += `</div></div>`;
        return html;
    }

    function bindInlineServicesSection(roomNum, modal) {
        modal.querySelectorAll('.inline-svc-check').forEach(check => {
            check.onchange = function() {
                const rn = this.getAttribute('data-roomnum');
                const sn = this.getAttribute('data-svcname');
                if (this.checked) {
                    if (!roomServices.find(rs => rs.roomNum===rn && rs.serviceName===sn)) {
                        const room = rooms.find(r => r.num===rn);
                        roomServices.push({roomNum:rn, serviceName:sn, time:'', date:'', guestName:room?room.guest:''});
                    }
                } else {
                    roomServices = roomServices.filter(rs => !(rs.roomNum===rn && rs.serviceName===sn));
                }
                updateStorage();
                const container = modal.querySelector(`#inlineSvcList_${rn}`);
                if (container) {
                    const parent = container.parentElement;
                    parent.outerHTML = buildInlineServicesSection(rn);
                    bindInlineServicesSection(rn, modal);
                }
            };
        });

        modal.querySelectorAll('.inline-svc-time').forEach(input => {
            input.onchange = function() {
                const entry = roomServices.find(rs => rs.roomNum===this.getAttribute('data-roomnum') && rs.serviceName===this.getAttribute('data-svcname'));
                if (entry) { entry.time = this.value; updateStorage(); }
            };
        });

        modal.querySelectorAll('.inline-svc-edit-btn').forEach(btn => {
            btn.onclick = () => openInlineServiceEditModal(btn.getAttribute('data-roomnum'), btn.getAttribute('data-svcname'), modal);
        });
    }

    function openInlineServiceEditModal(roomNum, svcName, parentModal) {
        const svc   = customServices.find(s => s.name===svcName);
        const entry = roomServices.find(rs => rs.roomNum===roomNum && rs.serviceName===svcName);
        if (!svc || !entry) return;
        const effPrice = entry.customPrice !== undefined ? entry.customPrice : svc.price;
        const effMode  = entry.customPricingMode || svc.pricingMode;
        const effNote  = entry.customNote || '';
        const col = getServiceColor(svc.name);
        const modal = createModal(`<div class="modal-content" style="width:500px;z-index:5000;">
            <div class="modal-header" style="background:${col.bg};">
                <h2><i class="fas fa-sliders-h"></i> ${t('modal_modify_service')}</h2>
                <span class="close-btn" id="closeISM">&times;</span>
            </div>
            <div class="modal-body" style="padding:22px 26px;">
                <div style="background:#fff8f0;border:1px solid #e0c090;border-radius:8px;padding:10px;margin-bottom:16px;font-size:13px;color:#888;">
                    <strong style="color:${col.bg};">${svcName}</strong> — Camera <strong>${roomNum}</strong><br>
                    Implicit: ${svc.price} RON / ${getPricingLabel(svc.pricingMode)} &middot; ${svc.availStart}–${svc.availEnd}
                </div>
                <div class="form-group">
                    <label>${t('custom_price')} <small style="color:#aaa;font-weight:normal;">${t('custom_price_hint')}</small></label>
                    <input type="number" id="ismCP" value="${effPrice}" placeholder="${svc.price}">
                </div>
                <div class="form-group">
                    <label>${t('custom_pricing_mode')}:</label>
                    <select id="ismCM" class="hestia-input">
                        ${[['per_service',t('pricing_per_service')],['per_person',t('pricing_per_person')],['per_hour',t('pricing_per_hour')],['per_night',t('pricing_per_night')],['custom',t('pricing_custom')]].map(([v,l])=>`<option value="${v}" ${effMode===v?'selected':''}>${l}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>${t('custom_note')} <small style="color:#aaa;font-weight:normal;">${t('custom_note_hint')}</small></label>
                    <input type="text" id="ismCN" value="${effNote}" placeholder="${t('custom_note_ph')}">
                </div>
                <div style="display:flex;gap:10px;margin-top:8px;">
                    <button class="btn-confirm" id="saveISM" style="flex:1;padding:13px;">${t('btn_save_changes')}</button>
                    <button id="resetISM" style="padding:13px 16px;background:#aaa;color:white;border:none;border-radius:12px;cursor:pointer;font-size:15px;font-weight:bold;">
                        <i class="fas fa-undo"></i>
                    </button>
                </div>
            </div>
        </div>`);
        modal.style.zIndex = '5000';
        document.getElementById('closeISM').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };
        document.getElementById('saveISM').onclick = () => {
            const pv = document.getElementById('ismCP').value;
            entry.customPrice = pv !== '' ? parseFloat(pv) : undefined;
            entry.customPricingMode = document.getElementById('ismCM').value;
            entry.customNote = document.getElementById('ismCN').value.trim();
            updateStorage(); modal.remove();
            if (parentModal) {
                const container = parentModal.querySelector(`#inlineSvcList_${roomNum}`);
                if (container) {
                    const parent = container.parentElement;
                    parent.outerHTML = buildInlineServicesSection(roomNum);
                    bindInlineServicesSection(roomNum, parentModal);
                }
            }
        };
        document.getElementById('resetISM').onclick = () => {
            delete entry.customPrice; delete entry.customPricingMode; delete entry.customNote;
            updateStorage(); modal.remove();
        };
    }

    // ══════════════════════════════════════════════════════════
    // COMUNICARE DEPARTAMENTE — Chat stil mesagerie + Task-uri
    // ══════════════════════════════════════════════════════════
    let commTab = 'chat';
    let chatDept = 'receptie';      // departamentul canal activ (cine primește)
    let myFromDept = 'receptie';    // departamentul care trimite
    let myToDept   = 'receptie';    // departamentul canal (destinatar)
    let commUnsubscribe = null;

    renderCommunication = function() {
        dynamicContent.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:12px;">
            <h3 style="margin:0;color:var(--hestia-green);">Comunicare Departamente</h3>
            <div style="display:flex;gap:8px;">
                <button id="commTabChat" style="padding:9px 20px;border:none;border-radius:8px;cursor:pointer;font-size:14px;font-weight:bold;
                    background:${commTab==='chat'?'var(--hestia-green)':'#f0f0f0'};color:${commTab==='chat'?'white':'#555'};">
                    <i class="fas fa-comments"></i> Chat
                </button>
                <button id="commTabTasks" style="padding:9px 20px;border:none;border-radius:8px;cursor:pointer;font-size:14px;font-weight:bold;
                    background:${commTab==='tasks'?'var(--hestia-green)':'#f0f0f0'};color:${commTab==='tasks'?'white':'#555'};">
                    <i class="fas fa-tasks"></i> Task-uri
                </button>
            </div>
        </div>
        <div id="commContent"></div>`;

        document.getElementById('commTabChat').onclick  = () => { commTab='chat';  renderCommunication(); };
        document.getElementById('commTabTasks').onclick = () => { commTab='tasks'; renderCommunication(); };

        if (commTab === 'chat') renderChat();
        else renderTasks();
    };

    function renderChat() {
        const depts = getDepartments();
        const commContent = document.getElementById('commContent');
        const activeDept = depts.find(d => d.id === chatDept) || depts[0];
        const deptColor = activeDept ? activeDept.color : '#2d6a6a';

        commContent.innerHTML = `
        <div style="display:grid;grid-template-columns:240px 1fr;gap:16px;height:640px;">

            <!-- Panou stânga: canale + identitate -->
            <div style="background:white;border-radius:14px;border:2px solid #e0e0e0;overflow:hidden;display:flex;flex-direction:column;">
                <div style="background:var(--hestia-green);padding:12px 16px;color:white;font-weight:bold;font-size:13px;letter-spacing:0.3px;">
                    <i class="fas fa-sitemap"></i> Canale departamente
                </div>

                <!-- Lista canale -->
                <div id="deptList" style="flex:1;overflow-y:auto;padding:8px;">
                    ${depts.map(dept => `
                    <button class="dept-btn" data-dept="${dept.id}"
                        style="width:100%;text-align:left;padding:10px 12px;border:none;border-radius:10px;cursor:pointer;margin-bottom:4px;
                        display:flex;align-items:center;gap:10px;
                        background:${chatDept===dept.id?dept.color:'transparent'};
                        color:${chatDept===dept.id?'white':'#333'};
                        font-size:13px;font-weight:${chatDept===dept.id?'bold':'normal'};
                        transition:all 0.15s;">
                        <i class="fas ${dept.icon||'fa-circle'}" style="width:16px;text-align:center;font-size:13px;"></i>
                        <span style="flex:1;">${dept.label}</span>
                    </button>`).join('')}
                </div>

                <!-- Identitate trimitere: Scrie ca / Scrie pentru -->
                <div style="padding:12px;border-top:2px solid #eee;background:#fafafa;">
                    <div style="margin-bottom:10px;">
                        <div style="font-size:11px;font-weight:bold;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;">
                            <i class="fas fa-user-circle"></i> Departamentul care comunică
                        </div>
                        <select id="myFromDeptSelect" class="hestia-input" style="width:100%;font-size:13px;padding:7px 10px;border-radius:8px;border:2px solid #ddd;">
                            ${depts.map(d=>`<option value="${d.id}" ${myFromDept===d.id?'selected':''}>${d.label}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <div style="font-size:11px;font-weight:bold;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;">
                            <i class="fas fa-inbox"></i> Departamentul care primește
                        </div>
                        <select id="myToDeptSelect" class="hestia-input" style="width:100%;font-size:13px;padding:7px 10px;border-radius:8px;border:2px solid #ddd;">
                            ${depts.map(d=>`<option value="${d.id}" ${chatDept===d.id?'selected':''}>${d.label}</option>`).join('')}
                        </select>
                    </div>
                </div>
            </div>

            <!-- Chat principal -->
            <div style="background:white;border-radius:14px;border:2px solid #e0e0e0;overflow:hidden;display:flex;flex-direction:column;">
                <!-- Header canal -->
                <div id="chatHeader" style="background:${deptColor};padding:14px 20px;color:white;font-weight:bold;font-size:15px;display:flex;align-items:center;gap:10px;">
                    <i class="fas ${activeDept.icon||'fa-comments'}"></i>
                    <span>${activeDept.label}</span>
                    <span style="font-size:12px;font-weight:normal;opacity:0.8;margin-left:auto;">Canal departament</span>
                </div>

                <!-- Mesaje stil chat mobil -->
                <div id="chatMessages" style="flex:1;overflow-y:auto;padding:16px 20px;display:flex;flex-direction:column;gap:6px;background:#f0f4f4;">
                    <div style="text-align:center;color:#ccc;font-size:13px;padding:20px;">Se încarcă mesajele...</div>
                </div>

                <!-- Input trimitere -->
                <div style="padding:12px 16px;border-top:2px solid #eee;display:flex;gap:10px;align-items:flex-end;background:white;">
                    <textarea id="chatInput" placeholder="Scrie un mesaj..." rows="2"
                        style="flex:1;resize:none;border:2px solid #ddd;border-radius:20px;padding:10px 16px;font-size:14px;font-family:inherit;outline:none;transition:border 0.2s;line-height:1.4;"
                        onfocus="this.style.borderColor='var(--hestia-green)'" onblur="this.style.borderColor='#ddd'"></textarea>
                    <button id="sendChatBtn"
                        style="background:var(--hestia-green);color:white;border:none;border-radius:50%;padding:0;cursor:pointer;font-size:16px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:background 0.2s;">
                        <i class="fas fa-paper-plane"></i>
                    </button>
                </div>
            </div>
        </div>`;

        // Dept switching (canale)
        document.querySelectorAll('.dept-btn').forEach(btn => {
            btn.onclick = () => {
                chatDept = btn.getAttribute('data-dept');
                // Sincronizăm și selectorul "Scrie pentru"
                const toSel = document.getElementById('myToDeptSelect');
                if (toSel) toSel.value = chatDept;
                myToDept = chatDept;
                renderChat();
            };
        });

        // Schimbare "Scrie ca"
        document.getElementById('myFromDeptSelect').onchange = function() {
            myFromDept = this.value;
        };

        // Schimbare "Scrie pentru" → schimbă canalul activ
        document.getElementById('myToDeptSelect').onchange = function() {
            chatDept = this.value;
            myToDept = this.value;
            renderChat();
        };

        // Send message
        const sendBtn   = document.getElementById('sendChatBtn');
        const chatInput = document.getElementById('chatInput');
        const depts2 = getDepartments();

        const sendMessage = async () => {
            const text = chatInput.value.trim();
            if (!text) return;
            const fromDeptData = depts2.find(d => d.id === myFromDept);
            const toDeptData   = depts2.find(d => d.id === chatDept);
            const msgData = {
                text,
                fromDept:  myFromDept,
                fromLabel: fromDeptData ? fromDeptData.label : myFromDept,
                fromColor: fromDeptData ? fromDeptData.color : '#2d6a6a',
                toDept:    chatDept,
                toLabel:   toDeptData ? toDeptData.label : chatDept,
                timestamp: serverTimestamp(),
                userId:    currentUser ? currentUser.uid : 'anonymous'
            };
            chatInput.value = '';
            try {
                await addDoc(collection(db, `hestia_chat_${chatDept}`), msgData);
            } catch(e) {
                console.warn('Chat send failed:', e);
                // Fallback local
                appendLocalChatMessage({ ...msgData, timestamp: new Date() });
            }
        };

        sendBtn.onclick = sendMessage;
        chatInput.addEventListener('keydown', e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
        });

        // Subscribe Firestore
        if (commUnsubscribe) { commUnsubscribe(); commUnsubscribe = null; }
        try {
            const q = query(collection(db, `hestia_chat_${chatDept}`), orderBy('timestamp', 'asc'));
            commUnsubscribe = onSnapshot(q, (snap) => {
                const msgs = [];
                snap.forEach(doc => msgs.push({ id: doc.id, ...doc.data() }));
                renderChatMessages(msgs);
            }, (err) => {
                console.warn('Chat snapshot error:', err);
                document.getElementById('chatMessages').innerHTML = `<div style="text-align:center;color:#aaa;font-size:13px;padding:20px;">Mesajele se vor afișa când conexiunea este disponibilă.</div>`;
            });
        } catch(e) {
            console.warn('Chat subscribe failed:', e);
        }
    }

    // Randare mesaje stil chat (iMessage/WhatsApp)
    function renderChatMessages(msgs) {
        const container = document.getElementById('chatMessages');
        if (!container) return;
        if (!msgs.length) {
            container.innerHTML = `<div style="text-align:center;color:#bbb;font-size:13px;padding:30px 20px;">
                <i class="fas fa-comment-slash" style="font-size:28px;display:block;margin-bottom:10px;opacity:0.4;"></i>
                Niciun mesaj încă. Fiți primul!
            </div>`;
            return;
        }

        let html = '';
        let lastDate = '';

        msgs.forEach((msg, i) => {
            const ts = msg.timestamp ? (msg.timestamp.toDate ? msg.timestamp.toDate() : new Date(msg.timestamp)) : new Date();
            const timeStr = ts.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
            const dateStr = ts.toLocaleDateString('ro-RO', {day:'numeric', month:'long', year:'numeric'});

            // Separator dată
            if (dateStr !== lastDate) {
                html += `<div style="text-align:center;margin:10px 0 6px;">
                    <span style="background:#d0d0d0;color:#555;font-size:11px;padding:3px 12px;border-radius:10px;font-weight:500;">${dateStr}</span>
                </div>`;
                lastDate = dateStr;
            }

            // Verificăm dacă mesajul este "al nostru" (de la departamentul selectat ca "Scrie ca")
            const isMine = msg.fromDept === myFromDept;
            const bubbleColor = msg.fromColor || '#2d6a6a';

            if (isMine) {
                // Bula dreapta (mesajul meu)
                html += `<div style="display:flex;justify-content:flex-end;margin-bottom:4px;">
                    <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
                        <div style="font-size:10px;color:#aaa;margin-bottom:1px;">${msg.fromLabel||''}</div>
                        <div style="background:${bubbleColor};color:white;border-radius:18px;border-bottom-right-radius:4px;padding:10px 14px;font-size:14px;line-height:1.45;word-break:break-word;box-shadow:0 1px 3px rgba(0,0,0,0.15);">
                            ${escapeHtml(msg.text)}
                        </div>
                        <div style="font-size:10px;color:#bbb;">${timeStr}</div>
                    </div>
                </div>`;
            } else {
                // Bula stânga (alt departament)
                html += `<div style="display:flex;justify-content:flex-start;margin-bottom:4px;gap:8px;">
                    <div style="width:32px;height:32px;border-radius:50%;background:${bubbleColor};display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:16px;">
                        <i class="fas fa-building" style="color:white;font-size:11px;"></i>
                    </div>
                    <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
                        <div style="font-size:10px;color:${bubbleColor};font-weight:bold;margin-bottom:1px;">${msg.fromLabel||''}</div>
                        <div style="background:white;color:#222;border-radius:18px;border-bottom-left-radius:4px;padding:10px 14px;font-size:14px;line-height:1.45;word-break:break-word;box-shadow:0 1px 3px rgba(0,0,0,0.12);border:1.5px solid ${bubbleColor}22;">
                            ${escapeHtml(msg.text)}
                        </div>
                        <div style="font-size:10px;color:#bbb;">${timeStr}</div>
                    </div>
                </div>`;
            }
        });

        container.innerHTML = html;
        container.scrollTop = container.scrollHeight;
    }

    function appendLocalChatMessage(msg) {
        const container = document.getElementById('chatMessages');
        if (!container) return;
        const isMine = msg.fromDept === myFromDept;
        const bubbleColor = msg.fromColor || '#2d6a6a';
        const timeStr = new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
        const el = document.createElement('div');
        el.style.cssText = `display:flex;justify-content:${isMine?'flex-end':'flex-start'};margin-bottom:4px;${!isMine?'gap:8px;':''}`;
        if (isMine) {
            el.innerHTML = `<div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
                <div style="font-size:10px;color:#aaa;margin-bottom:1px;">${msg.fromLabel||''}</div>
                <div style="background:${bubbleColor};color:white;border-radius:18px;border-bottom-right-radius:4px;padding:10px 14px;font-size:14px;line-height:1.45;word-break:break-word;box-shadow:0 1px 3px rgba(0,0,0,0.15);">
                    ${escapeHtml(msg.text)}
                </div>
                <div style="font-size:10px;color:#bbb;">${timeStr}</div>
            </div>`;
        } else {
            el.innerHTML = `<div style="width:32px;height:32px;border-radius:50%;background:${bubbleColor};display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:16px;">
                <i class="fas fa-building" style="color:white;font-size:11px;"></i>
            </div>
            <div style="max-width:72%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;">
                <div style="font-size:10px;color:${bubbleColor};font-weight:bold;margin-bottom:1px;">${msg.fromLabel||''}</div>
                <div style="background:white;color:#222;border-radius:18px;border-bottom-left-radius:4px;padding:10px 14px;font-size:14px;line-height:1.45;word-break:break-word;box-shadow:0 1px 3px rgba(0,0,0,0.12);border:1.5px solid ${bubbleColor}22;">
                    ${escapeHtml(msg.text)}
                </div>
                <div style="font-size:10px;color:#bbb;">${timeStr}</div>
            </div>`;
        }
        container.appendChild(el);
        container.scrollTop = container.scrollHeight;
    }

    function escapeHtml(text) {
        return String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ── TASKS ─────────────────────────────────────────────────
    let tasks = safeGet('hestia_tasks', []);
    let nextTaskId = tasks.length ? Math.max(...tasks.map(t=>t.id||0)) + 1 : 1;

    function renderTasks() {
        const commContent = document.getElementById('commContent');
        const depts = getDepartments();

        const statuses = [
            { id: 'nou',        label: 'Nou',          color: '#e67e22', icon: 'fa-plus-circle' },
            { id: 'in_lucru',   label: 'În lucru',     color: '#2980b9', icon: 'fa-spinner' },
            { id: 'finalizat',  label: 'Finalizat',    color: '#27ae60', icon: 'fa-check-circle' },
        ];

        commContent.innerHTML = `
        <div style="display:flex;justify-content:flex-end;margin-bottom:16px;">
            <button id="addTaskBtn" class="btn-primary" style="padding:10px 20px;">
                <i class="fas fa-plus"></i> Task nou
            </button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;">
            ${statuses.map(st => `
            <div style="background:white;border-radius:14px;border:2px solid ${st.color}33;overflow:hidden;">
                <div style="background:${st.color};padding:12px 16px;color:white;font-weight:bold;font-size:14px;display:flex;align-items:center;gap:8px;">
                    <i class="fas ${st.icon}"></i> ${st.label}
                    <span style="margin-left:auto;background:rgba(255,255,255,0.25);border-radius:10px;padding:1px 8px;font-size:12px;">
                        ${tasks.filter(t=>t.status===st.id).length}
                    </span>
                </div>
                <div style="padding:12px;display:flex;flex-direction:column;gap:8px;min-height:200px;" id="taskCol_${st.id}">
                    ${tasks.filter(t=>t.status===st.id).map(task => buildTaskCard(task, st.color, depts)).join('') || `<div style="text-align:center;padding:30px 10px;color:#ccc;font-size:13px;"><i class="fas fa-inbox" style="font-size:24px;display:block;margin-bottom:8px;"></i>Nicio sarcină</div>`}
                </div>
            </div>`).join('')}
        </div>`;

        document.getElementById('addTaskBtn').onclick = () => openTaskModal(null);

        commContent.querySelectorAll('.task-status-btn').forEach(btn => {
            btn.onclick = () => {
                const id = parseInt(btn.getAttribute('data-id'));
                const newStatus = btn.getAttribute('data-status');
                const task = tasks.find(t => t.id === id);
                if (task) { task.status = newStatus; safeSet('hestia_tasks', tasks); renderTasks(); }
            };
        });

        commContent.querySelectorAll('.task-edit-btn').forEach(btn => {
            btn.onclick = () => openTaskModal(parseInt(btn.getAttribute('data-id')));
        });

        commContent.querySelectorAll('.task-delete-btn').forEach(btn => {
            btn.onclick = () => {
                const id = parseInt(btn.getAttribute('data-id'));
                if (confirm('Ștergeți acest task?')) {
                    tasks = tasks.filter(t => t.id !== id);
                    safeSet('hestia_tasks', tasks);
                    renderTasks();
                }
            };
        });
    }

    function buildTaskCard(task, colColor, depts) {
        const fromDept = depts.find(d => d.id === task.fromDept);
        const toDept   = depts.find(d => d.id === task.toDept);
        const priorityColors = { urgent: '#c0392b', normal: '#e67e22', scazuta: '#27ae60' };
        const priorityLabels = { urgent: 'Urgent', normal: 'Normal', scazuta: 'Scăzut' };
        const pc = priorityColors[task.priority] || '#888';
        const pl = priorityLabels[task.priority] || 'Normal';

        const statusActions = [
            { id: 'nou',       label: 'Nou' },
            { id: 'in_lucru',  label: 'În lucru' },
            { id: 'finalizat', label: 'Finalizat' },
        ].filter(s => s.id !== task.status);

        return `<div style="background:#fafafa;border-radius:10px;border:1.5px solid ${colColor}33;padding:12px;font-size:13px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">
                <span style="font-weight:bold;color:#333;font-size:14px;flex:1;">${escapeHtml(task.title)}</span>
                <span style="background:${pc};color:white;border-radius:8px;padding:2px 8px;font-size:11px;margin-left:8px;white-space:nowrap;">${pl}</span>
            </div>
            ${task.desc ? `<div style="color:#666;margin-bottom:8px;font-size:12px;line-height:1.4;">${escapeHtml(task.desc)}</div>` : ''}
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                ${fromDept ? `<span style="background:${fromDept.color}22;color:${fromDept.color};border-radius:6px;padding:2px 8px;font-size:11px;">
                    <i class="fas ${fromDept.icon||'fa-circle'}"></i> ${fromDept.label}
                </span>` : ''}
                <i class="fas fa-arrow-right" style="color:#aaa;font-size:10px;"></i>
                ${toDept ? `<span style="background:${toDept.color}22;color:${toDept.color};border-radius:6px;padding:2px 8px;font-size:11px;">
                    <i class="fas ${toDept.icon||'fa-circle'}"></i> ${toDept.label}
                </span>` : ''}
                ${task.roomNum ? `<span style="background:#eee;color:#666;border-radius:6px;padding:2px 8px;font-size:11px;">Camera ${task.roomNum}</span>` : ''}
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                ${statusActions.map(s => `<button class="task-status-btn" data-id="${task.id}" data-status="${s.id}"
                    style="flex:1;background:white;border:1.5px solid #ddd;border-radius:6px;padding:4px 6px;cursor:pointer;font-size:11px;color:#555;white-space:nowrap;">
                    → ${s.label}
                </button>`).join('')}
                <button class="task-edit-btn" data-id="${task.id}" style="background:var(--hestia-green);color:white;border:none;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:11px;">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="task-delete-btn" data-id="${task.id}" style="background:#e0e0e0;color:#888;border:none;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:11px;">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>`;
    }

    function openTaskModal(id) {
        const isEdit = id !== null;
        const task   = isEdit ? tasks.find(t => t.id === id) : null;
        const depts  = getDepartments();

        const modal = createModal(`<div class="modal-content" style="width:520px;">
            <div class="modal-header" style="background:var(--hestia-green);">
                <h2><i class="fas fa-tasks"></i> ${isEdit ? 'Editează task' : 'Task nou'}</h2>
                <span class="close-btn" id="closeTM">&times;</span>
            </div>
            <div class="modal-body" style="padding:24px 28px;">
                <div class="form-group">
                    <label>Titlu task *</label>
                    <input type="text" id="taskTitle" value="${isEdit?escapeHtml(task.title||''):''}" placeholder="ex: Curățenie camera 302">
                </div>
                <div class="form-group">
                    <label>Descriere</label>
                    <textarea id="taskDesc" rows="3" style="width:100%;border:2px solid #ddd;border-radius:10px;padding:10px;font-size:14px;font-family:inherit;resize:vertical;box-sizing:border-box;"
                        placeholder="Detalii suplimentare...">${isEdit?escapeHtml(task.desc||''):''}</textarea>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                    <div class="form-group">
                        <label>De la departament</label>
                        <select id="taskFrom" class="hestia-input">
                            ${depts.map(d=>`<option value="${d.id}" ${isEdit&&task.fromDept===d.id?'selected':''}>${d.label}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Către departament</label>
                        <select id="taskTo" class="hestia-input">
                            ${depts.map(d=>`<option value="${d.id}" ${isEdit&&task.toDept===d.id?'selected':''}>${d.label}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                    <div class="form-group">
                        <label>Prioritate</label>
                        <select id="taskPriority" class="hestia-input">
                            <option value="urgent" ${isEdit&&task.priority==='urgent'?'selected':''}>🔴 Urgent</option>
                            <option value="normal" ${isEdit&&task.priority==='normal'?'selected':''} ${!isEdit?'selected':''}>🟡 Normal</option>
                            <option value="scazuta" ${isEdit&&task.priority==='scazuta'?'selected':''}>🟢 Scăzut</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Camera (opțional)</label>
                        <select id="taskRoom" class="hestia-input">
                            <option value="">— Nicio cameră —</option>
                            ${sortedRooms().map(r=>`<option value="${r.num}" ${isEdit&&task.roomNum===r.num?'selected':''}>${t('room_detail_title')} ${r.num}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="taskStatus" class="hestia-input">
                        <option value="nou" ${isEdit&&task.status==='nou'?'selected':''} ${!isEdit?'selected':''}>Nou</option>
                        <option value="in_lucru" ${isEdit&&task.status==='in_lucru'?'selected':''}>În lucru</option>
                        <option value="finalizat" ${isEdit&&task.status==='finalizat'?'selected':''}>Finalizat</option>
                    </select>
                </div>
                <button class="btn-confirm" id="saveTaskBtn" style="width:100%;padding:14px;margin-top:8px;">
                    ${isEdit?'<i class="fas fa-save"></i> Salvează modificările':'<i class="fas fa-plus"></i> Adaugă task'}
                </button>
            </div>
        </div>`);

        document.getElementById('closeTM').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };

        document.getElementById('saveTaskBtn').onclick = () => {
            const title = document.getElementById('taskTitle').value.trim();
            if (!title) { alert('Titlul este obligatoriu.'); return; }
            const taskData = {
                title,
                desc:      document.getElementById('taskDesc').value.trim(),
                fromDept:  document.getElementById('taskFrom').value,
                toDept:    document.getElementById('taskTo').value,
                priority:  document.getElementById('taskPriority').value,
                roomNum:   document.getElementById('taskRoom').value,
                status:    document.getElementById('taskStatus').value,
                updatedAt: new Date().toISOString()
            };

            if (isEdit) {
                const idx = tasks.findIndex(t => t.id === id);
                if (idx >= 0) tasks[idx] = { ...tasks[idx], ...taskData };
            } else {
                tasks.push({ id: nextTaskId++, createdAt: new Date().toISOString(), ...taskData });
            }
            safeSet('hestia_tasks', tasks);
            modal.remove();
            renderTasks();
        };
    }

    // ══════════════════════════════════════════════════════════
    // SETĂRI — tab-uri: Catalog Servicii | Departamente | Ore Lucru
    // (Orar Servicii eliminat — gestionabil din Dashboard)
    // ══════════════════════════════════════════════════════════
    let _settingsTab = 'catalog';

    renderSettings = function(tab) {
        if (tab) _settingsTab = tab;

        const tabs = [
            { id: 'catalog',     label: `<i class="fas fa-concierge-bell"></i> Catalog Servicii` },
            { id: 'departments', label: `<i class="fas fa-sitemap"></i> Departamente` },
            { id: 'hours',       label: `<i class="fas fa-clock"></i> Ore Lucru` },
        ];

        const tabBtns = tabs.map(tab => `
            <button class="settings-tab-btn" data-tab="${tab.id}"
                style="padding:10px 20px;border:none;border-bottom:3px solid ${_settingsTab===tab.id?'var(--hestia-green)':'transparent'};
                background:transparent;font-size:14px;font-weight:bold;
                color:${_settingsTab===tab.id?'var(--hestia-green)':'#888'};cursor:pointer;margin-bottom:-2px;white-space:nowrap;">
                ${tab.label}
            </button>`).join('');

        let contentHtml = '';
        if (_settingsTab === 'catalog')      contentHtml = buildSettingsCatalog();
        else if (_settingsTab === 'departments') contentHtml = buildSettingsDepartments();
        else if (_settingsTab === 'hours')    contentHtml = buildSettingsHours();

        dynamicContent.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                <h3 style="margin:0;">Setări</h3>
            </div>
            <div style="display:flex;border-bottom:2px solid #e0e0e0;margin-bottom:22px;gap:0;overflow-x:auto;">
                ${tabBtns}
            </div>
            <div id="settingsContent">${contentHtml}</div>`;

        dynamicContent.querySelectorAll('.settings-tab-btn').forEach(btn => {
            btn.onclick = () => { _settingsTab = btn.getAttribute('data-tab'); renderSettings(); };
        });

        if (_settingsTab === 'catalog')          bindSettingsCatalog();
        else if (_settingsTab === 'departments') bindSettingsDepartments();
        else if (_settingsTab === 'hours')       bindSettingsHours();
    };

    // ── TAB: CATALOG SERVICII ─────────────────────────────────
    function buildSettingsCatalog() {
        let html = `<div style="display:flex;justify-content:flex-end;margin-bottom:16px;">
            <button id="addServiceBtnSettings" class="btn-primary" style="padding:10px 18px;font-size:15px;">
                <i class="fas fa-plus"></i> ${t('btn_add_service')}
            </button>
        </div>`;

        if (!customServices.length) {
            return html + `<div style="text-align:center;padding:40px;color:#bbb;background:#f9f9f9;border-radius:12px;border:2px dashed #ddd;">
                <i class="fas fa-concierge-bell" style="font-size:40px;display:block;margin-bottom:10px;"></i>
                <p>Niciun serviciu în catalog.</p>
                <p style="font-size:13px;margin-top:6px;">Adăugați servicii (ex: Room Service, Masaj, Mic dejun) pentru a le putea atribui camerelor.</p>
            </div>`;
        }

        html += '<div style="display:flex;flex-direction:column;gap:8px;">';
        customServices.forEach(svc => {
            const col = getServiceColor(svc.name);
            html += `<div style="background:white;border:2px solid ${col.bg}33;border-left:5px solid ${col.bg};border-radius:12px;padding:14px 18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
                <span style="width:14px;height:14px;border-radius:50%;background:${col.bg};flex-shrink:0;display:inline-block;"></span>
                <div style="flex:1;min-width:130px;">
                    <span style="font-weight:bold;font-size:15px;color:${col.bg};">${svc.name}</span>
                    <small style="display:block;color:#888;">${svc.price} RON / ${getPricingLabel(svc.pricingMode)} &middot; <i class="fas fa-clock"></i> ${svc.availStart}–${svc.availEnd}</small>
                </div>
                <div style="display:flex;gap:8px;">
                    <button class="edit-svc-btn" data-id="${svc.id}" style="background:var(--hestia-green);color:white;border:none;border-radius:8px;padding:7px 14px;cursor:pointer;">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="delete-svc-btn" data-id="${svc.id}" style="background:#c0392b;color:white;border:none;border-radius:8px;padding:7px 14px;cursor:pointer;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>`;
        });
        html += '</div>';
        return html;
    }

    function bindSettingsCatalog() {
        document.getElementById('addServiceBtnSettings').onclick = () => openServiceModal(null);
        document.querySelectorAll('.edit-svc-btn').forEach(btn => {
            btn.onclick = () => openServiceModal(parseInt(btn.getAttribute('data-id')));
        });
        document.querySelectorAll('.delete-svc-btn').forEach(btn => {
            btn.onclick = () => {
                const id = parseInt(btn.getAttribute('data-id'));
                const svc = customServices.find(s => s.id===id);
                if (confirm(t('confirm_delete_service'))) {
                    if (svc) roomServices = roomServices.filter(rs => rs.serviceName !== svc.name);
                    customServices = customServices.filter(s => s.id !== id);
                    updateStorage(); renderSettings();
                }
            };
        });
    }

    // ── TAB: DEPARTAMENTE (CRUD) ──────────────────────────────
    function buildSettingsDepartments() {
        const depts = getDepartments();
        const AVAILABLE_ICONS = [
            'fa-concierge-bell','fa-utensils','fa-wine-glass-alt','fa-spa','fa-broom','fa-tools',
            'fa-hotel','fa-swimming-pool','fa-dumbbell','fa-car','fa-shield-alt','fa-headset',
            'fa-leaf','fa-coffee','fa-star','fa-building','fa-users','fa-lock'
        ];

        let html = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
            <p style="margin:0;color:#888;font-size:13px;">Gestionați departamentele hotelului. Acestea sunt folosite în chat și task-uri.</p>
            <button id="addDeptBtn" class="btn-primary" style="padding:10px 18px;font-size:15px;">
                <i class="fas fa-plus"></i> Departament nou
            </button>
        </div>`;

        if (!depts.length) {
            return html + `<div style="text-align:center;padding:40px;color:#bbb;background:#f9f9f9;border-radius:12px;border:2px dashed #ddd;">
                <i class="fas fa-sitemap" style="font-size:40px;display:block;margin-bottom:10px;"></i>
                <p>Niciun departament configurat.</p>
            </div>`;
        }

        html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;">';
        depts.forEach((dept, idx) => {
            html += `<div style="background:white;border-radius:14px;border:2px solid ${dept.color}33;border-left:5px solid ${dept.color};padding:16px 18px;display:flex;align-items:center;gap:14px;">
                <div style="width:44px;height:44px;border-radius:12px;background:${dept.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <i class="fas ${dept.icon||'fa-building'}" style="color:white;font-size:18px;"></i>
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:bold;font-size:15px;color:${dept.color};">${dept.label}</div>
                    <div style="font-size:12px;color:#aaa;margin-top:2px;">${dept.id}</div>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                    <button class="edit-dept-btn" data-idx="${idx}" style="background:var(--hestia-green);color:white;border:none;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:13px;">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="delete-dept-btn" data-idx="${idx}" style="background:#c0392b;color:white;border:none;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:13px;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>`;
        });
        html += '</div>';
        return html;
    }

    function bindSettingsDepartments() {
        document.getElementById('addDeptBtn').onclick = () => openDepartmentModal(null);

        document.querySelectorAll('.edit-dept-btn').forEach(btn => {
            btn.onclick = () => openDepartmentModal(parseInt(btn.getAttribute('data-idx')));
        });

        document.querySelectorAll('.delete-dept-btn').forEach(btn => {
            btn.onclick = () => {
                const idx = parseInt(btn.getAttribute('data-idx'));
                const dept = getDepartments()[idx];
                if (confirm(`Ștergeți departamentul "${dept.label}"?`)) {
                    departments.splice(idx, 1);
                    updateStorage();
                    renderSettings();
                }
            };
        });
    }

    function openDepartmentModal(idx) {
        const isEdit = idx !== null;
        const depts  = getDepartments();
        const dept   = isEdit ? depts[idx] : null;

        const ICONS = [
            'fa-concierge-bell','fa-utensils','fa-wine-glass-alt','fa-spa','fa-broom','fa-tools',
            'fa-hotel','fa-swimming-pool','fa-dumbbell','fa-car','fa-shield-alt','fa-headset',
            'fa-leaf','fa-coffee','fa-star','fa-building','fa-users','fa-lock','fa-bed',
            'fa-cocktail','fa-music','fa-camera','fa-book','fa-suitcase'
        ];

        const selectedIcon = dept ? (dept.icon || 'fa-building') : 'fa-building';
        const selectedColor = dept ? dept.color : '#2d6a6a';

        const modal = createModal(`<div class="modal-content" style="width:520px;">
            <div class="modal-header" style="background:${selectedColor};" id="deptModalHeader">
                <h2><i class="fas fa-sitemap"></i> ${isEdit ? 'Editează departament' : 'Departament nou'}</h2>
                <span class="close-btn" id="closeDM">&times;</span>
            </div>
            <div class="modal-body" style="padding:24px 28px;">
                <div class="form-group">
                    <label>Nume departament *</label>
                    <input type="text" id="deptLabelInput" value="${isEdit?dept.label:''}" placeholder="ex: Recepție, Bucătărie...">
                </div>
                <div class="form-group">
                    <label>ID unic (fără spații, litere mici) *</label>
                    <input type="text" id="deptIdInput" value="${isEdit?dept.id:''}" placeholder="ex: receptie, bucatarie" ${isEdit?'style="background:#f5f5f5;" readonly':''}>
                    ${isEdit?'<small style="color:#aaa;">ID-ul nu poate fi modificat după creare.</small>':''}
                </div>
                <div class="form-group">
                    <label>Culoare</label>
                    <div style="display:flex;align-items:center;gap:12px;">
                        <input type="color" id="deptColorInput" value="${selectedColor}" style="width:48px;height:38px;border:2px solid #ddd;border-radius:8px;cursor:pointer;padding:2px;">
                        <span style="font-size:13px;color:#888;">Alegeți o culoare reprezentativă</span>
                    </div>
                </div>
                <div class="form-group">
                    <label>Pictogramă</label>
                    <div id="iconGrid" style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px;max-height:160px;overflow-y:auto;padding:4px;border:2px solid #eee;border-radius:10px;">
                        ${ICONS.map(icon => `<button type="button" class="dept-icon-btn" data-icon="${icon}"
                            style="aspect-ratio:1;border-radius:8px;border:2px solid ${icon===selectedIcon?'var(--hestia-green)':'#eee'};
                            background:${icon===selectedIcon?'rgba(0,128,128,0.1)':'white'};
                            cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.15s;">
                            <i class="fas ${icon}" style="font-size:16px;color:${icon===selectedIcon?'var(--hestia-green)':'#666'};"></i>
                        </button>`).join('')}
                    </div>
                </div>
                <button class="btn-confirm" id="saveDeptBtn" style="width:100%;padding:14px;margin-top:8px;">
                    ${isEdit?'<i class="fas fa-save"></i> Salvează':'<i class="fas fa-plus"></i> Adaugă departament'}
                </button>
            </div>
        </div>`);

        let currentIcon = selectedIcon;

        document.getElementById('closeDM').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };

        // Icon selection
        modal.querySelectorAll('.dept-icon-btn').forEach(btn => {
            btn.onclick = () => {
                modal.querySelectorAll('.dept-icon-btn').forEach(b => {
                    b.style.border = '2px solid #eee';
                    b.style.background = 'white';
                    b.querySelector('i').style.color = '#666';
                });
                btn.style.border = '2px solid var(--hestia-green)';
                btn.style.background = 'rgba(0,128,128,0.1)';
                btn.querySelector('i').style.color = 'var(--hestia-green)';
                currentIcon = btn.getAttribute('data-icon');
            };
        });

        // Color change updates header preview
        document.getElementById('deptColorInput').oninput = function() {
            document.getElementById('deptModalHeader').style.background = this.value;
        };

        // Auto-generate ID from label (new only)
        if (!isEdit) {
            document.getElementById('deptLabelInput').oninput = function() {
                const id = this.value.toLowerCase()
                    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                    .replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
                document.getElementById('deptIdInput').value = id;
            };
        }

        document.getElementById('saveDeptBtn').onclick = () => {
            const label = document.getElementById('deptLabelInput').value.trim();
            const id    = document.getElementById('deptIdInput').value.trim();
            const color = document.getElementById('deptColorInput').value;
            if (!label || !id) { alert('Completați numele și ID-ul departamentului.'); return; }
            // Check unique ID
            const existing = getDepartments().find((d, i) => d.id === id && i !== idx);
            if (existing) { alert('Există deja un departament cu acest ID.'); return; }

            const deptData = { id, label, icon: currentIcon, color };
            if (isEdit) {
                departments[idx] = deptData;
            } else {
                departments.push(deptData);
            }
            updateStorage();
            modal.remove();
            renderSettings();
        };
    }

    // ── TAB: ORE DE LUCRU (compact, fără interval) ────────────
    function buildSettingsHours() {
        let html = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
            <button id="whAllBtn" style="padding:8px 14px;background:var(--hestia-green);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                <i class="fas fa-check-double"></i> Toate (24h)</button>
            <button id="whNoneBtn" style="padding:8px 14px;background:#888;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                <i class="fas fa-times"></i> Niciuna</button>
            <button id="whDayBtn" style="padding:8px 14px;background:var(--hestia-brown);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;">
                <i class="fas fa-sun"></i> Zi (08–22)</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;">`;

        for (let h = 0; h < 24; h++) {
            const hPad = String(h).padStart(2,'0');
            const isActive = workingHours[h];
            html += `<label style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;border-radius:10px;
                background:${isActive?'rgba(0,128,128,0.1)':'#f5f5f5'};cursor:pointer;
                border:2px solid ${isActive?'var(--hestia-green)':'#ddd'};transition:all 0.2s;text-align:center;">
                <input type="checkbox" class="wh-check" data-hour="${h}" ${isActive?'checked':''}
                    style="width:16px;height:16px;accent-color:var(--hestia-green);cursor:pointer;margin:0;">
                <span style="font-weight:bold;font-size:13px;color:${isActive?'var(--hestia-green)':'#888'};">${hPad}:00</span>
                <span style="font-size:10px;color:${isActive?'var(--hestia-green)':'#ccc'};">
                    ${isActive?'<i class="fas fa-check"></i>':'<i class="fas fa-times"></i>'}
                </span>
            </label>`;
        }

        html += `</div>
        <div style="margin-top:16px;">
            <button id="saveHoursBtn" class="btn-confirm" style="padding:14px 30px;font-size:16px;">
                <i class="fas fa-save"></i> Salvează programul
            </button>
        </div>`;
        return html;
    }

    function bindSettingsHours() {
        const setAll = (val) => {
            document.querySelectorAll('.wh-check').forEach(cb => { cb.checked = val; updateHourLabel(cb); });
        };
        const setDay = () => {
            document.querySelectorAll('.wh-check').forEach(cb => {
                const h = parseInt(cb.getAttribute('data-hour'));
                cb.checked = h >= 8 && h <= 21;
                updateHourLabel(cb);
            });
        };
        document.getElementById('whAllBtn').onclick  = () => setAll(true);
        document.getElementById('whNoneBtn').onclick = () => setAll(false);
        document.getElementById('whDayBtn').onclick  = () => setDay();
        document.querySelectorAll('.wh-check').forEach(cb => { cb.onchange = () => updateHourLabel(cb); });
        document.getElementById('saveHoursBtn').onclick = () => {
            document.querySelectorAll('.wh-check').forEach(cb => {
                workingHours[parseInt(cb.getAttribute('data-hour'))] = cb.checked;
            });
            updateStorage();
            const btn = document.getElementById('saveHoursBtn');
            btn.innerHTML = '<i class="fas fa-check"></i> Salvat!';
            setTimeout(() => { btn.innerHTML = '<i class="fas fa-save"></i> Salvează programul'; }, 1500);
        };
    }

    function updateHourLabel(cb) {
        const label = cb.closest('label');
        if (!label) return;
        const spans = label.querySelectorAll('span');
        const isActive = cb.checked;
        label.style.background = isActive ? 'rgba(0,128,128,0.1)' : '#f5f5f5';
        label.style.borderColor = isActive ? 'var(--hestia-green)' : '#ddd';
        if (spans[0]) spans[0].style.color = isActive ? 'var(--hestia-green)' : '#888';
        if (spans[1]) {
            spans[1].style.color = isActive ? 'var(--hestia-green)' : '#ccc';
            spans[1].innerHTML = isActive ? '<i class="fas fa-check"></i>' : '<i class="fas fa-times"></i>';
        }
    }

    // ── ROOM MODAL (add/edit) ─────────────────────────────────
    function getRoomTypes() {
        return [['Single',t('room_type_single')],['Double',t('room_type_double')],['Twin',t('room_type_twin')],
                ['VIP Suite',t('room_type_vip')],['Junior Suite',t('room_type_junior')],['Penthouse',t('room_type_pent')],
                ['Family',t('room_type_family')],['Altele',t('room_type_other')]];
    }

    function openRoomModal(idx) {
        const isEdit = idx !== null;
        const room   = isEdit ? rooms[idx] : null;
        const modal = createModal(`<div class="modal-content">
            <div class="modal-header"><h2>${isEdit?t('btn_edit_room'):t('btn_add_room')}</h2><span class="close-btn" id="closeRM">&times;</span></div>
            <div class="modal-body">
                <div class="form-group"><label>${t('room_number')}:</label><input type="text" id="roomNumInput" value="${isEdit?room.num:''}" placeholder="ex: 303"></div>
                <div class="form-group"><label>${t('room_type')}:</label><select id="roomTypeInput" class="hestia-input">${getRoomTypes().map(([val,label])=>`<option value="${val}" ${isEdit&&room.type===val?'selected':''}>${label}</option>`).join('')}</select></div>
                <div class="form-group"><label>${t('price_ron')}:</label><input type="number" id="roomPriceInput" value="${isEdit?parseInt(room.price):''}" placeholder="ex: 350"></div>
                <button class="btn-confirm" id="saveRoomBtn" style="width:100%;margin-top:10px;">${isEdit?t('btn_save_changes'):t('btn_add_room_confirm')}</button>
            </div>
        </div>`);
        document.getElementById('closeRM').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };
        document.getElementById('saveRoomBtn').onclick = () => {
            const num   = document.getElementById('roomNumInput').value.trim();
            const type  = document.getElementById('roomTypeInput').value;
            const price = document.getElementById('roomPriceInput').value;
            if (!num || !price) { alert(t('fill_all_fields')); return; }
            if (rooms.find((r,i) => r.num===num && i!==idx)) { alert(t('room_num_exists')); return; }
            if (isEdit) { rooms[idx].num=num; rooms[idx].type=type; rooms[idx].price=`${price} RON`; }
            else rooms.push({num,type,guest:"-",status:"Disponibil",price:`${price} RON`,checkIn:null,checkOut:null,nextReservation:null,services:[],reservations:[]});
            updateStorage(); populateRoomSelect(); modal.remove();
            if (document.getElementById('navDashboard').classList.contains('active')) renderDashboard();
        };
    }

    // ── FULL Room detail modal (from dashboard) ───────────────
    function openRoomDetailModal(idx, fromDashboard = false) {
        const room  = rooms[idx];
        const realOcc = isRoomCurrentlyOccupied(room);
        const bc    = realOcc ? '#c0392b' : 'var(--hestia-green)';

        const modal = createModal(`
        <div class="modal-content" style="width:660px;">
            <div class="modal-header" style="background:${bc};">
                <h2><i class="fas fa-door-open"></i> ${t('room_detail_title')} ${room.num} — ${room.type}</h2>
                <span class="close-btn" id="closeDetailModal">&times;</span>
            </div>
            <div class="modal-body" style="padding:24px 28px;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
                    <div class="form-group">
                        <label>${t('col_guest')}:</label>
                        <input type="text" id="detGuest" value="${room.guest !== '-' ? room.guest : ''}" placeholder="Nume oaspete">
                    </div>
                    <div class="form-group">
                        <label>${t('col_price_night')}:</label>
                        <input type="number" id="detPrice" value="${parseInt(room.price)||''}" placeholder="ex: 350">
                    </div>
                    <div class="form-group">
                        <label>Tip cameră:</label>
                        <select id="detType" class="hestia-input">
                            ${getRoomTypes().map(([val,label])=>`<option value="${val}" ${room.type===val?'selected':''}>${label}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Status:</label>
                        <select id="detStatus" class="hestia-input">
                            <option value="Disponibil" ${room.status==='Disponibil'?'selected':''}>Disponibil</option>
                            <option value="Ocupat" ${room.status==='Ocupat'?'selected':''}>Ocupat</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Check-in:</label>
                        <div id="detCheckInBtn" class="custom-picker-trigger" style="cursor:pointer;">
                            <span id="detCheckInDisplay">${room.checkIn ? formatDateRO(room.checkIn) : t('pick_date')}</span>
                            <i class="fas fa-sign-in-alt"></i>
                        </div>
                        <input type="hidden" id="detCheckIn" value="${room.checkIn || ''}">
                    </div>
                    <div class="form-group">
                        <label>Check-out:</label>
                        <div id="detCheckOutBtn" class="custom-picker-trigger" style="cursor:pointer;">
                            <span id="detCheckOutDisplay">${room.checkOut ? formatDateRO(room.checkOut) : t('pick_date')}</span>
                            <i class="fas fa-sign-out-alt"></i>
                        </div>
                        <input type="hidden" id="detCheckOut" value="${room.checkOut || ''}">
                    </div>
                </div>
                <div id="detServicesWrapper">
                    ${buildInlineServicesSection(room.num)}
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
                    <button id="saveDetailBtn" class="btn-confirm" style="flex:1;padding:13px;">
                        <i class="fas fa-save"></i> ${t('btn_save_changes')}
                    </button>
                    ${realOcc?`<button id="releaseDetailBtn" style="padding:13px 16px;background:#c0392b;color:white;border:none;border-radius:12px;cursor:pointer;font-weight:bold;font-size:14px;">
                        <i class="fas fa-sign-out-alt"></i>
                    </button>`:''}
                    <button id="deleteDetailBtn" style="padding:13px 16px;background:#888;color:white;border:none;border-radius:12px;cursor:pointer;font-size:14px;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>`);

        document.getElementById('closeDetailModal').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };

        document.getElementById('detCheckInBtn').onclick = () => {
            openHestiaCalendar({ initialValue: document.getElementById('detCheckIn').value, onSelect: (iso) => {
                document.getElementById('detCheckIn').value=iso;
                document.getElementById('detCheckInDisplay').textContent=formatDateRO(iso);
            }});
        };
        document.getElementById('detCheckOutBtn').onclick = () => {
            const ci = document.getElementById('detCheckIn').value;
            openHestiaCalendar({ initialValue: document.getElementById('detCheckOut').value, minDate: ci||undefined, highlightDate: ci||undefined, onSelect: (iso) => {
                document.getElementById('detCheckOut').value=iso;
                document.getElementById('detCheckOutDisplay').textContent=formatDateRO(iso);
            }});
        };

        document.getElementById('saveDetailBtn').onclick = () => {
            const newGuest  = document.getElementById('detGuest').value.trim();
            const newPrice  = document.getElementById('detPrice').value;
            const newType   = document.getElementById('detType').value;
            const newStatus = document.getElementById('detStatus').value;
            const newCI     = document.getElementById('detCheckIn').value;
            const newCO     = document.getElementById('detCheckOut').value;
            rooms[idx].type   = newType;
            rooms[idx].price  = newPrice ? `${newPrice} RON` : rooms[idx].price;
            rooms[idx].status = newStatus;
            rooms[idx].guest  = newGuest || '-';
            rooms[idx].checkIn  = newCI || null;
            rooms[idx].checkOut = newCO || null;
            updateStorage(); modal.remove();
            if (fromDashboard) renderDashboard();
        };

        if (realOcc) {
            document.getElementById('releaseDetailBtn').onclick = () => {
                if (confirm(`${t('confirm_release')} ${room.num}?`)) {
                    rooms[idx].guest="-"; rooms[idx].status="Disponibil"; rooms[idx].checkIn=null; rooms[idx].checkOut=null; rooms[idx].services=[];
                    roomServices = roomServices.filter(rs => rs.roomNum !== room.num);
                    updateStorage(); modal.remove();
                    if (fromDashboard) renderDashboard();
                }
            };
        }

        document.getElementById('deleteDetailBtn').onclick = () => {
            if (realOcc) { alert(t('cant_delete_occupied')); return; }
            if (confirm(`${t('confirm_delete_room')} ${room.num}?`)) {
                rooms.splice(idx, 1); updateStorage(); populateRoomSelect(); modal.remove();
                if (fromDashboard) renderDashboard();
            }
        };

        bindInlineServicesSection(room.num, modal);
    }

    // ── SERVICE CATALOG MODAL ─────────────────────────────────
    function openServiceModal(id) {
        const isEdit = id !== null;
        const svc    = isEdit ? customServices.find(s => s.id===id) : null;
        const modal  = createModal(`<div class="modal-content">
            <div class="modal-header"><h2>${isEdit?t('modal_edit_service'):t('modal_add_service')}</h2><span class="close-btn" id="closeSM">&times;</span></div>
            <div class="modal-body">
                <div class="form-group"><label>${t('service_name')}:</label><input type="text" id="svcNameInput" value="${isEdit?svc.name:''}" placeholder="${t('service_name_ph')}"></div>
                <div class="form-group"><label>${t('service_price')}:</label><input type="number" id="svcPriceInput" value="${isEdit?svc.price:''}" placeholder="ex: 100"></div>
                <div class="form-group"><label>${t('pricing_mode')}:</label><select id="svcModeInput" class="hestia-input">
                    ${[['per_service',t('pricing_per_service')],['per_person',t('pricing_per_person')],['per_hour',t('pricing_per_hour')],['per_night',t('pricing_per_night')],['custom',t('pricing_custom')]].map(([v,l])=>`<option value="${v}" ${isEdit&&svc.pricingMode===v?'selected':''}>${l}</option>`).join('')}
                </select></div>
                <div style="display:flex;gap:15px;">
                    <div class="form-group" style="flex:1;"><label>${t('available_from')}:</label><input type="time" id="svcStartInput" value="${isEdit&&svc.availStart?svc.availStart:'07:00'}" class="hestia-input"></div>
                    <div class="form-group" style="flex:1;"><label>${t('available_until')}:</label><input type="time" id="svcEndInput" value="${isEdit&&svc.availEnd?svc.availEnd:'22:00'}" class="hestia-input"></div>
                </div>
                <button class="btn-confirm" id="saveSvcBtn" style="width:100%;margin-top:10px;">${isEdit?t('btn_save_changes'):t('btn_add_service_confirm')}</button>
            </div>
        </div>`);
        document.getElementById('closeSM').onclick = () => modal.remove();
        modal.onclick = e => { if(e.target===modal) modal.remove(); };
        document.getElementById('saveSvcBtn').onclick = () => {
            const name        = document.getElementById('svcNameInput').value.trim();
            const price       = parseFloat(document.getElementById('svcPriceInput').value);
            const pricingMode = document.getElementById('svcModeInput').value;
            const availStart  = document.getElementById('svcStartInput').value;
            const availEnd    = document.getElementById('svcEndInput').value;
            if (!name || isNaN(price)) { alert(t('fill_all_fields')); return; }
            if (isEdit) {
                const si = customServices.findIndex(s => s.id===id);
                customServices[si] = {...customServices[si], name, price, pricingMode, availStart, availEnd};
            } else {
                customServices.push({id:nextServiceId++, name, price, pricingMode, availStart, availEnd, unit:'RON'});
            }
            updateStorage(); modal.remove(); renderSettings();
        };
    }

    // ── NAVIGATION ────────────────────────────────────────────
    function switchPage(page) {
        [navDashboard, navReservations, navCommunication, navSettings].forEach(n => n && n.classList.remove('active'));
        dashboardSection.style.display = page === 'dashboard' ? 'block' : 'none';
        infoSection.style.display      = page === 'dashboard' ? 'none'  : 'block';

        if (page !== 'communication' && commUnsubscribe) {
            commUnsubscribe();
            commUnsubscribe = null;
        }

        const pages = {
            dashboard:     [navDashboard,      t('greeting'),               renderDashboard],
            reservations:  [navReservations,   t('page_reservations_title'), renderTimeline],
            communication: [navCommunication,  'Comunicare Departamente',    renderCommunication],
            settings:      [navSettings,       'Setări',                     renderSettings],
        };
        if (pages[page]) {
            const [nav, title, fn] = pages[page];
            if (nav) nav.classList.add('active');
            pageTitle.innerText = title;
            fn();
        }
    }

    window._switchPage = switchPage;

    navDashboard.onclick      = () => switchPage('dashboard');
    navReservations.onclick   = () => switchPage('reservations');
    navCommunication.onclick  = () => switchPage('communication');
    navSettings.onclick       = () => switchPage('settings');

    // ── LOGOUT ────────────────────────────────────────────────
    if (navLogout) {
        navLogout.onclick = async () => {
            const msg = typeof t === 'function' ? t('logout_confirm') : 'Sigur doriți să vă deconectați?';
            if (confirm(msg)) {
                if (commUnsubscribe) { commUnsubscribe(); commUnsubscribe = null; }
                try { await signOut(auth); } catch(e) { console.warn("SignOut error:", e); }
                window.location.href = 'login.html';
            }
        };
    }

    // ── NEW RESERVATION MODAL ─────────────────────────────────
    document.getElementById('openModalBtn').onclick = () => {
        selectedCheckInRaw = null; selectedCheckOutRaw = null;
        checkInDisplay.innerText  = t('pick_date');
        checkOutDisplay.innerText = t('pick_date');
        populateRoomSelect();
        _updateReservationModalLabels();
        mainModal.style.display = 'flex';
    };
    document.getElementById('closeModalBtn').onclick = () => mainModal.style.display = 'none';
    document.getElementById('triggerCheckIn').onclick = () => {
        openHestiaCalendar({
            initialValue: selectedCheckInRaw||undefined,
            onSelect: (iso) => { selectedCheckInRaw = iso; checkInDisplay.innerText = formatDateRO(iso); }
        });
    };
    document.getElementById('triggerCheckOut').onclick = () => {
        openHestiaCalendar({
            initialValue: selectedCheckOutRaw||undefined,
            minDate: selectedCheckInRaw ? (()=>{ const d=new Date(selectedCheckInRaw+'T00:00:00'); d.setDate(d.getDate()+1); return d.toISOString().split('T')[0]; })() : undefined,
            highlightDate: selectedCheckInRaw||undefined,
            onSelect: (iso) => { selectedCheckOutRaw = iso; checkOutDisplay.innerText = formatDateRO(iso); }
        });
    };

    document.querySelector('#reservationModal .btn-confirm').onclick = () => {
        const idx = rooms.findIndex(r => r.num === roomSelect.value);
        if (idx !== -1 && guestNameInput.value && selectedCheckInRaw && selectedCheckOutRaw) {
            rooms[idx].guest    = guestNameInput.value;
            rooms[idx].status   = "Ocupat";
            rooms[idx].checkIn  = selectedCheckInRaw;
            rooms[idx].checkOut = selectedCheckOutRaw;
            updateStorage();
            mainModal.style.display = 'none';
            guestNameInput.value = '';
            selectedCheckInRaw = null; selectedCheckOutRaw = null;
            checkInDisplay.innerText  = t('pick_date');
            checkOutDisplay.innerText = t('pick_date');
            renderDashboard();
        } else {
            alert(t('fill_name_dates'));
        }
    };
    window.onclick = e => { if(e.target===mainModal) mainModal.style.display='none'; };

    // ── INIT ──────────────────────────────────────────────────
    buildLangDropdown('langDropdownContainer');
    _updateReservationModalLabels();

    const navMap = [
        { id: 'navDashboard',      icon: 'fa-th-large',    key: 'nav_dashboard' },
        { id: 'navReservations',   icon: 'fa-calendar-alt', key: 'nav_reservations' },
        { id: 'navCommunication',  icon: 'fa-comments',    key: 'nav_communication' },
        { id: 'navSettings',       icon: 'fa-cog',         key: 'nav_schedule' },
    ];
    navMap.forEach(({id, icon, key}) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = `<i class="fas ${icon}"></i> ${t(key)}`;
    });

    const openBtn = document.getElementById('openModalBtn');
    if (openBtn) openBtn.innerHTML = `<i class="fas fa-plus"></i> ${t('btn_new_reservation')}`;
    const logoutBtn = document.getElementById('navLogout');
    if (logoutBtn) logoutBtn.innerHTML = `<i class="fas fa-sign-out-alt"></i> ${t('logout')}`;

    pageTitle.innerText = t('greeting');
    populateRoomSelect();
    renderDashboard();
});

// ── Helper: create modal overlay ─────────────────────────────
function createModal(innerHtml) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.style.cssText = 'display:flex;z-index:4000;align-items:flex-start;padding-top:60px;overflow-y:auto;';
    modal.innerHTML = innerHtml;
    document.body.appendChild(modal);
    const content = modal.querySelector('.modal-content');
    if (content) {
        content.style.maxHeight = '90vh';
        content.style.overflowY = 'auto';
        content.style.maxWidth  = '95vw';
    }
    return modal;
}