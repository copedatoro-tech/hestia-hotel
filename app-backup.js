// ============================================================
// HESTIA HMS — app-backup.js
// Backup & Recovery System
// ============================================================
// IMPORTANT: Nu inițializăm Firebase aici.
// auth și database vin din app-core.js (sursa unică)
// ============================================================

import { auth, database } from './app-core.js';
import { 
    ref, 
    set, 
    get,
    remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ── Backup Configuration ────────────────────────────────────
const BACKUP_CONFIG = {
    autoBackupEnabled: true,
    autoBackupInterval: 3600000, // 1 oră
    maxBackups: 10,
    lastBackupTime: null,
    backupSize: 0
};

// ── Date salvate la backup ──────────────────────────────────
const BACKUP_KEYS = [
    'store',
    'staffConfig',
    'staffMessages',
    'staffTasks',
    'staffCheckouts',
    'staffPayments',
    'staffSession',
    'appSettings',
    'subscriptionData',
    'paymentHistory'
];

// ── Initialize Backup System ────────────────────────────────
export async function initBackupSystem() {
    console.log('[Backup] Initializing backup system...');
    const config = JSON.parse(localStorage.getItem('backupConfig') || '{}');
    Object.assign(BACKUP_CONFIG, config);
    if (BACKUP_CONFIG.autoBackupEnabled) {
        startAutoBackup();
    }
    console.log('[Backup] System initialized');
}

// ── Auto Backup Timer ──────────────────────────────────────
let autoBackupInterval = null;

export function startAutoBackup() {
    if (autoBackupInterval) clearInterval(autoBackupInterval);
    autoBackupInterval = setInterval(() => {
        console.log('[Backup] Auto-backup triggered');
        performBackup('auto');
    }, BACKUP_CONFIG.autoBackupInterval);
}

export function stopAutoBackup() {
    if (autoBackupInterval) {
        clearInterval(autoBackupInterval);
        autoBackupInterval = null;
        console.log('[Backup] Auto-backup stopped');
    }
}

// ── Perform Backup ─────────────────────────────────────────
export async function performBackup(type = 'manual') {
    try {
        const user = auth.currentUser;
        if (!user) {
            console.warn('[Backup] No authenticated user');
            return { success: false, message: 'Niciun utilizator autentificat' };
        }

        console.log(`[Backup] Starting ${type} backup...`);

        const backupData = {
            timestamp: new Date().toISOString(),
            type: type,
            userId: user.uid,
            userEmail: user.email,
            data: {}
        };

        BACKUP_KEYS.forEach(key => {
            const value = localStorage.getItem(key);
            if (value) {
                try { backupData.data[key] = JSON.parse(value); } catch(e) {}
            }
        });

        const backupSize = JSON.stringify(backupData).length;
        backupData.size = backupSize;

        console.log(`[Backup] Backup size: ${(backupSize / 1024).toFixed(2)} KB`);

        const backupRef = ref(database, `backups/${user.uid}/${Date.now()}`);
        await set(backupRef, backupData);

        const metadataRef = ref(database, `backups/${user.uid}/metadata`);
        await set(metadataRef, {
            lastBackup: new Date().toISOString(),
            lastBackupType: type,
            backupSize: backupSize,
            backupCount: await getBackupCount(user.uid)
        });

        BACKUP_CONFIG.lastBackupTime = new Date().toISOString();
        BACKUP_CONFIG.backupSize = backupSize;
        saveBackupConfig();

        await cleanupOldBackups(user.uid);

        console.log('[Backup] ✅ Backup completed successfully');
        return {
            success: true,
            message: 'Backup efectuat cu succes!',
            timestamp: backupData.timestamp,
            size: (backupSize / 1024).toFixed(2)
        };

    } catch (error) {
        console.error('[Backup] ❌ Backup failed:', error);
        return { success: false, message: `Eroare backup: ${error.message}` };
    }
}

// ── Get Backup List ────────────────────────────────────────
export async function getBackupList() {
    try {
        const user = auth.currentUser;
        if (!user) return [];

        const snapshot = await get(ref(database, `backups/${user.uid}`));
        if (!snapshot.exists()) return [];

        const data = snapshot.val();
        const backups = [];

        for (const [key, backup] of Object.entries(data)) {
            if (key !== 'metadata' && backup.timestamp) {
                backups.push({
                    id: key,
                    timestamp: backup.timestamp,
                    type: backup.type || 'manual',
                    size: backup.size || 0,
                    dataKeys: backup.data ? Object.keys(backup.data) : []
                });
            }
        }

        return backups.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    } catch (error) {
        console.error('[Backup] Error getting backup list:', error);
        return [];
    }
}

// ── Restore Backup ────────────────────────────────────────
export async function restoreBackup(backupId) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false, message: 'Niciun utilizator autentificat' };

        const snapshot = await get(ref(database, `backups/${user.uid}/${backupId}`));
        if (!snapshot.exists()) return { success: false, message: 'Backup nu a fost găsit' };

        const backupData = snapshot.val();
        for (const [key, value] of Object.entries(backupData.data || {})) {
            localStorage.setItem(key, JSON.stringify(value));
        }

        console.log('[Backup] ✅ Restore completed');
        setTimeout(() => location.reload(), 1000);

        return {
            success: true,
            message: 'Backup restaurat cu succes! Se reîncarcă aplicația...',
            timestamp: backupData.timestamp
        };

    } catch (error) {
        console.error('[Backup] Error restoring backup:', error);
        return { success: false, message: `Eroare restaurare: ${error.message}` };
    }
}

// ── Delete Backup ──────────────────────────────────────────
export async function deleteBackup(backupId) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false, message: 'Niciun utilizator autentificat' };

        await remove(ref(database, `backups/${user.uid}/${backupId}`));
        console.log('[Backup] Backup deleted:', backupId);
        return { success: true, message: 'Backup șters cu succes' };

    } catch (error) {
        console.error('[Backup] Error deleting backup:', error);
        return { success: false, message: `Eroare ștergere: ${error.message}` };
    }
}

// ── Get Backup Count ────────────────────────────────────────
async function getBackupCount(userId) {
    try {
        const snapshot = await get(ref(database, `backups/${userId}`));
        if (!snapshot.exists()) return 0;
        return Object.keys(snapshot.val()).filter(k => k !== 'metadata').length;
    } catch (error) {
        return 0;
    }
}

// ── Cleanup Old Backups ────────────────────────────────────
async function cleanupOldBackups(userId) {
    try {
        const backups = await getBackupList();
        if (backups.length > BACKUP_CONFIG.maxBackups) {
            const toDelete = backups.slice(BACKUP_CONFIG.maxBackups);
            for (const backup of toDelete) {
                await deleteBackup(backup.id);
            }
        }
    } catch (error) {
        console.error('[Backup] Error cleaning up old backups:', error);
    }
}

// ── Export Backup (descărcare locală) ─────────────────────
export async function exportBackupLocal(backupId) {
    try {
        const user = auth.currentUser;
        if (!user) return { success: false, message: 'Niciun utilizator autentificat' };

        const snapshot = await get(ref(database, `backups/${user.uid}/${backupId}`));
        if (!snapshot.exists()) return { success: false, message: 'Backup nu a fost găsit' };

        const backupData = snapshot.val();
        const dataStr = JSON.stringify(backupData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `hestia-backup-${new Date(backupData.timestamp).toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        return { success: true, message: 'Backup descărcat cu succes' };

    } catch (error) {
        console.error('[Backup] Error exporting backup:', error);
        return { success: false, message: `Eroare descărcare: ${error.message}` };
    }
}

// ── Import Backup (upload local) ──────────────────────────
export async function importBackupLocal(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const backupData = JSON.parse(e.target.result);

                if (!backupData.data || !backupData.timestamp) {
                    return resolve({ success: false, message: 'Format fișier invalid' });
                }

                for (const [key, value] of Object.entries(backupData.data)) {
                    localStorage.setItem(key, JSON.stringify(value));
                }

                const user = auth.currentUser;
                if (user) {
                    const importedBackup = {
                        ...backupData,
                        userId: user.uid,
                        importedAt: new Date().toISOString()
                    };
                    await set(ref(database, `backups/${user.uid}/${Date.now()}`), importedBackup);
                }

                resolve({ success: true, message: 'Backup importat cu succes! Se reîncarcă aplicația...' });
                setTimeout(() => location.reload(), 1000);

            } catch (error) {
                resolve({ success: false, message: `Eroare import: ${error.message}` });
            }
        };

        reader.readAsText(file);
    });
}

// ── Get Backup Stats ────────────────────────────────────────
export async function getBackupStats() {
    try {
        const backups = await getBackupList();
        const totalSize = backups.reduce((sum, b) => sum + (b.size || 0), 0);
        return {
            backupCount: backups.length,
            totalSize: (totalSize / 1024).toFixed(2),
            lastBackup: BACKUP_CONFIG.lastBackupTime,
            oldestBackup: backups.length > 0 ? backups[backups.length - 1].timestamp : null
        };
    } catch (error) {
        console.error('[Backup] Error getting stats:', error);
        return null;
    }
}

// ── Save / Update / Get Backup Config ─────────────────────
function saveBackupConfig() {
    localStorage.setItem('backupConfig', JSON.stringify(BACKUP_CONFIG));
}

export function updateBackupConfig(updates) {
    Object.assign(BACKUP_CONFIG, updates);
    saveBackupConfig();
    if (updates.autoBackupEnabled) startAutoBackup();
    else stopAutoBackup();
    return BACKUP_CONFIG;
}

export function getBackupConfig() {
    return { ...BACKUP_CONFIG };
}