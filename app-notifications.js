// ============================================================
// HESTIA HMS — app-notifications.js
// Real-time Notification System
// ============================================================
// IMPORTANT: Nu inițializăm Firebase aici.
// auth și database vin din app-core.js (sursa unică)
// ============================================================

import { auth, database } from './app-core.js';
import {
    ref,
    set,
    get,
    onValue,
    update,
    push,
    query,
    orderByChild,
    limitToLast,
    remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ── Notification Types ──────────────────────────────────────
export const NOTIFICATION_TYPES = {
    'reservation_created':  { icon: 'fa-calendar',          color: '#3498db', title: 'Nouă Rezervare',           priority: 'normal' },
    'reservation_cancelled':{ icon: 'fa-calendar-times',    color: '#c0392b', title: 'Rezervare Anulată',         priority: 'normal' },
    'checkout_pending':     { icon: 'fa-sign-out-alt',      color: '#f39c12', title: 'Check-out în Așteptare',    priority: 'high'   },
    'task_assigned':        { icon: 'fa-tasks',             color: '#9b59b6', title: 'Task Asignat',              priority: 'high'   },
    'task_completed':       { icon: 'fa-check-circle',      color: '#27ae60', title: 'Task Completat',            priority: 'normal' },
    'message_received':     { icon: 'fa-comments',          color: '#008080', title: 'Mesaj Nou',                 priority: 'high'   },
    'payment_received':     { icon: 'fa-money-bill',        color: '#27ae60', title: 'Plată Primită',             priority: 'high'   },
    'system_alert':         { icon: 'fa-exclamation-circle',color: '#e74c3c', title: 'Avertisment Sistem',        priority: 'urgent' },
    'maintenance_request':  { icon: 'fa-wrench',            color: '#34495e', title: 'Cerere Reparație',          priority: 'normal' },
    'service_request':      { icon: 'fa-concierge-bell',    color: '#d4a574', title: 'Cerere Serviciu',           priority: 'normal' }
};

// ── Notification Store ──────────────────────────────────────
let notificationListeners = {};
let notificationCallbacks = [];

// ── Create Notification ────────────────────────────────────
export async function createNotification(data) {
    try {
        const user = auth.currentUser;
        if (!user) {
            console.warn('[Notifications] No authenticated user');
            return { success: false, message: 'Niciun utilizator autentificat' };
        }

        const notificationData = {
            id: Date.now(),
            type: data.type || 'system_alert',
            title: data.title || NOTIFICATION_TYPES[data.type]?.title || 'Notificare',
            message: data.message,
            data: data.data || {},
            priority: data.priority || NOTIFICATION_TYPES[data.type]?.priority || 'normal',
            targetUser: data.targetUser || user.uid,
            targetDept: data.targetDept || null,
            createdAt: new Date().toISOString(),
            read: false,
            readAt: null,
            actionUrl: data.actionUrl || null,
            icon: NOTIFICATION_TYPES[data.type]?.icon || 'fa-bell',
            color: NOTIFICATION_TYPES[data.type]?.color || '#008080'
        };

        const notifRef = ref(database, `notifications/${notificationData.targetUser}/${notificationData.id}`);
        await set(notifRef, notificationData);

        notificationCallbacks.forEach(cb => cb(notificationData));

        console.log('[Notifications] ✅ Notification created:', notificationData.id);
        return { success: true, message: 'Notificare creată', notification: notificationData };

    } catch (error) {
        console.error('[Notifications] ❌ Error creating notification:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Get Notifications ──────────────────────────────────────
export async function getNotifications(userId = null, limit = 20) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return [];

        const notifsRef = query(
            ref(database, `notifications/${targetUserId}`),
            orderByChild('createdAt'),
            limitToLast(limit)
        );

        const snapshot = await get(notifsRef);
        if (!snapshot.exists()) return [];

        const notifications = [];
        snapshot.forEach(child => notifications.push(child.val()));
        return notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    } catch (error) {
        console.error('[Notifications] Error getting notifications:', error);
        return [];
    }
}

// ── Get Unread Count ────────────────────────────────────────
export async function getUnreadCount(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return 0;
        const notifications = await getNotifications(targetUserId, 100);
        return notifications.filter(n => !n.read).length;
    } catch (error) {
        console.error('[Notifications] Error getting unread count:', error);
        return 0;
    }
}

// ── Mark as Read ──────────────────────────────────────────
export async function markNotificationAsRead(userId, notificationId) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false };

        await update(ref(database, `notifications/${targetUserId}/${notificationId}`), {
            read: true,
            readAt: new Date().toISOString()
        });
        return { success: true };
    } catch (error) {
        console.error('[Notifications] Error marking as read:', error);
        return { success: false, error: error.message };
    }
}

// ── Mark All as Read ──────────────────────────────────────
export async function markAllAsRead(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false };

        const notifications = await getNotifications(targetUserId, 100);
        for (const notif of notifications) {
            if (!notif.read) await markNotificationAsRead(targetUserId, notif.id);
        }

        return { success: true, message: 'Toate notificările marcate ca citite' };
    } catch (error) {
        console.error('[Notifications] Error marking all as read:', error);
        return { success: false, error: error.message };
    }
}

// ── Delete Notification ────────────────────────────────────
export async function deleteNotification(userId, notificationId) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return { success: false };

        await remove(ref(database, `notifications/${targetUserId}/${notificationId}`));
        return { success: true };
    } catch (error) {
        console.error('[Notifications] Error deleting notification:', error);
        return { success: false, error: error.message };
    }
}

// ── Clear Old Notifications ────────────────────────────────
export async function clearOldNotifications(daysOld = 30) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false };

        const notifications = await getNotifications(user.uid, 1000);
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysOld);

        let deletedCount = 0;
        for (const notif of notifications) {
            if (new Date(notif.createdAt) < cutoffDate) {
                await deleteNotification(user.uid, notif.id);
                deletedCount++;
            }
        }

        return { success: true, message: `${deletedCount} notificări vechi șterse`, deletedCount };
    } catch (error) {
        console.error('[Notifications] Error clearing old notifications:', error);
        return { success: false, error: error.message };
    }
}

// ── Listen to Notifications (Real-time) ────────────────────
export function listenToNotifications(userId = null, callback) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (!targetUserId) return;

        const unsubscribe = onValue(ref(database, `notifications/${targetUserId}`), (snapshot) => {
            const notifications = [];
            if (snapshot.exists()) {
                snapshot.forEach(child => notifications.push(child.val()));
            }
            notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            callback?.(notifications);
        });

        notificationListeners[targetUserId] = unsubscribe;
        return unsubscribe;
    } catch (error) {
        console.error('[Notifications] Error listening to notifications:', error);
        return null;
    }
}

// ── Stop Listening ────────────────────────────────────────
export function stopListeningToNotifications(userId = null) {
    try {
        const user = auth.currentUser;
        const targetUserId = userId || user?.uid;
        if (notificationListeners[targetUserId]) {
            notificationListeners[targetUserId]();
            delete notificationListeners[targetUserId];
        }
    } catch (error) {
        console.error('[Notifications] Error stopping listener:', error);
    }
}

// ── Register Notification Callback ─────────────────────────
export function onNotificationCreated(callback) {
    notificationCallbacks.push(callback);
    return () => {
        notificationCallbacks = notificationCallbacks.filter(cb => cb !== callback);
    };
}

// ── Send Bulk Notifications ────────────────────────────────
export async function sendBulkNotification(userIds, notificationData) {
    try {
        const results = [];
        for (const userId of userIds) {
            const result = await createNotification({ ...notificationData, targetUser: userId });
            results.push({ userId, ...result });
        }
        return { success: true, message: 'Notificări trimise cu succes', results };
    } catch (error) {
        console.error('[Notifications] Error sending bulk notification:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Send Notification to Department ────────────────────────
export async function sendDepartmentNotification(deptId, notificationData) {
    try {
        const staffConfig = JSON.parse(localStorage.getItem('staffConfig') || '{}');
        const deptStaff = (staffConfig.staff || []).filter(s => s.dept === deptId && s.active);
        const userIds = deptStaff.map(s => s.id.toString());

        if (userIds.length === 0) return { success: false, message: 'Niciun utilizator în departament' };

        return await sendBulkNotification(userIds, { ...notificationData, targetDept: deptId });
    } catch (error) {
        console.error('[Notifications] Error sending department notification:', error);
        return { success: false, message: `Eroare: ${error.message}` };
    }
}

// ── Desktop Notification ───────────────────────────────────
export function showDesktopNotification(title, options = {}) {
    try {
        if ('Notification' in window && Notification.permission === 'granted') {
            const notif = new Notification(title, {
                icon: options.icon || '',
                body: options.body || '',
                tag: options.tag || 'hestia-notification',
                requireInteraction: options.requireInteraction || false,
                ...options
            });
            if (options.onClick) notif.onclick = options.onClick;
            return notif;
        }
    } catch (error) {
        console.error('[Notifications] Error showing desktop notification:', error);
    }
}

export async function requestPushPermission() {
    if (!('Notification' in window)) return { success: false, message: 'Browserul nu suportă notificări' };
    if (Notification.permission === 'granted') return { success: true, message: 'Notificări activate' };
    if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') return { success: true, message: 'Notificări activate' };
    }
    return { success: false, message: 'Permisiune refuzată' };
}

// ── Helper Notifications ───────────────────────────────────
export async function notifyReservationCreated(reservationData) {
    return await createNotification({
        type: 'reservation_created',
        title: 'Nouă Rezervare',
        message: `${reservationData.guestName} a efectuat o rezervare pentru camera ${reservationData.roomNum}`,
        data: reservationData,
        priority: 'high',
        actionUrl: '/reservations'
    });
}

export async function notifyCheckoutPending(roomNum) {
    return await createNotification({
        type: 'checkout_pending',
        title: 'Check-out în Așteptare',
        message: `Camera ${roomNum} este gată pentru check-out`,
        data: { roomNum },
        priority: 'high',
        actionUrl: '/checkout'
    });
}

export async function notifyTaskAssigned(taskData) {
    return await createNotification({
        type: 'task_assigned',
        title: 'Task Nou Asignat',
        message: taskData.title,
        data: taskData,
        priority: 'high',
        actionUrl: '/tasks'
    });
}

export async function notifyMessageReceived(messageData) {
    return await createNotification({
        type: 'message_received',
        title: 'Mesaj Nou',
        message: `${messageData.senderName}: ${messageData.message.substring(0, 50)}...`,
        data: messageData,
        priority: 'high',
        actionUrl: '/messages'
    });
}

export async function notifyPaymentReceived(paymentData) {
    return await createNotification({
        type: 'payment_received',
        title: 'Plată Primită',
        message: `${paymentData.amount} RON pentru camera ${paymentData.roomNum}`,
        data: paymentData,
        priority: 'high'
    });
}

console.log('[Notifications] ✅ Module loaded successfully');