// ============================================================
// HESTIA HMS — app-main.js
// Main Application Orchestrator
// WITH BACKUP, NOTIFICATIONS, SUBSCRIPTION & PAYMENT INTEGRATION
// ============================================================

import { 
    loadFromFirestore, 
    auth, 
    updateStorage, 
    store,
    openHestiaCalendar, 
    formatDateRO, 
    t, 
    sortedRooms,
    initializeApp,
    loadSubscriptionInfo,
    canAccessFeature
} from './app-core.js';

import { getCurrentSession, logoutStaff, initStaffAuth } from './app-staff-auth.js';
import { hasModuleAccess } from './app-permissions.js';

import i18n from './i18n.js';
import { renderDashboard } from './app-dashboard.js';
import { renderTimeline } from './app-reservations.js';
import { renderCommunication } from './app-communication.js';
import { renderSettings } from './app-settings.js';
import { renderStaffDashboard } from './app-dashboard-staff.js';
import { renderStaffManagement } from './app-staff-management.js';
import { renderMessagingSystem } from './app-messaging-system.js';
import { renderTasksSystem } from './app-tasks-system.js';
import { renderCheckoutWorkflow } from './app-checkout-workflow.js';
import { renderBackupManagement } from './app-backup-ui.js';
import { notificationManager } from './app-notifications-ui.js';
import { setupPushMessaging } from './app-notifications.js';
import { renderSubscriptionManagement } from './app-subscription-ui.js';
import { renderCheckoutPage, renderPaymentHistory } from './app-payments-ui.js';

import { onAuthStateChanged, signOut } 
    from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ── Check Session Type ──────────────────────────────────────
const staffSession = getCurrentSession();
const isStaffUser = !!staffSession;

console.log('[Main] Application starting...');
console.log('[Main] Staff user detected:', isStaffUser);

// ── Auth Guard for Guest Users ─────────────────────────────
if (!isStaffUser) {
    onAuthStateChanged(auth, (user) => {
        if (!user) {
            console.log('[Main] No authenticated user, redirecting to login');
            window.location.href = 'login.html';
        } else {
            console.log('[Main] User authenticated:', user.email);
        }
    });
}

// ── DOM References ─────────────────────────────────────────
const mainModal         = document.getElementById('reservationModal');
const guestNameInput    = document.getElementById('guestName');
const roomSelect        = document.getElementById('roomSelect');
const checkInDisplay    = document.getElementById('checkInDisplay');
const checkOutDisplay   = document.getElementById('checkOutDisplay');
const navDashboard      = document.getElementById('navDashboard');
const navReservations   = document.getElementById('navReservations');
const navCommunication  = document.getElementById('navCommunication');
const navSettings       = document.getElementById('navSettings');
const navLogout         = document.getElementById('navLogout');
const pageTitle         = document.getElementById('pageTitle');
const dashboardSection  = document.getElementById('dashboardSection');
const infoSection       = document.getElementById('infoSection');
const dynamicContent    = document.getElementById('dynamicContent');

// Language selector refs
const activeLangTrigger = document.getElementById('activeLangTrigger');
const langDropdown      = document.getElementById('langDropdown');
const activeLangFlag    = document.getElementById('activeLangFlag');
const activeLangCode    = document.getElementById('activeLangCode');
const languageSelector  = document.getElementById('languageSelector');

let selectedCheckInRaw  = null;
let selectedCheckOutRaw = null;

// ── Room Select Helper ──────────────────────────────────────
function populateRoomSelect() {
    if (!roomSelect) return;
    roomSelect.innerHTML = '<option value="">-- Selectați cameră --</option>' +
        sortedRooms()
            .map(r => `<option value="${r.num}">Camera ${r.num} - ${r.type} (${r.price} RON/noapte)</option>`)
            .join('');
}

// ── Language Dropdown Handler ───────────────────────────────
function initLanguageDropdown() {
    if (!langDropdown || !i18n.languages) {
        console.warn('[Main] Language dropdown not available');
        return;
    }

    langDropdown.innerHTML = i18n.languages
        .map(lang => `
            <div class="lang-opt" data-lang="${lang.code}" role="button" tabindex="0"
                style="padding:8px 12px;cursor:pointer;border-radius:6px;transition:all 0.2s;display:flex;align-items:center;gap:8px;">
                <span>${lang.flag}</span>
                <span>${lang.label}</span>
            </div>
        `)
        .join('');

    document.querySelectorAll('.lang-opt').forEach(opt => {
        opt.addEventListener('click', handleLanguageChange);
        opt.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' || e.key === ' ') handleLanguageChange(e);
        });
    });
}

function handleLanguageChange(e) {
    const langCode = e.currentTarget.dataset.lang;
    if (langCode) {
        i18n.setLang(langCode).then(() => {
            updateActiveLangDisplay();
            closeLangDropdown();
            window._hestiaApplyLanguage?.();
        }).catch(err => console.error('[Main] Language change error:', err));
    }
}

function updateActiveLangDisplay() {
    const currentLang = i18n.languages.find(l => l.code === i18n.lang);
    if (currentLang) {
        activeLangFlag.textContent = currentLang.flag;
        activeLangCode.textContent = currentLang.code.toUpperCase();
    }

    document.querySelectorAll('.lang-opt').forEach(opt => {
        if (opt.dataset.lang === i18n.lang) {
            opt.style.background = 'rgba(255,255,255,0.2)';
            opt.style.fontWeight = 'bold';
        } else {
            opt.style.background = 'transparent';
            opt.style.fontWeight = 'normal';
        }
    });
}

function toggleLangDropdown() {
    langDropdown.style.display = langDropdown.style.display === 'flex' ? 'none' : 'flex';
}

function closeLangDropdown() {
    langDropdown.style.display = 'none';
}

// Language dropdown click handlers
if (activeLangTrigger) {
    activeLangTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleLangDropdown();
    });
}

document.addEventListener('click', (e) => {
    if (activeLangTrigger && langDropdown) {
        if (!activeLangTrigger.contains(e.target) && !langDropdown.contains(e.target)) {
            closeLangDropdown();
        }
    }
});

// ── Navigation Handler ──────────────────────────────────────
function switchPage(page) {
    const navLinks = [
        { el: navDashboard, key: 'nav_dashboard', title: 'view_dashboard' },
        { el: navReservations, key: 'nav_reservations', title: 'view_reservations' },
        { el: navCommunication, key: 'nav_communication', title: 'view_messages' },
        { el: navSettings, key: 'nav_settings', title: 'view_settings' }
    ];

    navLinks.forEach(item => {
        if (item.el) {
            item.el.classList.remove('active');
            item.el.style.background = 'transparent';
        }
    });

    if (dynamicContent) dynamicContent.innerHTML = '';
    if (dashboardSection) dashboardSection.innerHTML = '';

    if (page === 'dashboard') {
        dashboardSection.style.display = 'block';
        infoSection.style.display = 'none';
        if (navDashboard) {
            navDashboard.classList.add('active');
            navDashboard.style.background = 'rgba(255,255,255,0.2)';
        }
        pageTitle.textContent = t('dashboard_title') || 'Dashboard';
        
        if (isStaffUser) {
            renderStaffDashboard(dynamicContent);
        } else {
            renderDashboard(dashboardSection, populateRoomSelect);
        }
    } else if (page === 'reservations') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        if (navReservations) {
            navReservations.classList.add('active');
            navReservations.style.background = 'rgba(255,255,255,0.2)';
        }
        pageTitle.textContent = isStaffUser ? 'Tasks' : (t('page_reservations_title') || 'Rezervări');
        
        if (isStaffUser) {
            renderTasksSystem(dynamicContent);
        } else {
            renderTimeline(dynamicContent, openNewReservationFromDrag);
        }
    } else if (page === 'communication') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        if (navCommunication) {
            navCommunication.classList.add('active');
            navCommunication.style.background = 'rgba(255,255,255,0.2)';
        }
        pageTitle.textContent = t('nav_communication');
        
        if (isStaffUser) {
            renderMessagingSystem(dynamicContent);
        } else {
            renderCommunication(dynamicContent);
        }
    } else if (page === 'settings') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        if (navSettings) {
            navSettings.classList.add('active');
            navSettings.style.background = 'rgba(255,255,255,0.2)';
        }
        pageTitle.textContent = t('nav_settings');
        
        if (isStaffUser) {
            renderStaffManagement(dynamicContent);
        } else {
            renderSettings(dynamicContent);
        }
    } else if (page === 'checkout') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        pageTitle.textContent = 'Checkout Workflow';
        renderCheckoutWorkflow(dynamicContent);
    } else if (page === 'backup') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        pageTitle.textContent = 'Backup & Recovery';
        renderBackupManagement(dynamicContent);
    } else if (page === 'subscription') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        pageTitle.textContent = 'Planuri de Abonament';
        renderSubscriptionManagement(dynamicContent);
    } else if (page === 'payments') {
        dashboardSection.style.display = 'none';
        infoSection.style.display = 'block';
        pageTitle.textContent = 'Istoric Plăți';
        renderPaymentHistory(dynamicContent);
    }
}

window._switchPage = switchPage;

// ── Navigation Click Handlers ──────────────────────────────
if (navDashboard)     navDashboard.addEventListener('click', (e) => { e.preventDefault(); switchPage('dashboard'); });
if (navReservations)  navReservations.addEventListener('click', (e) => { e.preventDefault(); switchPage('reservations'); });
if (navCommunication) navCommunication.addEventListener('click', (e) => { e.preventDefault(); switchPage('communication'); });
if (navSettings)      navSettings.addEventListener('click', (e) => { e.preventDefault(); switchPage('settings'); });

if (navLogout) {
    navLogout.addEventListener('click', async (e) => {
        e.preventDefault();
        if (isStaffUser) {
            if (confirm('Sigur doriti să vă deconectați?')) {
                logoutStaff();
            }
        } else {
            if (confirm(t('logout_confirm') || 'Logout?')) {
                try {
                    await signOut(auth);
                } catch (error) {
                    console.error('[Main] Logout error:', error);
                }
                window.location.href = 'login.html';
            }
        }
    });
}

// ── Add Admin Links for Super Admin ─────────────────────────
if (isStaffUser && staffSession.role === 'super_admin') {
    const adminNav = document.createElement('div');
    adminNav.style.cssText = 'padding-top:20px;border-top:1px solid rgba(255,255,255,0.2);';
    adminNav.innerHTML = `
        <a id="navBackup" href="#" 
            style="padding:12px 14px;border-radius:8px;color:white;text-decoration:none;display:flex;align-items:center;gap:10px;cursor:pointer;transition:all 0.2s;margin-bottom:8px;">
            <i class="fas fa-database"></i> <span>Backup</span>
        </a>
        <a id="navSubscription" href="#" 
            style="padding:12px 14px;border-radius:8px;color:white;text-decoration:none;display:flex;align-items:center;gap:10px;cursor:pointer;transition:all 0.2s;">
            <i class="fas fa-crown"></i> <span>Abonament</span>
        </a>
    `;
    document.getElementById('navMenu').appendChild(adminNav);
    
    document.getElementById('navBackup').addEventListener('click', (e) => {
        e.preventDefault();
        switchPage('backup');
    });

    document.getElementById('navSubscription').addEventListener('click', (e) => {
        e.preventDefault();
        switchPage('subscription');
    });
}

// ── Add Payment Link for Guests ────────────────────────────
if (!isStaffUser) {
    const settingsNav = document.querySelector('[id="navSettings"]');
    if (settingsNav) {
        const paymentLink = document.createElement('a');
        paymentLink.id = 'navPayments';
        paymentLink.href = '#';
        paymentLink.className = 'nav-link';
        paymentLink.style.cssText = 'padding:12px 14px;border-radius:8px;color:white;text-decoration:none;display:flex;align-items:center;gap:10px;cursor:pointer;transition:all 0.2s;margin-top:8px;';
        paymentLink.innerHTML = '<i class="fas fa-money-bill"></i> <span>Plăți</span>';
        settingsNav.parentElement.insertBefore(paymentLink, settingsNav.nextSibling);

        paymentLink.addEventListener('click', (e) => {
            e.preventDefault();
            switchPage('payments');
        });
    }
}

// ── Modal Handlers ─────────────────────────────────────────
if (document.getElementById('openModalBtn')) {
    document.getElementById('openModalBtn').addEventListener('click', () => {
        selectedCheckInRaw = null;
        selectedCheckOutRaw = null;
        checkInDisplay.textContent = t('choose_date') || 'Selectaţi data';
        checkOutDisplay.textContent = t('choose_date') || 'Selectaţi data';
        populateRoomSelect();
        mainModal.style.display = 'flex';
    });
}

if (document.getElementById('closeModalBtn')) {
    document.getElementById('closeModalBtn').addEventListener('click', () => {
        mainModal.style.display = 'none';
    });
}

window.addEventListener('click', (e) => {
    if (e.target === mainModal) {
        mainModal.style.display = 'none';
    }
});

// ── Apply Language Changes ──────────────────────────────────
window._hestiaApplyLanguage = function() {
    if (navDashboard) navDashboard.innerHTML = `<i class="fas fa-th-large"></i> <span>${t('nav_dashboard')}</span>`;
    if (navReservations) navReservations.innerHTML = `<i class="fas fa-calendar-alt"></i> <span>${isStaffUser ? 'Tasks' : t('nav_reservations')}</span>`;
    if (navCommunication) navCommunication.innerHTML = `<i class="fas fa-comments"></i> <span>${t('nav_communication')}</span>`;
    if (navSettings) navSettings.innerHTML = `<i class="fas fa-cog"></i> <span>${t('nav_settings')}</span>`;
    if (navLogout) navLogout.innerHTML = `<i class="fas fa-sign-out-alt"></i> <span>${t('nav_logout')}</span>`;

    if (document.getElementById('openModalBtn')) {
        document.getElementById('openModalBtn').innerHTML = `<i class="fas fa-plus"></i> <span>${t('btn_new_reservation')}</span>`;
    }

    if (document.getElementById('navPayments')) {
        document.getElementById('navPayments').innerHTML = `<i class="fas fa-money-bill"></i> <span>Plăți</span>`;
    }

    if (document.getElementById('navBackup')) {
        document.getElementById('navBackup').innerHTML = `<i class="fas fa-database"></i> <span>Backup</span>`;
    }

    if (document.getElementById('navSubscription')) {
        document.getElementById('navSubscription').innerHTML = `<i class="fas fa-crown"></i> <span>Abonament</span>`;
    }

    initLanguageDropdown();
    updateActiveLangDisplay();

    const activeNav = document.querySelector('.nav-link.active');
    let page = 'dashboard';
    if (activeNav) {
        const navId = activeNav.id;
        if (navId === 'navDashboard') page = 'dashboard';
        else if (navId === 'navReservations') page = 'reservations';
        else if (navId === 'navCommunication') page = 'communication';
        else if (navId === 'navSettings') page = 'settings';
    }
    
    switchPage(page);
};

// ── Initialization ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    console.log('[Main] DOM loaded, initializing application...');
    
    try {
        if (isStaffUser) {
            // Staff initialization
            console.log('[Main] Initializing as staff user:', staffSession.name);
            await initStaffAuth();
            
            // Initialize notifications for staff
            notificationManager.addToDOM();
            await notificationManager.init();
            setupPushMessaging();
            
            if (languageSelector) languageSelector.style.display = 'block';
            await i18n.init();
            initLanguageDropdown();
            updateActiveLangDisplay();
            
            switchPage('dashboard');
        } else {
            // Guest initialization
            console.log('[Main] Initializing as guest user');
            await initializeApp();
            
            // Load subscription info
            await loadSubscriptionInfo();
            
            // Initialize notifications for guests
            notificationManager.addToDOM();
            await notificationManager.init();
            setupPushMessaging();
            
            if (languageSelector) languageSelector.style.display = 'block';
            initLanguageDropdown();
            updateActiveLangDisplay();
            
            populateRoomSelect();
            switchPage('dashboard');
        }
        
        console.log('[Main] ✅ Application ready');
    } catch (error) {
        console.error('[Main] ❌ Initialization error:', error);
        alert('❌ Eroare inițializare aplicație. Vă rugăm reîncărcați pagina.');
    }
});

// ── Global Functions ────────────────────────────────────────

// New Reservation from Drag
window._openNewReservationFromDrag = (roomNum, checkIn, checkOut) => {
    selectedCheckInRaw  = checkIn;
    selectedCheckOutRaw = checkOut;
    populateRoomSelect();
    if (roomSelect) roomSelect.value = roomNum;
    checkInDisplay.textContent  = formatDateRO(checkIn);
    checkOutDisplay.textContent = formatDateRO(checkOut);
    mainModal.style.display = 'flex';
};

// Open Checkout
window._openCheckout = function(planId, billingCycle = 'monthly') {
    const dynamicContent = document.getElementById('dynamicContent');
    const dashboardSection = document.getElementById('dashboardSection');
    const infoSection = document.getElementById('infoSection');
    
    dashboardSection.style.display = 'none';
    infoSection.style.display = 'block';
    pageTitle.textContent = 'Plată Securizată';
    
    renderCheckoutPage(dynamicContent, planId, billingCycle);
};

// Open Payment History
window._openPaymentHistory = function() {
    const dynamicContent = document.getElementById('dynamicContent');
    const dashboardSection = document.getElementById('dashboardSection');
    const infoSection = document.getElementById('infoSection');
    
    dashboardSection.style.display = 'none';
    infoSection.style.display = 'block';
    pageTitle.textContent = 'Istoric Plăți';
    
    renderPaymentHistory(dynamicContent);
};

// Open Subscription
window._openSubscription = function() {
    switchPage('subscription');
};

// Check Feature Access
window._canAccessFeature = async function(featureName) {
    return await canAccessFeature(featureName);
};

console.log('[Main] ✅ Main module loaded successfully');