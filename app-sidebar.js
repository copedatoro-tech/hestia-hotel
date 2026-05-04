/**
 * app-sidebar.js (v3.3 — Language Dropdown Fix)
 * Dropdown-ul de limbi e randat în body, nu în sidebar → nu mai e tăiat de overflow.
 */

import i18n from './i18n.js';
import { auth, signOut } from './app-core.js';

export function renderSidebar(container, activePage) {
    if (!container) return;

    const T = (key, fallback) => i18n.t(key) || fallback || key;

    const menuItems = [
        { id: 'dashboard',     label: T('nav_dashboard',     'Dashboard'),  icon: 'fa-th-large' },
        { id: 'reservations',  label: T('nav_reservations',  'Rezervări'),  icon: 'fa-calendar-check' },
        { id: 'communication', label: T('nav_communication', 'Comunicare'), icon: 'fa-comments' },
        { id: 'subscriptions', label: T('nav_subscriptions', 'Abonamente'), icon: 'fa-crown' },
        { id: 'settings',      label: T('nav_settings',      'Setări'),     icon: 'fa-cog' },
    ];

    const currentLangObj = i18n.languages.find(l => l.code === i18n.lang) || i18n.languages[0];

    container.innerHTML = `
    <div id="hestiaSidebar">
        <div class="sidebar-header">
            <div class="sidebar-logo-wrapper">
                <img src="hestia-logo.png" alt="H"
                     onerror="this.style.display='none'"
                     style="width:38px;height:38px;object-fit:contain;border-radius:10px;">
            </div>
            <h2 class="sb-text">HESTIA</h2>
            <div class="sidebar-subtitle sb-text">Hotel Management</div>
        </div>

        <nav class="sidebar-menu">
            ${menuItems.map(item => `
                <button class="sb-menu-item ${activePage === item.id ? 'active' : ''}"
                        onclick="window._hestiaRouter('${item.id}')"
                        title="${item.label}">
                    <i class="fas ${item.icon}"></i>
                    <span class="sb-text">${item.label}</span>
                </button>
            `).join('')}
        </nav>

        <div class="sidebar-footer">
            <!-- Buton limbă — dropdown-ul se deschide în body -->
            <div class="sb-lang-container" id="sbLangContainer">
                <button class="sb-lang-btn" id="sbLangBtn" title="${currentLangObj.label}">
                    <span style="font-size:20px;flex-shrink:0;line-height:1;">${currentLangObj.flag}</span>
                    <span class="sb-text" style="font-size:13px;font-weight:600;">${currentLangObj.label}</span>
                    <i class="fas fa-chevron-up sb-text" style="font-size:10px;margin-left:auto;opacity:0.6;"></i>
                </button>
            </div>

            <button class="sb-logout-btn" id="sbLogoutBtn" title="${T('nav_logout', 'Deconectare')}">
                <i class="fas fa-sign-out-alt" style="flex-shrink:0;font-size:16px;"></i>
                <span class="sb-text">${T('nav_logout', 'Deconectare')}</span>
            </button>
        </div>
    </div>`;

    // ── Dropdown limbă — randat în BODY ─────────────────────────────
    // Îl ștergem pe cel vechi dacă există
    const oldDD = document.getElementById('sbLangDropdownBody');
    if (oldDD) oldDD.remove();

    const langDropdown = document.createElement('div');
    langDropdown.id = 'sbLangDropdownBody';
    langDropdown.style.cssText = `
        position: fixed;
        background: white;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.22), 0 2px 8px rgba(0,0,0,0.10);
        border: 1.5px solid #e0eded;
        z-index: 99999;
        display: none;
        flex-direction: column;
        overflow: hidden;
        min-width: 200px;
        max-height: 320px;
        overflow-y: auto;
    `;

    langDropdown.innerHTML = i18n.languages.map(l => `
        <div class="sb-lang-option-body ${l.code === i18n.lang ? 'active' : ''}"
             data-lang="${l.code}"
             style="padding:11px 16px;display:flex;align-items:center;gap:12px;
                    cursor:pointer;font-size:13px;color:#333;
                    border-bottom:1px solid #f5f5f5;transition:background 0.12s;
                    background:${l.code === i18n.lang ? '#e8f5f5' : 'white'};
                    font-weight:${l.code === i18n.lang ? '700' : '400'};
                    color:${l.code === i18n.lang ? '#008080' : '#333'};">
            <span style="font-size:20px;line-height:1;">${l.flag}</span>
            <span>${l.label}</span>
            ${l.code === i18n.lang ? '<i class="fas fa-check" style="margin-left:auto;color:#008080;font-size:11px;"></i>' : ''}
        </div>
    `).join('');

    document.body.appendChild(langDropdown);

    // Hover pe opțiuni
    langDropdown.querySelectorAll('.sb-lang-option-body').forEach(opt => {
        opt.addEventListener('mouseenter', () => {
            if (opt.dataset.lang !== i18n.lang) opt.style.background = '#f0f8f8';
        });
        opt.addEventListener('mouseleave', () => {
            if (opt.dataset.lang !== i18n.lang) opt.style.background = 'white';
        });
        opt.addEventListener('click', async (e) => {
            e.stopPropagation();
            const code = opt.dataset.lang;
            langDropdown.style.display = 'none';
            await i18n.setLang(code);
            renderSidebar(container, activePage);
        });
    });

    // Toggle dropdown
    function positionAndOpenDropdown() {
        const btn = document.getElementById('sbLangBtn');
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const ddHeight = Math.min(i18n.languages.length * 46, 320);
        const spaceAbove = rect.top;
        const openUpward = spaceAbove > ddHeight;

        langDropdown.style.left = (rect.left) + 'px';
        langDropdown.style.width = Math.max(rect.width, 200) + 'px';

        if (openUpward) {
            langDropdown.style.bottom = (window.innerHeight - rect.top + 6) + 'px';
            langDropdown.style.top = 'auto';
        } else {
            langDropdown.style.top = (rect.bottom + 6) + 'px';
            langDropdown.style.bottom = 'auto';
        }

        langDropdown.style.display = 'flex';
    }

    const langBtn = document.getElementById('sbLangBtn');
    if (langBtn) {
        langBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = langDropdown.style.display === 'flex';
            if (isOpen) {
                langDropdown.style.display = 'none';
            } else {
                positionAndOpenDropdown();
            }
        });
    }

    // Închide la click în afară
    const closeOnOutside = (e) => {
        if (!langDropdown.contains(e.target) &&
            e.target !== document.getElementById('sbLangBtn') &&
            !document.getElementById('sbLangBtn')?.contains(e.target)) {
            langDropdown.style.display = 'none';
        }
    };
    document.removeEventListener('click', closeOnOutside);
    document.addEventListener('click', closeOnOutside);

    // Repoziționează la resize/scroll
    window.removeEventListener('resize', positionAndOpenDropdown);
    window.addEventListener('resize', () => {
        if (langDropdown.style.display === 'flex') positionAndOpenDropdown();
    });

    // ── Logout ─────────────────────────────────────────────────────
    const logoutBtn = document.getElementById('sbLogoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            if (confirm(T('logout_confirm', 'Sigur doriți să vă deconectați?'))) {
                try {
                    langDropdown.remove();
                    await signOut(auth);
                    localStorage.removeItem('store');
                    window.location.href = 'login.html';
                } catch (err) {
                    console.error('Eroare logout:', err);
                }
            }
        });
    }
}