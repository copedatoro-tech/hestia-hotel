// ============================================================
// HESTIA HMS — app-notifications-ui.js
// Notification Management UI
// ============================================================

import {
    getNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllAsRead,
    deleteNotification,
    clearOldNotifications,
    listenToNotifications,
    stopListeningToNotifications,
    createNotification,
    requestPushPermission,
    NOTIFICATION_TYPES
} from './app-notifications.js';

import { getCurrentSession } from './app-staff-auth.js';
import { auth } from './app-core.js';

// ── Notification UI Manager ────────────────────────────────
export class NotificationManager {
    constructor() {
        this.unreadCount = 0;
        this.notifications = [];
        this.listener = null;
        this.isOpen = false;
    }

    // Initialize
    async init() {
        const user = auth.currentUser;
        if (!user) return;

        console.log('[NotificationUI] Initializing...');

        // Request push permission
        await requestPushPermission();

        // Load initial notifications
        await this.loadNotifications();

        // Setup real-time listener
        this.setupListener();

        // Update unread count
        await this.updateUnreadCount();

        console.log('[NotificationUI] ✅ Initialized');
    }

    // Load notifications
    async loadNotifications() {
        const user = auth.currentUser;
        if (!user) return;

        this.notifications = await getNotifications(user.uid, 20);
    }

    // Setup real-time listener
    setupListener() {
        const user = auth.currentUser;
        if (!user) return;

        this.listener = listenToNotifications(user.uid, (notifications) => {
            this.notifications = notifications;
            this.updateUnreadCount();
            this.updateUI();
        });
    }

    // Stop listener
    stopListener() {
        if (this.listener) {
            stopListeningToNotifications();
        }
    }

    // Update unread count
    async updateUnreadCount() {
        const user = auth.currentUser;
        if (!user) return;

        this.unreadCount = await getUnreadCount(user.uid);
        this.updateBadge();
    }

    // Update badge
    updateBadge() {
        const badge = document.getElementById('notificationBadge');
        if (!badge) return;

        if (this.unreadCount > 0) {
            badge.textContent = this.unreadCount > 99 ? '99+' : this.unreadCount;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }

    // Render notification panel
    render() {
        const panel = document.getElementById('notificationPanel');
        if (!panel) return;

        let html = `
            <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:0;max-width:400px;width:100%;max-height:500px;display:flex;flex-direction:column;box-shadow:0 10px 30px rgba(0,0,0,0.2);">
                <!-- Header -->
                <div style="padding:16px;border-bottom:2px solid #e0e0e0;display:flex;justify-content:space-between;align-items:center;background:#f9f9f9;border-radius:10px 10px 0 0;">
                    <h3 style="color:#008080;margin:0;font-size:16px;">
                        <i class="fas fa-bell"></i> Notificări (${this.notifications.length})
                    </h3>
                    <div style="display:flex;gap:8px;">
                        ${this.unreadCount > 0 ? `
                            <button id="markAllReadBtn" class="notif-action-btn" title="Marchează ca citit"
                                style="background:none;border:none;color:#008080;cursor:pointer;font-size:14px;padding:6px;border-radius:4px;transition:all 0.2s;">
                                <i class="fas fa-check-double"></i>
                            </button>
                        ` : ''}
                        <button id="closeNotificationPanel" class="notif-action-btn" title="Închide"
                            style="background:none;border:none;color:#888;cursor:pointer;font-size:18px;padding:6px;border-radius:4px;transition:all 0.2s;">
                            &times;
                        </button>
                    </div>
                </div>

                <!-- Notifications List -->
                <div id="notificationsList" style="flex:1;overflow-y:auto;padding:0;">
                    ${this.notifications.length === 0 ? `
                        <div style="padding:40px 20px;text-align:center;color:#bbb;">
                            <i class="fas fa-inbox" style="font-size:40px;display:block;margin-bottom:10px;"></i>
                            <p>Niciun notificare</p>
                        </div>
                    ` : `
                        ${this.notifications.map((notif, idx) => this.renderNotification(notif, idx)).join('')}
                    `}
                </div>

                <!-- Footer -->
                <div style="padding:12px;border-top:2px solid #e0e0e0;display:flex;gap:8px;background:#f9f9f9;border-radius:0 0 10px 10px;">
                    <button id="clearOldBtn" style="flex:1;padding:8px;background:#ccc;color:#333;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;">
                        <i class="fas fa-trash"></i> Șterge Vechi
                    </button>
                    <button id="settingsBtn" style="flex:1;padding:8px;background:#3498db;color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;">
                        <i class="fas fa-sliders-h"></i> Setări
                    </button>
                </div>
            </div>
        `;

        panel.innerHTML = html;

        // Attach event listeners
        document.getElementById('closeNotificationPanel')?.addEventListener('click', () => this.closePanel());
        document.getElementById('markAllReadBtn')?.addEventListener('click', () => this.handleMarkAllRead());
        document.getElementById('clearOldBtn')?.addEventListener('click', () => this.handleClearOld());
        document.getElementById('settingsBtn')?.addEventListener('click', () => this.openSettings());

        // Notification click handlers
        document.querySelectorAll('.notification-item').forEach(item => {
            item.addEventListener('click', () => {
                const notifId = item.getAttribute('data-id');
                this.handleNotificationClick(notifId);
            });
        });
    }

    // Render single notification
    renderNotification(notif, idx) {
        const notifType = NOTIFICATION_TYPES[notif.type];
        const date = new Date(notif.createdAt);
        const timeStr = date.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString('ro-RO');
        const isToday = date.toDateString() === new Date().toDateString();
        const displayTime = isToday ? timeStr : dateStr;

        return `
            <div class="notification-item" data-id="${notif.id}" 
                style="padding:12px;border-bottom:1px solid #eee;cursor:pointer;transition:all 0.2s;background:${notif.read ? '#fff' : '#f0f8f8'};display:flex;gap:12px;align-items:flex-start;">
                
                <!-- Icon -->
                <div style="min-width:40px;width:40px;height:40px;border-radius:50%;background:${notifType?.color || '#008080'}22;color:${notifType?.color || '#008080'};display:flex;align-items:center;justify-content:center;font-size:16px;">
                    <i class="fas ${notifType?.icon || 'fa-bell'}"></i>
                </div>

                <!-- Content -->
                <div style="flex:1;min-width:0;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px;">
                        <strong style="color:${notif.read ? '#888' : '#008080'};font-size:13px;display:block;">
                            ${notif.title}
                        </strong>
                        <small style="color:#bbb;font-size:11px;white-space:nowrap;margin-left:8px;">
                            ${displayTime}
                        </small>
                    </div>
                    <p style="margin:0;color:#666;font-size:12px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                        ${notif.message}
                    </p>
                    ${!notif.read ? `
                        <div style="margin-top:8px;display:flex;gap:6px;">
                            <button class="mark-read-btn" data-id="${notif.id}" 
                                style="background:#008080;color:white;border:none;border-radius:4px;padding:4px 8px;cursor:pointer;font-size:11px;font-weight:bold;">
                                Citit
                            </button>
                            <button class="delete-btn" data-id="${notif.id}" 
                                style="background:#c0392b;color:white;border:none;border-radius:4px;padding:4px 8px;cursor:pointer;font-size:11px;font-weight:bold;">
                                Șterge
                            </button>
                        </div>
                    ` : ''}
                </div>

                <!-- Priority Badge -->
                ${notif.priority === 'urgent' ? `
                    <div style="background:#c0392b;color:white;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;white-space:nowrap;">
                        🔴 URGENT
                    </div>
                ` : notif.priority === 'high' ? `
                    <div style="background:#f39c12;color:white;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;white-space:nowrap;">
                        ⚠️ HIGH
                    </div>
                ` : ''}
            </div>
        `;
    }

    // Handle notification click
    async handleNotificationClick(notifId) {
        const user = auth.currentUser;
        if (!user) return;

        await markNotificationAsRead(user.uid, notifId);
        await this.updateUnreadCount();
        this.updateUI();
    }

    // Handle mark all as read
    async handleMarkAllRead() {
        const user = auth.currentUser;
        if (!user) return;

        const result = await markAllAsRead(user.uid);
        if (result.success) {
            await this.loadNotifications();
            await this.updateUnreadCount();
            this.updateUI();
        }
    }

    // Handle clear old notifications
    async handleClearOld() {
        if (confirm('Sigur doriți să ștergeți notificările mai vechi de 30 de zile?')) {
            const result = await clearOldNotifications(30);
            alert(result.message);
            
            await this.loadNotifications();
            await this.updateUnreadCount();
            this.updateUI();
        }
    }

    // Open settings modal
    openSettings() {
        const modal = document.createElement('div');
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';

        modal.innerHTML = `
            <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;">
                <h2 style="color:#008080;margin-bottom:20px;">
                    <i class="fas fa-bell-slash"></i> Setări Notificări
                </h2>

                <div style="margin-bottom:20px;">
                    <label style="display:flex;align-items:center;gap:10px;cursor:pointer;margin-bottom:12px;">
                        <input type="checkbox" id="enableDesktopNotif" checked
                            style="width:18px;height:18px;">
                        <span style="color:#008080;font-weight:bold;">Activează Notificări Desktop</span>
                    </label>

                    <label style="display:flex;align-items:center;gap:10px;cursor:pointer;margin-bottom:12px;">
                        <input type="checkbox" id="enableSoundNotif" checked
                            style="width:18px;height:18px;">
                        <span style="color:#008080;font-weight:bold;">Sunet Notificare</span>
                    </label>

                    <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
                        <input type="checkbox" id="enableUrgentOnly" 
                            style="width:18px;height:18px;">
                        <span style="color:#008080;font-weight:bold;">Doar Notificări Urgente</span>
                    </label>
                </div>

                <div style="display:flex;gap:10px;">
                    <button id="saveSettingsBtn" style="flex:1;padding:12px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        <i class="fas fa-save"></i> Salvează
                    </button>
                    <button onclick="this.closest('div').parentElement.remove();" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        Anulează
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        document.getElementById('saveSettingsBtn').addEventListener('click', () => {
            localStorage.setItem('notificationSettings', JSON.stringify({
                enableDesktop: document.getElementById('enableDesktopNotif').checked,
                enableSound: document.getElementById('enableSoundNotif').checked,
                enableUrgentOnly: document.getElementById('enableUrgentOnly').checked
            }));

            alert('✅ Setări salvate');
            modal.remove();
        });
    }

    // Update UI
    updateUI() {
        this.render();
        this.updateBadge();
    }

    // Open panel
    openPanel() {
        const panel = document.getElementById('notificationPanel');
        if (panel) {
            panel.style.display = 'flex';
            this.isOpen = true;
            this.render();
        }
    }

    // Close panel
    closePanel() {
        const panel = document.getElementById('notificationPanel');
        if (panel) {
            panel.style.display = 'none';
            this.isOpen = false;
        }
    }

    // Toggle panel
    togglePanel() {
        if (this.isOpen) {
            this.closePanel();
        } else {
            this.openPanel();
        }
    }

    // Add to UI
    addToDOM() {
        // Add notification button to header
        const header = document.getElementById('header');
        if (!header) return;

        const notifHTML = `
            <button id="notificationBtn" style="position:relative;background:none;border:none;font-size:24px;color:#008080;cursor:pointer;padding:8px;border-radius:8px;transition:all 0.2s;">
                <i class="fas fa-bell"></i>
                <div id="notificationBadge" style="position:absolute;top:0;right:0;background:#c0392b;color:white;border-radius:50%;width:24px;height:24px;display:none;flex-direction:column;align-items:center;justify-content:center;font-size:11px;font-weight:bold;"></div>
            </button>
        `;

        // Insert before last element
        header.insertAdjacentHTML('afterbegin', notifHTML);

        // Add notification panel
        const app = document.getElementById('app');
        if (app) {
            const panelHTML = `
                <div id="notificationPanel" style="position:fixed;bottom:20px;right:20px;z-index:1000;display:none;"></div>
            `;
            app.insertAdjacentHTML('beforeend', panelHTML);
        }

        // Setup button click
        document.getElementById('notificationBtn')?.addEventListener('click', () => this.togglePanel());
    }

    // Destroy
    destroy() {
        this.stopListener();
        document.getElementById('notificationBtn')?.remove();
        document.getElementById('notificationPanel')?.remove();
    }
}

// ── Export instance
export const notificationManager = new NotificationManager();