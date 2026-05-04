// ============================================================
// HESTIA HMS — app-tasks-system.js
// Task Management System
// FIX: importuri corectate — eliminat getStaffByDepartment care nu există în app-staff-auth.js
// ============================================================

import {
    getCurrentSession,
    getAllDepartments,
    getAllStaff,
    getDepartmentInfo
} from './app-staff-auth.js';

import {
    hasModuleAccess,
    hasActionPermission,
    getRestrictedTasks,
    isSuperAdmin
} from './app-permissions.js';

let currentTaskFilter = {
    status: 'all',
    priority: '',
    dept: '',
    search: ''
};

// ── Task Types ──────────────────────────────────────────────
const TASK_TYPES = {
    'room_ready':     { id: 'room_ready',    label: 'Cameră Gată',         icon: 'fa-door-open',  color: '#27ae60' },
    'room_service':   { id: 'room_service',  label: 'Serviciu la Cameră',  icon: 'fa-bell',       color: '#008080' },
    'repair':         { id: 'repair',        label: 'Reparație',           icon: 'fa-tools',      color: '#e74c3c' },
    'cleaning':       { id: 'cleaning',      label: 'Curățenie',           icon: 'fa-broom',      color: '#3498db' },
    'food_order':     { id: 'food_order',    label: 'Comandă Mâncare',     icon: 'fa-utensils',   color: '#d4a574' },
    'laundry':        { id: 'laundry',       label: 'Spălătorie',           icon: 'fa-tshirt',     color: '#9b59b6' },
    'maintenance':    { id: 'maintenance',   label: 'Întreținere',         icon: 'fa-wrench',     color: '#34495e' },
    'guest_request':  { id: 'guest_request', label: 'Cerere Oaspete',      icon: 'fa-comments',   color: '#f39c12' },
};

// ── Helper: get departments safely ──────────────────────────
function getDepartments() {
    try { return getAllDepartments() || []; } catch(e) { return []; }
}

// ── Helper: get session safely ──────────────────────────────
function getSession() {
    try { return getCurrentSession() || { dept: 'receptie', name: 'Admin', role: 'super_admin' }; }
    catch(e) { return { dept: 'receptie', name: 'Admin', role: 'super_admin' }; }
}

// ── Entry Point ─────────────────────────────────────────────
export function renderTasksSystem(dynamicContent) {
    if (!hasModuleAccess('tasks')) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Nu aveți permisiunea să accesați această pagină.</p>
            </div>`;
        return;
    }

    const departments = getDepartments();

    dynamicContent.innerHTML = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-tasks"></i> Gestionare Task-uri
            </h2>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:16px;margin-bottom:20px;">
            <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
                <select id="statusFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;outline:none;">
                    <option value="all">Toate task-urile</option>
                    <option value="pending">Pending</option>
                    <option value="in_progress">În Progres</option>
                    <option value="completed">Completate</option>
                </select>

                <select id="priorityFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;outline:none;">
                    <option value="">-- Prioritate --</option>
                    <option value="low">Joasă</option>
                    <option value="medium">Medie</option>
                    <option value="high">Înaltă</option>
                    <option value="urgent">Urgentă</option>
                </select>

                <select id="deptFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;outline:none;">
                    <option value="">-- Departament --</option>
                    ${departments.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
                </select>

                <input type="text" id="searchTask" placeholder="Căutați task..."
                    style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;flex:1;min-width:200px;outline:none;">

                <button id="clearFiltersBtn" style="padding:8px 16px;background:#888;color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;transition:0.3s;" onmouseover="this.style.background='#666'" onmouseout="this.style.background='#888'">
                    <i class="fas fa-times"></i> Resetează
                </button>

                <button id="newTaskBtn" style="padding:8px 16px;background:linear-gradient(135deg,#27ae60,#229954);color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:bold;transition:0.3s;" onmouseover="this.style.transform='scale(1.02)'" onmouseout="this.style.transform='scale(1)'">
                    <i class="fas fa-plus"></i> Nou Task
                </button>
            </div>
        </div>

        <div id="tasksContainer" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:16px;"></div>`;

    loadAndDisplayTasks();

    document.getElementById('statusFilter').addEventListener('change', loadAndDisplayTasks);
    document.getElementById('priorityFilter').addEventListener('change', loadAndDisplayTasks);
    document.getElementById('deptFilter').addEventListener('change', loadAndDisplayTasks);
    document.getElementById('searchTask').addEventListener('input', (e) => {
        currentTaskFilter.search = e.target.value;
        loadAndDisplayTasks();
    });
    document.getElementById('clearFiltersBtn').addEventListener('click', () => {
        currentTaskFilter = { status: 'all', priority: '', dept: '', search: '' };
        document.getElementById('statusFilter').value = 'all';
        document.getElementById('priorityFilter').value = '';
        document.getElementById('deptFilter').value = '';
        document.getElementById('searchTask').value = '';
        loadAndDisplayTasks();
    });
    document.getElementById('newTaskBtn').addEventListener('click', openNewTaskModal);
}

// Alias exportat pentru router
export function renderTasks(dynamicContent) {
    return renderTasksSystem(dynamicContent);
}

// ── Load and Display Tasks ──────────────────────────────────
function loadAndDisplayTasks() {
    const allTasks = getAllTasks();
    const departments = getDepartments();

    let filtered;
    try {
        filtered = getRestrictedTasks(allTasks);
    } catch(e) {
        filtered = allTasks;
    }

    currentTaskFilter.status   = document.getElementById('statusFilter')?.value   || 'all';
    currentTaskFilter.priority = document.getElementById('priorityFilter')?.value || '';
    currentTaskFilter.dept     = document.getElementById('deptFilter')?.value     || '';

    filtered = filtered.filter(task => {
        const matchStatus   = currentTaskFilter.status === 'all' || task.status === currentTaskFilter.status;
        const matchPriority = !currentTaskFilter.priority || task.priority === currentTaskFilter.priority;
        const matchDept     = !currentTaskFilter.dept ||
                              task.assignedDept === currentTaskFilter.dept ||
                              task.createdDept  === currentTaskFilter.dept;
        const matchSearch   = !currentTaskFilter.search ||
                              (task.title         || '').toLowerCase().includes(currentTaskFilter.search.toLowerCase()) ||
                              (task.description || '').toLowerCase().includes(currentTaskFilter.search.toLowerCase());
        return matchStatus && matchPriority && matchDept && matchSearch;
    });

    const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
    filtered.sort((a, b) => {
        if (priorityOrder[a.priority] !== priorityOrder[b.priority])
            return (priorityOrder[a.priority] ?? 3) - (priorityOrder[b.priority] ?? 3);
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const container = document.getElementById('tasksContainer');
    if (!container) return;
    container.innerHTML = '';

    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="grid-column:1/-1;text-align:center;padding:60px 20px;color:#bbb;">
                <i class="fas fa-tasks" style="font-size:60px;display:block;margin-bottom:20px;"></i>
                <h3>Niciun task</h3>
                <p>Niciun task nu se potrivește cu filtrele selectate.</p>
            </div>`;
        return;
    }

    filtered.forEach(task => {
        const taskType   = TASK_TYPES[task.type] || { label: 'Task', icon: 'fa-tasks', color: '#008080' };
        const assignedDept = departments.find(d => d.id === task.assignedDept);
        const createdDept  = departments.find(d => d.id === task.createdDept);
        const createdAt    = new Date(task.createdAt);
        const createdAtStr = createdAt.toLocaleDateString('ro-RO') + ' ' +
                             createdAt.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

        const card = document.createElement('div');
        card.style.cssText = `background:white;border-radius:12px;border:2px solid #e0e0e0;
            border-left:5px solid ${taskType.color};padding:16px;transition:all 0.3s;cursor:pointer;`;

        card.addEventListener('mouseover', () => { card.style.boxShadow = '0 5px 20px rgba(0,0,0,0.1)'; card.style.transform = 'translateY(-2px)'; });
        card.addEventListener('mouseout',  () => { card.style.boxShadow = 'none'; card.style.transform = 'translateY(0)'; });

        card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <i class="fas ${taskType.icon}" style="color:${taskType.color};font-size:18px;"></i>
                    <strong style="color:${taskType.color};font-size:14px;">${taskType.label}</strong>
                </div>
                <div style="display:flex;gap:6px;">
                    ${getStatusBadge(task.status)}
                    ${getPriorityBadge(task.priority)}
                </div>
            </div>
            <h3 style="color:#008080;margin:0 0 8px 0;font-size:16px;">${task.title || '—'}</h3>
            <p style="color:#666;font-size:13px;margin:0 0 12px 0;line-height:1.5;">${task.description || ''}</p>
            <div style="background:#f5f5f5;border-radius:8px;padding:10px;margin-bottom:12px;font-size:12px;">
                <div style="margin-bottom:6px;"><strong style="color:#008080;">Asignat la:</strong> ${assignedDept?.label || 'N/A'}</div>
                <div style="margin-bottom:6px;"><strong style="color:#008080;">Creat de:</strong> ${createdDept?.label || task.createdBy || 'N/A'}</div>
                <div style="color:#888;"><i class="fas fa-clock"></i> ${createdAtStr}</div>
            </div>
            <div style="display:flex;gap:8px;">
                <button class="edit-task-btn" data-id="${task.id}" title="Editează detaliile task-ului"
                    style="flex:1;padding:8px;background:#008080;color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;">
                    <i class="fas fa-edit"></i> Editează
                </button>
                ${task.status !== 'completed' ? `
                <button class="complete-task-btn" data-id="${task.id}" title="Marchează ca finalizat"
                    style="flex:1;padding:8px;background:#f39c12;color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;">
                    <i class="fas fa-check"></i> Gata
                </button>` : ''}
                <button class="delete-task-btn" data-id="${task.id}" title="Șterge task"
                    style="padding:8px 12px;background:#e74c3c;color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;">
                    <i class="fas fa-trash"></i>
                </button>
            </div>`;

        container.appendChild(card);
    });

    document.querySelectorAll('.edit-task-btn').forEach(btn => {
        btn.addEventListener('click', e => { e.stopPropagation(); openEditTaskModal(parseInt(btn.dataset.id)); });
    });
    document.querySelectorAll('.complete-task-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            if (confirm('Marchează task-ul ca completat?')) {
                completeTask(parseInt(btn.dataset.id));
                loadAndDisplayTasks();
            }
        });
    });
    document.querySelectorAll('.delete-task-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            if (confirm('Ștergeți acest task?')) {
                const tasks = getAllTasks().filter(t => t.id !== parseInt(btn.dataset.id));
                saveTasks(tasks);
                loadAndDisplayTasks();
            }
        });
    });
}

// ── New Task Modal ──────────────────────────────────────────
function openNewTaskModal() {
    const departments = getDepartments();
    const modal = document.createElement('div');
    modal.className = 'hestia-modal-overlay';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;overflow-y:auto;';

    modal.innerHTML = `
        <div class="hestia-modal-content" style="background:white;border-radius:16px;padding:30px;max-width:600px;width:100%;margin:auto;position:relative;box-shadow: 0 10px 40px rgba(0,0,0,0.2);">
            <h2 style="color:#008080;margin-bottom:20px;"><i class="fas fa-plus"></i> Nou Task</h2>
            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Titlu *</label>
            <input type="text" id="taskTitle" placeholder="ex: Cameră 105 gata"
                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:16px;box-sizing:border-box;outline:none;">

            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Descriere</label>
            <textarea id="taskDesc" rows="3"
                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:16px;box-sizing:border-box;font-family:inherit;outline:none;"></textarea>

            <div style="display:flex;gap:12px;margin-bottom:16px;">
                <div style="flex:1;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Tip Task *</label>
                    <select id="taskType" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;outline:none;">
                        <option value="">-- Selectați --</option>
                        ${Object.values(TASK_TYPES).map(t => `<option value="${t.id}">${t.label}</option>`).join('')}
                    </select>
                </div>
                <div style="flex:1;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Prioritate *</label>
                    <select id="taskPriority" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;outline:none;">
                        <option value="low">Joasă</option>
                        <option value="medium" selected>Medie</option>
                        <option value="high">Înaltă</option>
                        <option value="urgent">Urgentă</option>
                    </select>
                </div>
            </div>

            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Asignat la *</label>
            <select id="taskDept" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:20px;outline:none;">
                <option value="">-- Selectați departament --</option>
                ${departments.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
            </select>

            <div id="newTaskError" style="color:#c0392b;background:#fadbd8;padding:10px;border-radius:8px;margin-bottom:16px;display:none;font-size:13px;"></div>

            <div style="display:flex;gap:10px;">
                <button id="saveTaskBtn" style="flex:1;padding:12px;background:linear-gradient(135deg,#27ae60,#229954);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-plus"></i> Crează Task
                </button>
                <button id="cancelTaskBtn" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    Anulează
                </button>
            </div>
        </div>`;

    document.body.appendChild(modal);

    const closeModal = () => modal.remove();
    modal.querySelector('#cancelTaskBtn').onclick = closeModal;
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

    modal.querySelector('#saveTaskBtn').onclick = () => {
        const title    = modal.querySelector('#taskTitle').value.trim();
        const type     = modal.querySelector('#taskType').value;
        const dept     = modal.querySelector('#taskDept').value;
        const errorDiv = modal.querySelector('#newTaskError');

        if (!title || !type || !dept) {
            errorDiv.textContent = '❌ Completați câmpurile obligatorii!';
            errorDiv.style.display = 'block';
            return;
        }

        const session = getSession();
        addTask({
            id:           Date.now(),
            title,
            description:  modal.querySelector('#taskDesc').value.trim(),
            type,
            priority:     modal.querySelector('#taskPriority').value,
            status:       'pending',
            assignedDept: dept,
            createdDept:  session.dept,
            createdBy:    session.name,
            createdAt:    new Date().toISOString(),
            completedAt:  null,
            notes:        ''
        });

        closeModal();
        loadAndDisplayTasks();
    };
}

// ── Edit Task Modal ─────────────────────────────────────────
function openEditTaskModal(taskId) {
    const task = getAllTasks().find(t => t.id === taskId);
    if (!task) return;

    const modal = document.createElement('div');
    modal.className = 'hestia-modal-overlay';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;overflow-y:auto;';

    modal.innerHTML = `
        <div class="hestia-modal-content" style="background:white;border-radius:16px;padding:30px;max-width:600px;width:100%;margin:auto;box-shadow: 0 10px 40px rgba(0,0,0,0.2);">
            <h2 style="color:#008080;margin-bottom:20px;"><i class="fas fa-edit"></i> Editează Task</h2>

            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Titlu</label>
            <input type="text" id="editTaskTitle" value="${task.title || ''}"
                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:16px;box-sizing:border-box;outline:none;">

            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Descriere</label>
            <textarea id="editTaskDesc" rows="3"
                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:16px;box-sizing:border-box;font-family:inherit;outline:none;">${task.description || ''}</textarea>

            <div style="display:flex;gap:12px;margin-bottom:16px;">
                <div style="flex:1;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Status</label>
                    <select id="editTaskStatus" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;outline:none;">
                        <option value="pending"     ${task.status==='pending'    ?'selected':''}>Pending</option>
                        <option value="in_progress" ${task.status==='in_progress'?'selected':''}>În Progres</option>
                        <option value="completed"   ${task.status==='completed'  ?'selected':''}>Completat</option>
                    </select>
                </div>
                <div style="flex:1;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Prioritate</label>
                    <select id="editTaskPriority" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;outline:none;">
                        <option value="low"    ${task.priority==='low'   ?'selected':''}>Joasă</option>
                        <option value="medium" ${task.priority==='medium'?'selected':''}>Medie</option>
                        <option value="high"   ${task.priority==='high'  ?'selected':''}>Înaltă</option>
                        <option value="urgent" ${task.priority==='urgent'?'selected':''}>Urgentă</option>
                    </select>
                </div>
            </div>

            <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">Note</label>
            <textarea id="editTaskNotes" rows="2"
                style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:20px;box-sizing:border-box;font-family:inherit;outline:none;">${task.notes || ''}</textarea>

            <div style="display:flex;gap:10px;">
                <button id="saveEditBtn" style="flex:1;padding:12px;background:linear-gradient(135deg,#008080,#005f5f);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    <i class="fas fa-save"></i> Salvează
                </button>
                <button id="cancelEditBtn" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                    Anulează
                </button>
            </div>
        </div>`;

    document.body.appendChild(modal);
    const closeModal = () => modal.remove();
    modal.querySelector('#cancelEditBtn').onclick = closeModal;
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

    modal.querySelector('#saveEditBtn').onclick = () => {
        const session  = getSession();
        const allTasks = getAllTasks();
        const idx      = allTasks.findIndex(t => t.id === taskId);
        if (idx === -1) return;

        allTasks[idx] = {
            ...allTasks[idx],
            title:       modal.querySelector('#editTaskTitle').value.trim(),
            description: modal.querySelector('#editTaskDesc').value.trim(),
            status:      modal.querySelector('#editTaskStatus').value,
            priority:    modal.querySelector('#editTaskPriority').value,
            notes:       modal.querySelector('#editTaskNotes').value.trim(),
            updatedAt:   new Date().toISOString(),
            updatedBy:   session.name,
        };

        saveTasks(allTasks);
        closeModal();
        loadAndDisplayTasks();
    };
}

// ── Complete Task ───────────────────────────────────────────
function completeTask(taskId) {
    const allTasks = getAllTasks();
    const idx = allTasks.findIndex(t => t.id === taskId);
    if (idx === -1) return;
    allTasks[idx].status      = 'completed';
    allTasks[idx].completedAt = new Date().toISOString();
    allTasks[idx].completedBy = getSession().name;
    saveTasks(allTasks);
}

// ── Badges ──────────────────────────────────────────────────
function getStatusBadge(status) {
    const badges = {
        pending:     '<span style="background:#fff3cd;color:#856404;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">⏳ Pending</span>',
        in_progress: '<span style="background:#d1ecf1;color:#0c5460;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">⚙️ În Progres</span>',
        completed:   '<span style="background:#d5f4e6;color:#155724;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">✅ Completat</span>',
    };
    return badges[status] || badges.pending;
}

function getPriorityBadge(priority) {
    const badges = {
        low:    '<span style="background:#d5f4e6;color:#155724;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">↓ Joasă</span>',
        medium: '<span style="background:#d1ecf1;color:#0c5460;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">→ Medie</span>',
        high:   '<span style="background:#fff3cd;color:#856404;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">↑ Înaltă</span>',
        urgent: '<span style="background:#f8d7da;color:#721c24;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">🔴 Urgentă</span>',
    };
    return badges[priority] || badges.medium;
}

// ── Storage ─────────────────────────────────────────────────
export function getAllTasks() {
    try { return JSON.parse(localStorage.getItem('staffTasks') || '[]'); }
    catch(e) { return []; }
}

export function saveTasks(tasks) {
    localStorage.setItem('staffTasks', JSON.stringify(tasks));
}

export function addTask(task) {
    const all = getAllTasks();
    all.push(task);
    saveTasks(all);
}