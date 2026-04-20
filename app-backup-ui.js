// ============================================================
// HESTIA HMS — app-backup-ui.js
// Backup Management Interface
// ============================================================

import {
    performBackup,
    getBackupList,
    restoreBackup,
    deleteBackup,
    exportBackupLocal,
    importBackupLocal,
    getBackupStats,
    getBackupConfig,
    updateBackupConfig
} from './app-backup.js';

import { getCurrentSession } from './app-staff-auth.js';
import { hasPermission } from './app-permissions.js';

// ── Entry Point ─────────────────────────────────────────────
export async function renderBackupManagement(dynamicContent) {
    const session = getCurrentSession();
    
    // Check permission - only super admin or management
    if (session && session.role !== 'super_admin' && session.dept !== 'management') {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Doar Super Admin și Management pot accesa Backup System.</p>
            </div>`;
        return;
    }

    let html = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-database"></i> Backup & Recovery System
            </h2>
            <p style="color:#666;font-size:14px;">Gestionați copiile de rezervă ale datelor hotelului</p>
        </div>

        <!-- Stats Cards -->
        <div id="statsCards" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px;"></div>

        <!-- Actions -->
        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;margin-bottom:24px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-cogs"></i> Acțiuni
            </h3>
            <div style="display:flex;gap:12px;flex-wrap:wrap;">
                <button id="manualBackupBtn" class="btn-primary" style="padding:10px 16px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-save"></i> Backup Manual
                </button>
                <button id="refreshListBtn" class="btn-primary" style="padding:10px 16px;background:#3498db;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-sync"></i> Refresh
                </button>
                <button id="settingsBtn" class="btn-primary" style="padding:10px 16px;background:#f39c12;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-sliders-h"></i> Setări
                </button>
                <button id="importBtn" class="btn-primary" style="padding:10px 16px;background:#9b59b6;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-upload"></i> Importă
                </button>
            </div>
        </div>

        <!-- Backup List -->
        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-history"></i> Istoric Backup-uri
            </h3>
            <div id="backupList" style="display:flex;flex-direction:column;gap:12px;"></div>
        </div>

        <!-- Hidden File Input -->
        <input type="file" id="importFileInput" accept=".json" style="display:none;">
    `;

    dynamicContent.innerHTML = html;

    // Load data
    await loadBackupStats();
    await loadBackupList();

    // Setup event listeners
    setupBackupListeners();
}

// ── Load Backup Stats ──────────────────────────────────────
async function loadBackupStats() {
    const stats = await getBackupStats();
    if (!stats) return;

    const statsHtml = `
        <div style="background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
            <small style="opacity:0.8;display:block;margin-bottom:6px;">Backup-uri Salvate</small>
            <h2 style="margin:0;font-size:32px;font-weight:bold;">${stats.backupCount}</h2>
        </div>

        <div style="background:linear-gradient(135deg,#3498db 0%,#2980b9 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
            <small style="opacity:0.8;display:block;margin-bottom:6px;">Dimensiune Totală</small>
            <h2 style="margin:0;font-size:32px;font-weight:bold;">${stats.totalSize} KB</h2>
        </div>

        <div style="background:linear-gradient(135deg,#f39c12 0%,#e67e22 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
            <small style="opacity:0.8;display:block;margin-bottom:6px;">Ultimul Backup</small>
            <h2 style="margin:0;font-size:14px;font-weight:bold;">${stats.lastBackup ? new Date(stats.lastBackup).toLocaleDateString('ro-RO') : 'N/A'}</h2>
        </div>

        <div style="background:linear-gradient(135deg,#9b59b6 0%,#8e44ad 100%);color:white;border-radius:12px;padding:20px;box-shadow:0 5px 15px rgba(0,0,0,0.1);">
            <small style="opacity:0.8;display:block;margin-bottom:6px;">Cel Mai Vechi</small>
            <h2 style="margin:0;font-size:14px;font-weight:bold;">${stats.oldestBackup ? new Date(stats.oldestBackup).toLocaleDateString('ro-RO') : 'N/A'}</h2>
        </div>
    `;

    const statsContainer = document.getElementById('statsCards');
    if (statsContainer) statsContainer.innerHTML = statsHtml;
}

// ── Load Backup List ────────────────────────────────────────
async function loadBackupList() {
    const backups = await getBackupList();
    const listContainer = document.getElementById('backupList');

    if (!listContainer) return;

    if (backups.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align:center;padding:40px;color:#bbb;background:#f9f9f9;border-radius:12px;">
                <i class="fas fa-inbox" style="font-size:40px;display:block;margin-bottom:10px;"></i>
                <p>Niciun backup salvat.</p>
            </div>`;
        return;
    }

    listContainer.innerHTML = backups.map((backup, idx) => {
        const date = new Date(backup.timestamp);
        const dateStr = date.toLocaleDateString('ro-RO');
        const timeStr = date.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
        const sizeKB = (backup.size / 1024).toFixed(2);

        const typeColor = backup.type === 'auto' ? '#3498db' : '#f39c12';
        const typeBg = backup.type === 'auto' ? '#d1ecf1' : '#fff3cd';

        return `
            <div style="background:#f9f9f9;border-left:4px solid ${typeColor};border-radius:8px;padding:14px;display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <strong style="display:block;color:#008080;margin-bottom:4px;">
                        <i class="fas fa-database"></i> ${dateStr} - ${timeStr}
                    </strong>
                    <small style="color:#888;display:block;margin-bottom:6px;">
                        Tip: <span style="background:${typeBg};color:${typeColor};padding:2px 6px;border-radius:4px;font-weight:bold;font-size:11px;">${backup.type === 'auto' ? 'Automat' : 'Manual'}</span>
                        | Dimensiune: ${sizeKB} KB | Articole: ${backup.dataKeys.length}
                    </small>
                </div>
                <div style="display:flex;gap:6px;">
                    <button class="restore-backup-btn" data-id="${backup.id}" title="Restaurează"
                        style="background:#27ae60;color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer;font-size:12px;font-weight:bold;">
                        <i class="fas fa-undo"></i>
                    </button>
                    <button class="export-backup-btn" data-id="${backup.id}" title="Descarcă"
                        style="background:#3498db;color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer;font-size:12px;font-weight:bold;">
                        <i class="fas fa-download"></i>
                    </button>
                    <button class="delete-backup-btn" data-id="${backup.id}" title="Șterge"
                        style="background:#c0392b;color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer;font-size:12px;font-weight:bold;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    // Add event listeners
    document.querySelectorAll('.restore-backup-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const backupId = btn.getAttribute('data-id');
            if (confirm('⚠️ Aceasta va restaura TOȚI datele din backup. Continuaţi?')) {
                const result = await restoreBackup(backupId);
                alert(result.message);
            }
        });
    });

    document.querySelectorAll('.export-backup-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const backupId = btn.getAttribute('data-id');
            const result = await exportBackupLocal(backupId);
            alert(result.message);
        });
    });

    document.querySelectorAll('.delete-backup-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const backupId = btn.getAttribute('data-id');
            if (confirm('Sigur doriti să ștergeți acest backup?')) {
                const result = await deleteBackup(backupId);
                alert(result.message);
                await loadBackupList();
            }
        });
    });
}

// ── Setup Event Listeners ──────────────────────────────────
function setupBackupListeners() {
    // Manual backup
    document.getElementById('manualBackupBtn').addEventListener('click', async () => {
        document.getElementById('manualBackupBtn').disabled = true;
        document.getElementById('manualBackupBtn').innerHTML = '<i class="fas fa-spinner fa-spin"></i> Se backup-iază...';

        const result = await performBackup('manual');
        alert(result.message);

        document.getElementById('manualBackupBtn').disabled = false;
        document.getElementById('manualBackupBtn').innerHTML = '<i class="fas fa-save"></i> Backup Manual';

        await loadBackupStats();
        await loadBackupList();
    });

    // Refresh
    document.getElementById('refreshListBtn').addEventListener('click', async () => {
        await loadBackupStats();
        await loadBackupList();
        alert('✅ Refreshed');
    });

    // Settings
    document.getElementById('settingsBtn').addEventListener('click', openBackupSettings);

    // Import
    document.getElementById('importBtn').addEventListener('click', () => {
        document.getElementById('importFileInput').click();
    });

    document.getElementById('importFileInput').addEventListener('change', async (e) => {
        if (e.target.files.length === 0) return;

        const file = e.target.files[0];
        const result = await importBackupLocal(file);
        alert(result.message);
    });
}

// ── Open Backup Settings Modal ────────────────────────────
function openBackupSettings() {
    const config = getBackupConfig();

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';

    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;">
            <h2 style="color:#008080;margin-bottom:20px;">
                <i class="fas fa-sliders-h"></i> Setări Backup
            </h2>

            <div style="margin-bottom:20px;">
                <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
                    <input type="checkbox" id="autoBackupToggle" ${config.autoBackupEnabled ? 'checked' : ''} 
                        style="width:18px;height:18px;">
                    <span style="color:#008080;font-weight:bold;">Activează Backup Automat</span>
                </label>
                <small style="color:#888;display:block;margin-top:6px;margin-left:28px;">
                    Backup-uri automate la fiecare ${config.autoBackupInterval / 3600000} oră(e)
                </small>
            </div>

            <div style="margin-bottom:20px;">
                <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                    Interval Automat (ore)
                </label>
                <input type="number" id="backupIntervalInput" min="1" max="24" 
                    value="${config.autoBackupInterval / 3600000}"
                    style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
            </div>

            <div style="margin-bottom:20px;">
                <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                    Backup-uri Maxim Salvate
                </label>
                <input type="number" id="maxBackupsInput" min="1" max="50" 
                    value="${config.maxBackups}"
                    style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                <small style="color:#888;display:block;margin-top:6px;">
                    Backup-urile mai vechi vor fi șterse automat
                </small>
            </div>

            <div style="display:flex;gap:10px;">
                <button id="saveSettingsBtn" style="flex:1;padding:12px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-save"></i> Salvează
                </button>
                <button id="closeSettingsBtn" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    Anulează
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
        const autoBackup = document.getElementById('autoBackupToggle').checked;
        const interval = parseInt(document.getElementById('backupIntervalInput').value) * 3600000;
        const maxBackups = parseInt(document.getElementById('maxBackupsInput').value);

        updateBackupConfig({
            autoBackupEnabled: autoBackup,
            autoBackupInterval: interval,
            maxBackups: maxBackups
        });

        alert('✅ Setări salvate');
        modal.remove();
    });

    document.getElementById('closeSettingsBtn').addEventListener('click', () => {
        modal.remove();
    });
}