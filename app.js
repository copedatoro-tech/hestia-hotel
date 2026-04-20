// ============================================================
// HESTIA HMS — app.js (Orchestrator Principal - OPTIMIZAT)
// ============================================================

import {
    auth, loadFromFirestore, updateStorage, store,
    t, formatDateRO, sortedRooms,
    buildLangDropdown, openHestiaCalendar
} from './app-core.js';

import { getAuth, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { renderDashboard }     from './app-dashboard.js';
import { renderTimeline }      from './app-reservations.js';
import { renderCommunication } from './app-communication.js';
import { renderSettings }      from './app-settings.js';

window._switchPage = page => switchPage(page);
window._hestiaApplyLanguage = applyLanguage;

// ── applyLanguage ─────────────────────────────────────────────
function applyLanguage() {
    const navMap = [
        { id:'navDashboard',     icon:'fa-th-large',    key:'nav_dashboard' },
        { id:'navReservations',  icon:'fa-calendar-alt', key:'nav_reservations' },
        { id:'navCommunication', icon:'fa-comments',     key:'nav_communication' },
        { id:'navSettings',      icon:'fa-cog',          key:'nav_settings' }, // Corecție cheie: nav_settings
    ];
    navMap.forEach(({id,icon,key}) => {
        const el = document.getElementById(id);
        if (el) {
            el.innerHTML = `<i class="fas ${icon}"></i> ${t(key)}`;
            el.title = t(key); // Adăugare hover tooltip (Regula Uniformitate)
        }
    });
    
    const openBtn = document.getElementById('openModalBtn');
    if (openBtn) {
        openBtn.innerHTML = `<i class="fas fa-plus"></i> ${t('btn_new_reservation')}`;
        openBtn.title = t('btn_new_reservation');
    }
    
    const logoutBtn = document.getElementById('navLogout');
    if (logoutBtn) {
        logoutBtn.innerHTML = `<i class="fas fa-sign-out-alt"></i> ${t('nav_logout')}`;
        logoutBtn.title = t('nav_logout');
    }

    updateReservationModalLabels();
    buildLangDropdown('langDropdown');

    // Re-randăm conținutul paginii active pentru a traduce tabelele/listele
    const activeNav = document.querySelector('.nav-link.active');
    if (activeNav) {
        const page = activeNav.id.replace('nav', '').toLowerCase();
        switchPage(page === 'dash' ? 'dashboard' : page);
    }
}

function updateReservationModalLabels() {
    const fields = {
        'labelGuestName': 'guest_name',
        'labelRoomSelect':'room_number_label',
        'labelCheckIn':   'check_in',
        'labelCheckOut':  'check_out'
    };
    Object.entries(fields).forEach(([id,key]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = t(key) + ':';
    });
    const mt = document.getElementById('modalNewResTitle');
    if (mt) mt.textContent = t('modal_new_reservation');
    const cb = document.querySelector('#reservationModal .btn-confirm');
    if (cb) cb.textContent = t('btn_confirm_reservation');
}

function populateRoomSelect() {
    const roomSelect = document.getElementById('roomSelect');
    if (!roomSelect) return;
    roomSelect.innerHTML = sortedRooms()
        .map(r => `<option value="${r.num}">${t('room')} ${r.num} - ${r.type}</option>`)
        .join('');
}

let _selCheckIn = null, _selCheckOut = null;

function openNewReservationFromDrag(roomNum, checkIn, checkOut) {
    _selCheckIn = checkIn; _selCheckOut = checkOut;
    populateRoomSelect();
    const roomSelect = document.getElementById('roomSelect');
    if (roomSelect) roomSelect.value = roomNum;
    
    const ciD = document.getElementById('checkInDisplay');
    const coD = document.getElementById('checkOutDisplay');
    if(ciD) ciD.innerText = formatDateRO(checkIn);
    if(coD) coD.innerText = formatDateRO(checkOut);
    
    updateReservationModalLabels();
    const modal = document.getElementById('reservationModal');
    if(modal) modal.style.display = 'flex';
}

function switchPage(page) {
    ['navDashboard','navReservations','navCommunication','navSettings']
        .forEach(id => { const n = document.getElementById(id); if(n) n.classList.remove('active'); });

    const ds = document.getElementById('dashboardSection');
    const is = document.getElementById('infoSection');
    const dc = document.getElementById('dynamicContent');
    const pt = document.getElementById('pageTitle');

    // Resetăm scroll-ul la schimbarea paginii
    window.scrollTo(0, 0);

    if (ds) ds.style.display = page === 'dashboard' ? 'block' : 'none';
    if (is) is.style.display = page === 'dashboard' ? 'none' : 'block';

    const pages = {
        dashboard:    ['navDashboard',    t('dashboard_title'), () => ds && renderDashboard(ds, populateRoomSelect)],
        reservations: ['navReservations', t('page_reservations_title'), () => dc && renderTimeline(dc, openNewReservationFromDrag)],
        communication:['navCommunication', t('nav_communication'), () => dc && renderCommunication(dc)],
        settings:     ['navSettings',      t('nav_settings'), () => dc && renderSettings(dc)],
    };

    if (pages[page]) {
        const [navId, title, fn] = pages[page];
        const nav = document.getElementById(navId);
        if (nav) nav.classList.add('active');
        if (pt) pt.innerText = title;
        fn();
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Randăm interfața IMEDIAT cu datele din cache (dacă există) pentru a elimina ecranul gol
    populateRoomSelect();
    const ds = document.getElementById('dashboardSection');
    if(ds) renderDashboard(ds, populateRoomSelect);
    
    // 2. Încărcăm datele din Firebase în fundal fără să blocăm UI-ul
    loadFromFirestore().then(() => {
        if(ds) renderDashboard(ds, populateRoomSelect);
        applyLanguage();
    }).catch(e => console.error("Firestore error:", e));

    const mainModal       = document.getElementById('reservationModal');
    const guestNameInput  = document.getElementById('guestName');
    const checkInDisplay  = document.getElementById('checkInDisplay');
    const checkOutDisplay = document.getElementById('checkOutDisplay');

    // Nav Events
    const navIds = ['navDashboard', 'navReservations', 'navCommunication', 'navSettings'];
    navIds.forEach(id => {
        const el = document.getElementById(id);
        if(el) el.onclick = (e) => { 
            e.preventDefault(); 
            switchPage(id.replace('nav','').toLowerCase()); 
        };
    });

    // Logout
    const navLogout = document.getElementById('navLogout');
    if (navLogout) {
        navLogout.onclick = async (e) => {
            e.preventDefault();
            if (confirm(t('logout_confirm'))) {
                try { await signOut(auth); } catch(e) { console.warn(e); }
                window.location.href = 'login.html';
            }
        };
    }

    // Modal Controls
    const openBtn = document.getElementById('openModalBtn');
    if(openBtn) {
        openBtn.onclick = () => {
            _selCheckIn = null; _selCheckOut = null;
            if(checkInDisplay) checkInDisplay.innerText = t('pick_date');
            if(checkOutDisplay) checkOutDisplay.innerText = t('pick_date');
            populateRoomSelect();
            updateReservationModalLabels();
            if(mainModal) mainModal.style.display = 'flex';
        };
    }
    
    const closeBtn = document.getElementById('closeModalBtn');
    if(closeBtn) closeBtn.onclick = () => { if(mainModal) mainModal.style.display = 'none'; };

    // Calendar Triggers
    const trigIn = document.getElementById('triggerCheckIn');
    if(trigIn) {
        trigIn.onclick = () => {
            openHestiaCalendar({
                initialValue: _selCheckIn || undefined,
                onSelect: iso => { _selCheckIn = iso; if(checkInDisplay) checkInDisplay.innerText = formatDateRO(iso); }
            });
        };
    }

    const trigOut = document.getElementById('triggerCheckOut');
    if(trigOut) {
        trigOut.onclick = () => {
            let minDate = undefined;
            if (_selCheckIn) {
                const d = new Date(_selCheckIn + 'T00:00:00');
                d.setDate(d.getDate() + 1);
                minDate = d.toISOString().split('T')[0];
            }
            openHestiaCalendar({
                initialValue: _selCheckOut || undefined, minDate,
                highlightDate: _selCheckIn || undefined,
                onSelect: iso => { _selCheckOut = iso; if(checkOutDisplay) checkOutDisplay.innerText = formatDateRO(iso); }
            });
        };
    }

    // Confirmare Rezervare
    const confirmBtn = document.querySelector('#reservationModal .btn-confirm');
    if(confirmBtn) {
        confirmBtn.onclick = () => {
            const roomSelect = document.getElementById('roomSelect');
            const guestName = guestNameInput ? guestNameInput.value.trim() : '';
            if(!roomSelect) return;
            
            const idx = store.rooms.findIndex(r => r.num === roomSelect.value);
            if (idx !== -1 && guestName && _selCheckIn && _selCheckOut) {
                store.rooms[idx].guest = guestName; 
                store.rooms[idx].status = "Ocupat";
                store.rooms[idx].checkIn = _selCheckIn; 
                store.rooms[idx].checkOut = _selCheckOut;
                updateStorage();
                if(mainModal) mainModal.style.display = 'none';
                if(guestNameInput) guestNameInput.value = ''; 
                _selCheckIn = null; _selCheckOut = null;
                
                if(ds) renderDashboard(ds, populateRoomSelect);
            } else { 
                alert(t('fill_name_dates')); 
            }
        };
    }

    // Închidere orice modal/pop-up la click exterior (Uniformitate)
    window.addEventListener('click', e => { 
        // 1. Modalul principal de rezervare
        if(mainModal && e.target === mainModal) mainModal.style.display = 'none'; 
        
        // 2. Orice element cu clasa .modal sau .popup-overlay care se deschide dinamic
        const genericModals = document.querySelectorAll('.modal, .hestia-popup, .popup-overlay');
        genericModals.forEach(m => {
            if (e.target === m) m.style.display = 'none';
        });
    });

    // Inițializare finală
    applyLanguage();
});