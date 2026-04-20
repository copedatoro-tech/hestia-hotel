// ============================================================
// HESTIA HMS — app-staff-management.js
// Staff Management Interface (HR/Admin Panel)
// ============================================================

import {
    getCurrentSession,
    getAllStaff,
    getAllDepartments,
    getStaffByDepartment,
    addStaffMember,
    resetStaffPassword,
    deactivateStaffMember,
    reactivateStaffMember,
    updateStaffMember,
    getDepartmentInfo
} from './app-staff-auth.js';

import {
    hasModuleAccess,
    hasActionPermission,
    canManageStaff,
    isSuperAdmin,
    isDepartmentAdmin,
    validatePermission,
    updateDepartmentModulePermissions,
    getModule
} from './app-permissions.js';

let currentFilter = {
    dept: '',
    status: 'all', // all, active, inactive
    search: ''
};

let selectedStaff = null;

// ── Entry Point ─────────────────────────────────────────────
export function renderStaffManagement(dynamicContent) {
    // Check permission
    if (!hasModuleAccess('staff_management')) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Nu aveți permisiunea să accesați această pagină.</p>
            </div>`;
        return;
    }

    const tabs = [
        { id: 'list', label: '<i class="fas fa-list"></i> Lista Angajați', icon: 'fa-list' },
        { id: 'add', label: '<i class="fas fa-user-plus"></i> Adaugă Angajat', icon: 'fa-user-plus' },
        { id: 'permissions', label: '<i class="fas fa-lock"></i> Permisiuni', icon: 'fa-lock', admin: true }
    ];

    const tabBtns = tabs
        .filter(tab => !tab.admin || isSuperAdmin())
        .map(tab => `
            <button class="staff-tab-btn" data-tab="${tab.id}"
                style="padding:12px 20px;border:none;border-bottom:3px solid transparent;
                background:transparent;font-size:14px;font-weight:bold;
                color:#888;cursor:pointer;margin-bottom:-2px;white-space:nowrap;
                transition:all 0.2s;">
                ${tab.label}
            </button>`).join('');

    dynamicContent.innerHTML = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-users"></i> Gestionare Personal
            </h2>
        </div>
        <div style="display:flex;border-bottom:2px solid #e0e0e0;margin-bottom:22px;gap:0;overflow-x:auto;">
            ${tabBtns}
        </div>
        <div id="staffContent"></div>`;

    // Add tab click handlers
    dynamicContent.querySelectorAll('.staff-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => selectStaffTab(btn.getAttribute('data-tab'), dynamicContent));
        btn.style.transition = 'all 0.2s';
    });

    // Load default tab
    selectStaffTab('list', dynamicContent);
}

// ── Select Staff Tab ────────────────────────────────────────
function selectStaffTab(tabName, dynamicContent) {
    const contentDiv = document.getElementById('staffContent');
    const buttons = dynamicContent.querySelectorAll('.staff-tab-btn');

    buttons.forEach(btn => {
        const isActive = btn.getAttribute('data-tab') === tabName;
        btn.style.borderBottomColor = isActive ? 'var(--hestia-green)' : 'transparent';
        btn.style.color = isActive ? 'var(--hestia-green)' : '#888';
    });

    if (tabName === 'list') {
        renderStaffList(contentDiv);
    } else if (tabName === 'add') {
        renderAddStaffForm(contentDiv);
    } else if (tabName === 'permissions') {
        renderPermissionsManager(contentDiv);
    }
}

// ══════════════════════════════════════════════════════════════
// TAB 1: LISTA ANGAJATI
// ══════════════════════════════════════════════════════════════
function renderStaffList(contentDiv) {
    const session = getCurrentSession();
    const allStaff = getAllStaff();
    const departments = getAllDepartments();

    let html = `
        <div style="margin-bottom:20px;">
            <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
                <!-- Department Filter -->
                <select id="deptFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;">
                    <option value="">-- Toate departamentele --</option>
                    ${departments.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
                </select>

                <!-- Status Filter -->
                <select id="statusFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;">
                    <option value="all">Toți angajații</option>
                    <option value="active">Activi</option>
                    <option value="inactive">Inactivi</option>
                </select>

                <!-- Search -->
                <input type="text" id="searchStaff" placeholder="Căutați angajat..." 
                    style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;flex:1;min-width:200px;">

                <button id="clearFiltersBtn" style="padding:8px 16px;background:#888;color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;">
                    <i class="fas fa-times"></i> Resetează
                </button>
            </div>
        </div>`;

    const filteredStaff = allStaff.filter(s => {
        const matchDept = !currentFilter.dept || s.dept === currentFilter.dept;
        const matchStatus = currentFilter.status === 'all' || 
                           (currentFilter.status === 'active' && s.active) ||
                           (currentFilter.status === 'inactive' && !s.active);
        const matchSearch = !currentFilter.search || 
                           s.name.toLowerCase().includes(currentFilter.search.toLowerCase()) ||
                           s.username.toLowerCase().includes(currentFilter.search.toLowerCase());
        return matchDept && matchStatus && matchSearch;
    });

    if (filteredStaff.length === 0) {
        html += `<div style="text-align:center;padding:40px;color:#bbb;background:#f9f9f9;border-radius:12px;">
            <i class="fas fa-users" style="font-size:40px;display:block;margin-bottom:10px;"></i>
            <p>Niciun angajat găsit.</p>
        </div>`;
    } else {
        html += `<div style="overflow-x:auto;border-radius:12px;border:2px solid #e0e0e0;">
            <table style="width:100%;border-collapse:collapse;">
                <thead style="background:#008080;color:white;">
                    <tr>
                        <th style="padding:14px;text-align:left;border-bottom:2px solid #005f5f;">Utilizator</th>
                        <th style="padding:14px;text-align:left;border-bottom:2px solid #005f5f;">Departament</th>
                        <th style="padding:14px;text-align:left;border-bottom:2px solid #005f5f;">Rol</th>
                        <th style="padding:14px;text-align:left;border-bottom:2px solid #005f5f;">Status</th>
                        <th style="padding:14px;text-align:center;border-bottom:2px solid #005f5f;">Acțiuni</th>
                    </tr>
                </thead>
                <tbody>`;

        filteredStaff.forEach((staff, idx) => {
            const dept = departments.find(d => d.id === staff.dept);
            const statusBadge = staff.active 
                ? '<span style="background:#d5f4e6;color:#27ae60;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">Activ</span>'
                : '<span style="background:#fadbd8;color:#c0392b;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">Inactiv</span>';

            const firstLoginBadge = staff.firstLogin 
                ? '<span style="background:#fff3cd;color:#856404;padding:4px 10px;border-radius:6px;font-size:11px;margin-left:6px;">Schimbă parolă</span>'
                : '';

            html += `<tr style="border-bottom:1px solid #eee;${idx % 2 ? 'background:#f9f9f9;' : ''}">
                <td style="padding:14px;">
                    <strong>${staff.name}</strong><br>
                    <small style="color:#888;">${staff.username}</small>
                </td>
                <td style="padding:14px;">
                    <i class="fas ${dept?.icon || 'fa-building'}" style="color:${dept?.color || '#888'};margin-right:6px;"></i>
                    ${dept?.label || 'N/A'}
                </td>
                <td style="padding:14px;">
                    <span style="background:${getRoleColor(staff.role)}22;color:${getRoleColor(staff.role)};padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">
                        ${getRoleLabel(staff.role)}
                    </span>
                </td>
                <td style="padding:14px;">
                    ${statusBadge}
                    ${firstLoginBadge}
                </td>
                <td style="padding:14px;text-align:center;">
                    <button class="view-staff-btn" data-id="${staff.id}" title="Detalii"
                        style="background:var(--hestia-green);color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer;margin-right:4px;font-size:12px;">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="reset-password-btn" data-id="${staff.id}" title="Resetează parolă"
                        style="background:#f39c12;color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer;margin-right:4px;font-size:12px;">
                        <i class="fas fa-key"></i>
                    </button>
                    <button class="toggle-staff-btn" data-id="${staff.id}" data-active="${staff.active}" title="${staff.active ? 'Dezactivează' : 'Reactivează'}"
                        style="background:${staff.active ? '#c0392b' : '#27ae60'};color:white;border:none;border-radius:6px;padding:6px 10px;cursor:pointer;font-size:12px;">
                        <i class="fas ${staff.active ? 'fa-ban' : 'fa-check'}"></i>
                    </button>
                </td>
            </tr>`;
        });

        html += `</tbody></table></div>`;
    }

    contentDiv.innerHTML = html;

    // Add event listeners
    document.getElementById('deptFilter')?.addEventListener('change', (e) => {
        currentFilter.dept = e.target.value;
        renderStaffList(contentDiv);
    });

    document.getElementById('statusFilter')?.addEventListener('change', (e) => {
        currentFilter.status = e.target.value;
        renderStaffList(contentDiv);
    });

    document.getElementById('searchStaff')?.addEventListener('input', (e) => {
        currentFilter.search = e.target.value;
        renderStaffList(contentDiv);
    });

    document.getElementById('clearFiltersBtn')?.addEventListener('click', () => {
        currentFilter = { dept: '', status: 'all', search: '' };
        document.getElementById('deptFilter').value = '';
        document.getElementById('statusFilter').value = 'all';
        document.getElementById('searchStaff').value = '';
        renderStaffList(contentDiv);
    });

    // View staff details
    document.querySelectorAll('.view-staff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const staffId = parseInt(btn.getAttribute('data-id'));
            openStaffDetailsModal(staffId);
        });
    });

    // Reset password
    document.querySelectorAll('.reset-password-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const staffId = parseInt(btn.getAttribute('data-id'));
            if (confirm('Sigur doriți să resetați parola? Utilizatorul va trebui să o schimbe la următoarea logare.')) {
                const result = resetStaffPassword(staffId, getCurrentSession().name);
                if (result.success) {
                    alert(`✅ ${result.message}\nParolă temporară: ${result.tempPassword}`);
                    renderStaffList(contentDiv);
                } else {
                    alert(`❌ ${result.message}`);
                }
            }
        });
    });

    // Toggle staff active/inactive
    document.querySelectorAll('.toggle-staff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const staffId = parseInt(btn.getAttribute('data-id'));
            const isActive = btn.getAttribute('data-active') === 'true';
            
            const action = isActive ? 'Dezactivare' : 'Reactivare';
            if (confirm(`Sigur doriți ${action.toLowerCase()} acestui angajat?`)) {
                const result = isActive
                    ? deactivateStaffMember(staffId, getCurrentSession().name)
                    : reactivateStaffMember(staffId, getCurrentSession().name);

                if (result.success) {
                    alert(`✅ ${result.message}`);
                    renderStaffList(contentDiv);
                } else {
                    alert(`❌ ${result.message}`);
                }
            }
        });
    });
}

// ══════════════════════════════════════════════════════════════
// TAB 2: ADAUGĂ ANGAJAT
// ══════════════════════════════════════════════════════════════
function renderAddStaffForm(contentDiv) {
    const departments = getAllDepartments();

    const html = `
        <div style="max-width:600px;">
            <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:24px;">
                <h3 style="color:#008080;margin-bottom:20px;">
                    <i class="fas fa-user-plus"></i> Adaugă Angajat Nou
                </h3>

                <form id="addStaffForm">
                    <div class="form-group" style="margin-bottom:16px;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Nume complet *
                        </label>
                        <input type="text" id="staffName" placeholder="ex: Ana Popescu" required
                            style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                    </div>

                    <div class="form-group" style="margin-bottom:16px;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Departament *
                        </label>
                        <select id="staffDept" required
                            style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                            <option value="">-- Selectați departament --</option>
                            ${departments.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
                        </select>
                    </div>

                    <div class="form-group" style="margin-bottom:16px;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Rol *
                        </label>
                        <select id="staffRole" required
                            style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                            <option value="">-- Selectați rol --</option>
                            <option value="staff">Angajat</option>
                            <option value="department_admin">Șef Departament</option>
                        </select>
                    </div>

                    <div style="background:#f0f8f8;border-left:4px solid #008080;padding:12px;border-radius:8px;margin-bottom:16px;font-size:13px;color:#333;">
                        <i class="fas fa-info-circle"></i> 
                        <strong>Notă:</strong> Username și parola temporară vor fi generate automat. 
                        Utilizatorul va trebui să schimbe parola la prima logare.
                    </div>

                    <div id="addStaffError" style="color:#c0392b;background:#fadbd8;padding:10px;border-radius:8px;border-left:4px solid #c0392b;margin-bottom:16px;display:none;font-size:13px;"></div>

                    <button type="submit" class="btn-confirm" style="width:100%;padding:12px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;font-size:14px;font-weight:bold;cursor:pointer;">
                        <i class="fas fa-check"></i> Adaugă Angajat
                    </button>
                </form>
            </div>
        </div>`;

    contentDiv.innerHTML = html;

    document.getElementById('addStaffForm').addEventListener('submit', (e) => {
        e.preventDefault();

        const name = document.getElementById('staffName').value.trim();
        const dept = document.getElementById('staffDept').value;
        const role = document.getElementById('staffRole').value;
        const errorDiv = document.getElementById('addStaffError');

        if (!name || !dept || !role) {
            errorDiv.textContent = '❌ Completați toate câmpurile!';
            errorDiv.style.display = 'block';
            return;
        }

        const result = addStaffMember(name, dept, getCurrentSession().name);

        if (result.success) {
            const tempPass = result.staff.tempPassword;
            alert(`✅ Angajat adăugat cu succes!\n\nUsername: ${result.staff.username}\nParolă temporară: ${tempPass}\n\nUtilizatorul trebuie să schimbe parola la prima logare.`);
            
            // Reset form
            document.getElementById('addStaffForm').reset();
            errorDiv.style.display = 'none';

            // Reload list
            setTimeout(() => {
                const parent = document.getElementById('staffContent').parentElement;
                renderStaffManagement(parent);
            }, 500);
        } else {
            errorDiv.textContent = `❌ ${result.message}`;
            errorDiv.style.display = 'block';
        }
    });
}

// ══════════════════════════════════════════════════════════════
// TAB 3: PERMISIUNI DEPARTAMENTE
// ══════════════════════════════════════════════════════════════
function renderPermissionsManager(contentDiv) {
    const departments = getAllDepartments();

    let html = `
        <div style="margin-bottom:20px;">
            <h3 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-lock"></i> Gestionare Permisiuni Departamente
            </h3>
            <p style="color:#888;font-size:14px;margin-bottom:20px;">
                Selectați un departament pentru a vedea și modifica permisiunile la module.
            </p>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin-bottom:24px;">`;

    departments.forEach(dept => {
        html += `
            <button class="dept-permission-btn" data-dept="${dept.id}"
                style="background:white;border:2px solid ${dept.color};border-radius:12px;padding:16px;text-align:left;cursor:pointer;transition:all 0.2s;">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
                    <i class="fas ${dept.icon}" style="color:${dept.color};font-size:20px;"></i>
                    <strong style="color:${dept.color};">${dept.label}</strong>
                </div>
                <small style="color:#888;display:block;">
                    ${Object.values(dept.modules || {}).filter(Boolean).length} / ${Object.keys(dept.modules || {}).length} module
                </small>
            </button>`;
    });

    html += `</div><div id="permissionDetails"></div>`;
    contentDiv.innerHTML = html;

    document.querySelectorAll('.dept-permission-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const deptId = btn.getAttribute('data-dept');
            renderDepartmentPermissions(deptId, contentDiv);
        });
    });
}

function renderDepartmentPermissions(deptId, contentDiv) {
    const departments = getAllDepartments();
    const dept = departments.find(d => d.id === deptId);
    const allModules = getModule('*') ? null : Object.keys(require('./app-permissions.js').ACTION_PERMISSIONS)
        .filter((key, idx) => idx < 10); // Get first 10 unique modules

    // Simplify: list all module keys from department
    const moduleKeys = Object.keys(dept.modules || {});
    const detailsDiv = contentDiv.querySelector('#permissionDetails');

    let html = `
        <div style="background:white;border-radius:12px;border:2px solid ${dept.color};padding:24px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
                <h3 style="color:${dept.color};margin:0;">
                    <i class="fas ${dept.icon}"></i> ${dept.label} - Permisiuni Module
                </h3>
                <button class="btn-close-details" style="background:none;border:none;font-size:20px;cursor:pointer;color:#888;">&times;</button>
            </div>

            <div style="display:flex;flex-direction:column;gap:12px;">`;

    const modules = {
        'dashboard': 'Dashboard',
        'rooms': 'Gestionare Camere',
        'reservations': 'Rezervări',
        'services': 'Servicii',
        'messages': 'Comunicare',
        'tasks': 'Task Management',
        'staff_management': 'Gestionare Personal',
        'checkout_workflow': 'Workflow Check-out',
        'reports': 'Rapoarte',
        'settings': 'Setări Hotel'
    };

    Object.entries(modules).forEach(([moduleId, moduleLabel]) => {
        const isEnabled = dept.modules?.[moduleId] === true;
        
        html += `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px;background:${isEnabled ? 'rgba(0,128,128,0.1)' : '#f5f5f5'};border-radius:8px;">
                <label style="display:flex;align-items:center;gap:10px;flex:1;cursor:pointer;">
                    <input type="checkbox" class="module-toggle" data-module="${moduleId}" 
                        ${isEnabled ? 'checked' : ''} style="width:18px;height:18px;cursor:pointer;">
                    <span style="color:${isEnabled ? 'var(--hestia-green)' : '#888'};font-weight:${isEnabled ? 'bold' : 'normal'};">
                        ${moduleLabel}
                    </span>
                </label>
            </div>`;
    });

    html += `
            </div>

            <button id="savePermissionsBtn" class="btn-confirm" 
                style="width:100%;padding:12px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;font-size:14px;font-weight:bold;cursor:pointer;margin-top:20px;">
                <i class="fas fa-save"></i> Salvează Permisiuni
            </button>
        </div>`;

    detailsDiv.innerHTML = html;

    document.querySelector('.btn-close-details').addEventListener('click', () => {
        detailsDiv.innerHTML = '';
    });

    document.getElementById('savePermissionsBtn').addEventListener('click', () => {
        const newPermissions = {};
        document.querySelectorAll('.module-toggle').forEach(checkbox => {
            newPermissions[checkbox.getAttribute('data-module')] = checkbox.checked;
        });

        const result = updateDepartmentModulePermissions(deptId, newPermissions, getCurrentSession().name);

        if (result.success) {
            alert('✅ Permisiuni salvate cu succes!');
            renderPermissionsManager(contentDiv);
        } else {
            alert(`❌ ${result.message}`);
        }
    });
}

// ── Staff Details Modal ─────────────────────────────────────
function openStaffDetailsModal(staffId) {
    const allStaff = getAllStaff();
    const staff = allStaff.find(s => s.id === staffId);
    const departments = getAllDepartments();
    const dept = departments.find(d => d.id === staff.dept);

    if (!staff) return;

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';

    const createdAt = new Date(staff.createdAt);
    const createdBy = staff.createdBy || 'System';

    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:30px;max-width:500px;width:100%;max-height:80vh;overflow-y:auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
                <h2 style="color:#008080;margin:0;">${staff.name}</h2>
                <button style="background:none;border:none;font-size:24px;cursor:pointer;color:#888;" onclick="this.closest('div').parentElement.remove();">&times;</button>
            </div>

            <div style="background:#f0f8f8;padding:14px;border-radius:10px;margin-bottom:16px;">
                <div style="margin-bottom:10px;">
                    <strong>Username:</strong> ${staff.username}
                </div>
                <div style="margin-bottom:10px;">
                    <strong>Departament:</strong> 
                    <span style="background:${dept?.color}22;color:${dept?.color};padding:4px 8px;border-radius:6px;font-weight:bold;">
                        ${dept?.label}
                    </span>
                </div>
                <div style="margin-bottom:10px;">
                    <strong>Rol:</strong>
                    <span style="background:${getRoleColor(staff.role)}22;color:${getRoleColor(staff.role)};padding:4px 8px;border-radius:6px;font-weight:bold;">
                        ${getRoleLabel(staff.role)}
                    </span>
                </div>
                <div style="margin-bottom:10px;">
                    <strong>Status:</strong> 
                    <span style="background:${staff.active ? '#d5f4e6' : '#fadbd8'};color:${staff.active ? '#27ae60' : '#c0392b'};padding:4px 8px;border-radius:6px;font-weight:bold;">
                        ${staff.active ? 'Activ' : 'Inactiv'}
                    </span>
                </div>
                <div>
                    <strong>Creat:</strong> ${createdAt.toLocaleDateString('ro-RO')} de ${createdBy}
                </div>
            </div>

            <div style="color:#888;font-size:12px;text-align:center;padding:10px;border-top:1px solid #ddd;">
                <p>ID: ${staff.id}</p>
            </div>
        </div>`;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ── Helper Functions ────────────────────────────────────────
function getRoleLabel(role) {
    const labels = {
        'super_admin': 'Super Administrator',
        'department_admin': 'Șef Departament',
        'staff': 'Angajat',
        'viewer': 'Vizionator'
    };
    return labels[role] || 'Unknown';
}

function getRoleColor(role) {
    const colors = {
        'super_admin': '#c0392b',
        'department_admin': '#008080',
        'staff': '#27ae60',
        'viewer': '#95a5a6'
    };
    return colors[role] || '#888';
}