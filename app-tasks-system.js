// ============================================================
// HESTIA HMS — app-tasks-system.js
// Task Management System
// ============================================================

import {
    getCurrentSession,
    getAllDepartments,
    getAllStaff,
    getStaffByDepartment,
    getDepartmentInfo
} from './app-staff-auth.js';

import {
    hasModuleAccess,
    hasActionPermission,
    getRestrictedTasks,
    isSuperAdmin
} from './app-permissions.js';

let currentTaskFilter = {
    status: 'all', // all, pending, in_progress, completed
    priority: '', // all, low, medium, high, urgent
    dept: '',
    search: ''
};

// ── Task Types ──────────────────────────────────────────────
const TASK_TYPES = {
    'room_ready': {
        id: 'room_ready',
        label: 'Cameră Gată',
        icon: 'fa-door-open',
        color: '#27ae60',
        department: 'camere'
    },
    'room_service': {
        id: 'room_service',
        label: 'Serviciu la Cameră',
        icon: 'fa-bell',
        color: '#008080',
        department: 'receptie'
    },
    'repair': {
        id: 'repair',
        label: 'Reparație',
        icon: 'fa-tools',
        color: '#e74c3c',
        department: 'intretinere'
    },
    'cleaning': {
        id: 'cleaning',
        label: 'Curățenie',
        icon: 'fa-broom',
        color: '#3498db',
        department: 'camere'
    },
    'food_order': {
        id: 'food_order',
        label: 'Comandă Mâncare',
        icon: 'fa-utensils',
        color: '#d4a574',
        department: 'bucatarie'
    },
    'laundry': {
        id: 'laundry',
        label: 'Spălătorie',
        icon: 'fa-tshirt',
        color: '#9b59b6',
        department: 'intretinere'
    },
    'maintenance': {
        id: 'maintenance',
        label: 'Întreținere',
        icon: 'fa-wrench',
        color: '#34495e',
        department: 'intretinere'
    },
    'guest_request': {
        id: 'guest_request',
        label: 'Cerere Oaspete',
        icon: 'fa-comments',
        color: '#f39c12',
        department: 'receptie'
    }
};

// ── Entry Point ─────────────────────────────────────────────
export function renderTasksSystem(dynamicContent) {
    // Check permission
    if (!hasModuleAccess('tasks')) {
        dynamicContent.innerHTML = `
            <div style="text-align:center;padding:60px 20px;color:#c0392b;">
                <i class="fas fa-lock" style="font-size:60px;margin-bottom:20px;display:block;"></i>
                <h3>Acces Interzis</h3>
                <p>Nu aveți permisiunea să accesați această pagină.</p>
            </div>`;
        return;
    }

    const session = getCurrentSession();
    const departments = getAllDepartments();

    let html = `
        <div style="margin-bottom:24px;">
            <h2 style="color:#008080;margin-bottom:16px;">
                <i class="fas fa-tasks"></i> Gestionare Task-uri
            </h2>
        </div>

        <div style="background:white;border-radius:12px;border:2px solid #e0e0e0;padding:16px;margin-bottom:20px;">
            <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
                <select id="statusFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;">
                    <option value="all">Toate task-urile</option>
                    <option value="pending">Pending</option>
                    <option value="in_progress">În Progres</option>
                    <option value="completed">Completate</option>
                </select>

                <select id="priorityFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;">
                    <option value="">-- Prioritate --</option>
                    <option value="low">Joasă</option>
                    <option value="medium">Medie</option>
                    <option value="high">Înaltă</option>
                    <option value="urgent">Urgentă</option>
                </select>

                <select id="deptFilter" style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;">
                    <option value="">-- Departament --</option>
                    ${departments.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
                </select>

                <input type="text" id="searchTask" placeholder="Căutați task..." 
                    style="padding:8px 12px;border:2px solid #ddd;border-radius:8px;font-size:13px;flex:1;min-width:200px;">

                <button id="clearFiltersBtn" style="padding:8px 16px;background:#888;color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;">
                    <i class="fas fa-times"></i> Resetează
                </button>

                <button id="newTaskBtn" class="btn-primary" style="padding:8px 16px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:bold;">
                    <i class="fas fa-plus"></i> Nou Task
                </button>
            </div>
        </div>

        <div id="tasksContainer" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:16px;"></div>`;

    dynamicContent.innerHTML = html;

    // Load and display tasks
    loadAndDisplayTasks();

    // Setup event listeners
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

// ── Load and Display Tasks ──────────────────────────────────
function loadAndDisplayTasks() {
    const session = getCurrentSession();
    const allTasks = getAllTasks();
    const restrictedTasks = getRestrictedTasks(allTasks);
    const departments = getAllDepartments();

    // Update filters
    currentTaskFilter.status = document.getElementById('statusFilter').value;
    currentTaskFilter.priority = document.getElementById('priorityFilter').value;
    currentTaskFilter.dept = document.getElementById('deptFilter').value;

    // Filter tasks
    const filteredTasks = restrictedTasks.filter(task => {
        const matchStatus = currentTaskFilter.status === 'all' || task.status === currentTaskFilter.status;
        const matchPriority = !currentTaskFilter.priority || task.priority === currentTaskFilter.priority;
        const matchDept = !currentTaskFilter.dept || 
                         task.assignedDept === currentTaskFilter.dept || 
                         task.createdDept === currentTaskFilter.dept;
        const matchSearch = !currentTaskFilter.search || 
                           task.title.toLowerCase().includes(currentTaskFilter.search.toLowerCase()) ||
                           task.description.toLowerCase().includes(currentTaskFilter.search.toLowerCase());

        return matchStatus && matchPriority && matchDept && matchSearch;
    });

    // Sort by priority and status
    const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
    const statusOrder = { pending: 0, in_progress: 1, completed: 2 };

    filteredTasks.sort((a, b) => {
        if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const container = document.getElementById('tasksContainer');
    container.innerHTML = '';

    if (filteredTasks.length === 0) {
        container.innerHTML = `
            <div style="grid-column:1/-1;text-align:center;padding:60px 20px;color:#bbb;">
                <i class="fas fa-tasks" style="font-size:60px;display:block;margin-bottom:20px;"></i>
                <h3>Niciun task</h3>
                <p>Niciun task nu se potrivește cu filtrele selectate.</p>
            </div>`;
        return;
    }

    filteredTasks.forEach(task => {
        const taskType = TASK_TYPES[task.type];
        const assignedDept = departments.find(d => d.id === task.assignedDept);
        const createdDept = departments.find(d => d.id === task.createdDept);
        const createdAt = new Date(task.createdAt);
        const createdAtStr = createdAt.toLocaleDateString('ro-RO') + ' ' + createdAt.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

        const statusBadge = getStatusBadge(task.status);
        const priorityBadge = getPriorityBadge(task.priority);

        const card = document.createElement('div');
        card.style.cssText = `
            background:white;
            border-radius:12px;
            border-left:5px solid ${taskType?.color || '#008080'};
            border:2px solid #e0e0e0;
            padding:16px;
            transition:all 0.3s;
            cursor:pointer;
        `;

        card.addEventListener('mouseover', () => {
            card.style.boxShadow = '0 5px 20px rgba(0,0,0,0.1)';
            card.style.transform = 'translateY(-2px)';
        });

        card.addEventListener('mouseout', () => {
            card.style.boxShadow = 'none';
            card.style.transform = 'translateY(0)';
        });

        card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <i class="fas ${taskType?.icon}" style="color:${taskType?.color};font-size:18px;"></i>
                    <strong style="color:${taskType?.color};font-size:14px;">${taskType?.label || 'Task'}</strong>
                </div>
                <div style="display:flex;gap:6px;">
                    ${statusBadge}
                    ${priorityBadge}
                </div>
            </div>

            <h3 style="color:#008080;margin:0 0 8px 0;font-size:16px;">${task.title}</h3>
            
            <p style="color:#666;font-size:13px;margin:0 0 12px 0;line-height:1.5;">${task.description}</p>

            <div style="background:#f5f5f5;border-radius:8px;padding:10px;margin-bottom:12px;font-size:12px;">
                <div style="margin-bottom:6px;">
                    <strong style="color:#008080;">Asignat la:</strong> ${assignedDept?.label || 'N/A'}
                </div>
                <div style="margin-bottom:6px;">
                    <strong style="color:#008080;">Creat de:</strong> ${createdDept?.label || 'N/A'}
                </div>
                <div style="color:#888;">
                    <i class="fas fa-clock"></i> ${createdAtStr}
                </div>
            </div>

            <div style="display:flex;gap:8px;">
                <button class="edit-task-btn" data-id="${task.id}" style="flex:1;padding:8px;background:var(--hestia-green);color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;" title="Editează acest task">
                    <i class="fas fa-edit"></i> Editează
                </button>
                <button class="view-task-btn" data-id="${task.id}" style="flex:1;padding:8px;background:#3498db;color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;" title="Vezi detalii complete">
                    <i class="fas fa-eye"></i> Detalii
                </button>
                ${task.status !== 'completed' ? `
                    <button class="complete-task-btn" data-id="${task.id}" style="flex:1;padding:8px;background:#f39c12;color:white;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;" title="Marchează ca finalizat">
                        <i class="fas fa-check"></i> Gata
                    </button>
                ` : ''}
            </div>`;

        container.appendChild(card);
    });

    // Add event listeners
    document.querySelectorAll('.edit-task-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const taskId = parseInt(btn.getAttribute('data-id'));
            openEditTaskModal(taskId);
        });
    });

    document.querySelectorAll('.view-task-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const taskId = parseInt(btn.getAttribute('data-id'));
            openTaskDetailsModal(taskId);
        });
    });

    document.querySelectorAll('.complete-task-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const taskId = parseInt(btn.getAttribute('data-id'));
            if (confirm('Marcheaza task-ul ca completat?')) {
                completeTask(taskId);
                loadAndDisplayTasks();
            }
        });
    });
}

// ── Open New Task Modal ─────────────────────────────────────
function openNewTaskModal() {
    const session = getCurrentSession();
    const departments = getAllDepartments();

    const modal = document.createElement('div');
    modal.id = 'newTaskModal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;overflow-y:auto;';

    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:30px;max-width:600px;width:100%;margin:auto;position:relative;">
            <h2 style="color:#008080;margin-bottom:20px;">
                <i class="fas fa-plus"></i> Nou Task
            </h2>

            <form id="newTaskForm">
                <div class="form-group" style="margin-bottom:16px;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                        Titlu *
                    </label>
                    <input type="text" id="taskTitle" placeholder="ex: Cameră 105 gată" required
                        style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                </div>

                <div class="form-group" style="margin-bottom:16px;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                        Descriere
                    </label>
                    <textarea id="taskDesc" placeholder="Descriere detaliat..." 
                        style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;min-height:80px;font-family:inherit;"></textarea>
                </div>

                <div style="display:flex;gap:12px;">
                    <div style="flex:1;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Tip Task *
                        </label>
                        <select id="taskType" required style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                            <option value="">-- Selectați --</option>
                            ${Object.values(TASK_TYPES).map(t => `<option value="${t.id}">${t.label}</option>`).join('')}
                        </select>
                    </div>

                    <div style="flex:1;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Prioritate *
                        </label>
                        <select id="taskPriority" required style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                            <option value="low">Joasă</option>
                            <option value="medium" selected>Medie</option>
                            <option value="high">Înaltă</option>
                            <option value="urgent">Urgentă</option>
                        </select>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:20px;margin-top:16px;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                        Asignat la *
                    </label>
                    <select id="taskDept" required style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                        <option value="">-- Selectați departament --</option>
                        ${departments.map(d => `<option value="${d.id}">${d.label}</option>`).join('')}
                    </select>
                </div>

                <div id="newTaskError" style="color:#c0392b;background:#fadbd8;padding:10px;border-radius:8px;border-left:4px solid #c0392b;margin-bottom:16px;display:none;font-size:13px;"></div>

                <div style="display:flex;gap:10px;">
                    <button type="submit" class="btn-confirm" style="flex:1;padding:12px;background:linear-gradient(135deg,#27ae60 0%,#229954 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        <i class="fas fa-plus"></i> Crează Task
                    </button>
                    <button type="button" id="cancelNewTaskBtn" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        Anulează
                    </button>
                </div>
            </form>
        </div>`;

    document.body.appendChild(modal);

    document.getElementById('newTaskForm').addEventListener('submit', (e) => {
        e.preventDefault();

        const title = document.getElementById('taskTitle').value.trim();
        const desc = document.getElementById('taskDesc').value.trim();
        const type = document.getElementById('taskType').value;
        const priority = document.getElementById('taskPriority').value;
        const dept = document.getElementById('taskDept').value;
        const errorDiv = document.getElementById('newTaskError');

        if (!title || !type || !dept) {
            errorDiv.textContent = '❌ Completați câmpurile obligatorii!';
            errorDiv.style.display = 'block';
            return;
        }

        const newTask = {
            id: Date.now(),
            title,
            description: desc,
            type,
            priority,
            status: 'pending',
            assignedDept: dept,
            createdDept: getCurrentSession().dept,
            createdBy: getCurrentSession().name,
            createdAt: new Date().toISOString(),
            completedAt: null,
            completedBy: null,
            notes: ''
        };

        addTask(newTask);
        alert('✅ Task creat cu succes!');
        modal.remove();
        loadAndDisplayTasks();
    });

    document.getElementById('cancelNewTaskBtn').addEventListener('click', () => {
        modal.remove();
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ── Open Edit Task Modal ────────────────────────────────────
function openEditTaskModal(taskId) {
    const task = getAllTasks().find(t => t.id === taskId);
    if (!task) return;

    const modal = document.createElement('div');
    modal.id = 'editTaskModal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;overflow-y:auto;';

    const departments = getAllDepartments();

    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:30px;max-width:600px;width:100%;margin:auto;position:relative;">
            <h2 style="color:#008080;margin-bottom:20px;">
                <i class="fas fa-edit"></i> Editează Task
            </h2>

            <form id="editTaskForm">
                <div class="form-group" style="margin-bottom:16px;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                        Titlu
                    </label>
                    <input type="text" id="editTaskTitle" value="${task.title}" required
                        style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                </div>

                <div class="form-group" style="margin-bottom:16px;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                        Descriere
                    </label>
                    <textarea id="editTaskDesc" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;min-height:80px;font-family:inherit;">${task.description}</textarea>
                </div>

                <div style="display:flex;gap:12px;">
                    <div style="flex:1;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Status
                        </label>
                        <select id="editTaskStatus" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                            <option value="pending" ${task.status === 'pending' ? 'selected' : ''}>Pending</option>
                            <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>În Progres</option>
                            <option value="completed" ${task.status === 'completed' ? 'selected' : ''}>Completat</option>
                        </select>
                    </div>

                    <div style="flex:1;">
                        <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                            Prioritate
                        </label>
                        <select id="editTaskPriority" style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;">
                            <option value="low" ${task.priority === 'low' ? 'selected' : ''}>Joasă</option>
                            <option value="medium" ${task.priority === 'medium' ? 'selected' : ''}>Medie</option>
                            <option value="high" ${task.priority === 'high' ? 'selected' : ''}>Înaltă</option>
                            <option value="urgent" ${task.priority === 'urgent' ? 'selected' : ''}>Urgentă</option>
                        </select>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:16px;margin-top:16px;">
                    <label style="display:block;color:#008080;font-weight:bold;margin-bottom:6px;">
                        Note
                    </label>
                    <textarea id="editTaskNotes" placeholder="Adaugă note..." 
                        style="width:100%;padding:10px;border:2px solid #ddd;border-radius:8px;font-size:14px;min-height:60px;font-family:inherit;">${task.notes || ''}</textarea>
                </div>

                <div style="display:flex;gap:10px;">
                    <button type="submit" class="btn-confirm" style="flex:1;padding:12px;background:linear-gradient(135deg,#008080 0%,#005f5f 100%);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        <i class="fas fa-save"></i> Salvează
                    </button>
                    <button type="button" id="cancelEditTaskBtn" style="flex:1;padding:12px;background:#ccc;color:#333;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                        Anulează
                    </button>
                </div>
            </form>
        </div>`;

    document.body.appendChild(modal);

    document.getElementById('editTaskForm').addEventListener('submit', (e) => {
        e.preventDefault();

        const allTasks = getAllTasks();
        const taskIdx = allTasks.findIndex(t => t.id === taskId);

        if (taskIdx === -1) return;

        allTasks[taskIdx] = {
            ...allTasks[taskIdx],
            title: document.getElementById('editTaskTitle').value.trim(),
            description: document.getElementById('editTaskDesc').value.trim(),
            status: document.getElementById('editTaskStatus').value,
            priority: document.getElementById('editTaskPriority').value,
            notes: document.getElementById('editTaskNotes').value.trim(),
            updatedAt: new Date().toISOString(),
            updatedBy: getCurrentSession().name
        };

        saveTasks(allTasks);
        alert('✅ Task actualizat!');
        modal.remove();
        loadAndDisplayTasks();
    });

    document.getElementById('cancelEditTaskBtn').addEventListener('click', () => {
        modal.remove();
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ── Open Task Details Modal ────────────────────────────────
function openTaskDetailsModal(taskId) {
    const task = getAllTasks().find(t => t.id === taskId);
    if (!task) return;

    const taskType = TASK_TYPES[task.type];
    const createdAt = new Date(task.createdAt);
    const createdAtStr = createdAt.toLocaleDateString('ro-RO') + ' ' + createdAt.toLocaleTimeString('ro-RO');

    const modal = document.createElement('div');
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';

    modal.innerHTML = `
        <div style="background:white;border-radius:16px;padding:30px;max-width:600px;width:100%;position:relative;">
            <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:20px;">
                <div>
                    <h2 style="color:#008080;margin:0 0 10px 0;">${task.title}</h2>
                    <div style="display:flex;gap:8px;">
                        ${getStatusBadge(task.status)}
                        ${getPriorityBadge(task.priority)}
                    </div>
                </div>
                <button style="background:none;border:none;font-size:24px;cursor:pointer;color:#888;" onclick="this.closest('div').parentElement.parentElement.remove();">&times;</button>
            </div>

            <div style="background:#f5f5f5;border-radius:12px;padding:16px;margin-bottom:16px;">
                <div style="margin-bottom:12px;">
                    <strong style="color:#008080;display:block;margin-bottom:4px;">
                        <i class="fas ${taskType?.icon}"></i> Tip:
                    </strong>
                    <span style="background:${taskType?.color}22;color:${taskType?.color};padding:4px 10px;border-radius:6px;font-weight:bold;font-size:13px;">
                        ${taskType?.label}
                    </span>
                </div>

                <div style="margin-bottom:12px;">
                    <strong style="color:#008080;display:block;margin-bottom:4px;">Descriere:</strong>
                    <p style="margin:0;color:#666;line-height:1.5;">${task.description || 'N/A'}</p>
                </div>

                <div style="margin-bottom:12px;">
                    <strong style="color:#008080;display:block;margin-bottom:4px;">Creat:</strong>
                    <small style="color:#888;">${createdAtStr} de ${task.createdBy}</small>
                </div>

                ${task.notes ? `
                    <div>
                        <strong style="color:#008080;display:block;margin-bottom:4px;">Note:</strong>
                        <p style="margin:0;color:#666;background:white;padding:8px;border-radius:6px;border-left:3px solid #008080;">
                            ${task.notes}
                        </p>
                    </div>
                ` : ''}
            </div>

            <button onclick="this.closest('div').parentElement.remove();" style="width:100%;padding:12px;background:var(--hestia-green);color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold;">
                <i class="fas fa-times"></i> Închide
            </button>
        </div>`;

    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ── Complete Task ───────────────────────────────────────────
function completeTask(taskId) {
    const allTasks = getAllTasks();
    const taskIdx = allTasks.findIndex(t => t.id === taskId);

    if (taskIdx === -1) return;

    allTasks[taskIdx].status = 'completed';
    allTasks[taskIdx].completedAt = new Date().toISOString();
    allTasks[taskIdx].completedBy = getCurrentSession().name;

    saveTasks(allTasks);
}

// ── Status Badge ────────────────────────────────────────────
function getStatusBadge(status) {
    const badges = {
        'pending': '<span style="background:#fff3cd;color:#856404;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">⏳ Pending</span>',
        'in_progress': '<span style="background:#d1ecf1;color:#0c5460;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">⚙️ În Progres</span>',
        'completed': '<span style="background:#d5f4e6;color:#155724;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">✅ Completat</span>'
    };
    return badges[status] || badges.pending;
}

// ── Priority Badge ──────────────────────────────────────────
function getPriorityBadge(priority) {
    const badges = {
        'low': '<span style="background:#d5f4e6;color:#155724;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">↓ Joasă</span>',
        'medium': '<span style="background:#d1ecf1;color:#0c5460;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">→ Medie</span>',
        'high': '<span style="background:#fff3cd;color:#856404;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">↑ Înaltă</span>',
        'urgent': '<span style="background:#f8d7da;color:#721c24;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold;">🔴 Urgentă</span>'
    };
    return badges[priority] || badges.medium;
}

// ── Task Storage Functions ──────────────────────────────────
export function getAllTasks() {
    return JSON.parse(localStorage.getItem('staffTasks') || '[]');
}

export function saveTasks(tasks) {
    localStorage.setItem('staffTasks', JSON.stringify(tasks));
}

export function addTask(task) {
    const allTasks = getAllTasks();
    allTasks.push(task);
    saveTasks(allTasks);
}