/**
 * KilómetrosPRO - UI & Navigation
 * Handles common interface interactions
 */

const SECTIONS = ['dashboard', 'conductores', 'vehiculos', 'asignaciones', 'asistencia', 'tareas', 'historial', 'mensual'];
const TITLES = {
  dashboard: 'Dashboard General',
  conductores: 'Gestión de Conductores',
  vehiculos: 'Gestión de Vehículos',
  asignaciones: 'Asignaciones & Registro de KM',
  tareas: 'Agendamiento de Tareas',
  asistencia: 'Control de Asistencia',
  historial: 'Historial Operativo & Trazabilidad',
  mensual: 'Dashboard Mensual',
};
const BTN_LABELS = {
  conductores: 'Nuevo Conductor',
  vehiculos: 'Nuevo Vehículo',
  asistencia: 'Nuevo Registro'
};

let curSection = 'dashboard';

/**
 * Handles main navigation between sections
 * @param {string} s - Section ID
 */
function nav(s) {
  if (!hasPermission(s)) {
    toast('No tienes permisos para acceder a esta sección', 'error');
    return;
  }
  curSection = s;

  // Update visibility
  SECTIONS.forEach(id => {
    document.getElementById('section-' + id)?.classList.remove('active');
    document.querySelector(`[onclick="nav('${id}')"]`)?.classList.remove('active');
  });

  document.getElementById('section-' + s)?.classList.add('active');
  document.querySelector(`[onclick="nav('${s}')"]`)?.classList.add('active');

  // Update header
  document.getElementById('tb-title').textContent = TITLES[s];

  const btn = document.getElementById('tb-btn');
  const btnLbl = document.getElementById('tb-btn-lbl');

  if (BTN_LABELS[s]) {
    btn.style.display = '';
    btnLbl.textContent = BTN_LABELS[s];
  } else {
    btn.style.display = 'none';
  }

  // Module specific refresh logic
  const refreshFunctions = {
    dashboard: () => { renderDashboard(); if (typeof renderAuditRecent === 'function') renderAuditRecent(); },
    conductores: () => { fillCondSelects(); renderConductores(); },
    vehiculos: renderVehiculos,
    asignaciones: () => { fillAsigSelects(); renderKMHistorial(); renderHasig(); fillKmCondSelect(); },
    tareas: () => { fillTareaSelects(); renderTareas(); },
    asistencia: () => { fillAsisSelects(); renderAsistencia(); },
    historial: () => { if (typeof renderHistorial === 'function') renderHistorial(); },
    mensual: renderMensual
  };

  if (refreshFunctions[s]) {
    refreshFunctions[s]();
  }
}

/**
 * Opens the creation modal relevant to the current section
 */
function openPrimaryModal() {
  if (curSection === 'conductores') openCondModal();
  if (curSection === 'vehiculos') openVehModal();
  if (curSection === 'asistencia') openAsisModal();
}

/**
 * Modal management
 */
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Close modals when clicking outside
document.querySelectorAll('.modal-overlay').forEach(el => {
  el.addEventListener('click', e => {
    if (e.target === el) el.classList.remove('open');
  });
});

/**
 * Toast notifications
 * @param {string} msg 
 * @param {string} type - 'success' | 'error' | 'warning'
 */
function toast(msg, type = 'success') {
  const icons = { success: 'circle-check', error: 'circle-xmark', warning: 'triangle-exclamation' };
  const wrap = document.getElementById('toast-wrap');
  if (!wrap) return;

  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.innerHTML = `<i class="fas fa-${icons[type] || 'circle-info'}"></i> ${msg}`;

  wrap.appendChild(div);

  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transform = 'translateX(20px)';
    div.style.transition = 'all 0.3s ease';
    setTimeout(() => div.remove(), 300);
  }, 3600);
}

/**
 * Badge generators
 */
const ESTADO_C = { Activo: 'badge-green', Inactivo: 'badge-gray', 'De vacaciones': 'badge-blue', 'Con licencia médica': 'badge-amber', Suspendido: 'badge-red' };
const ESTADO_V = { Disponible: 'badge-green', Asignado: 'badge-blue', 'En mantenimiento': 'badge-amber', 'En taller': 'badge-amber', Averiado: 'badge-red', 'De baja': 'badge-gray' };
const ESTADO_T = { Pendiente: 'badge-gray', 'En progreso': 'badge-blue', Completada: 'badge-green' };
const ESTADO_R = { 'Conductor': 'badge-blue', 'Almacenero': 'badge-purple', 'Conductor + Almacenero': 'badge-amber' };

const badge = (cls, txt) => `<span class="badge ${cls}">${txt}</span>`;
const badgeC = e => badge(ESTADO_C[e] || 'badge-gray', e || '—');
const badgeV = e => badge(ESTADO_V[e] || 'badge-gray', e || '—');
const badgeT = e => badge(ESTADO_T[e] || 'badge-gray', e || '—');
const badgeR = e => {
  const lbl = e === 'Conductor' ? 'AUTISTA' : e === 'Almacenero' ? 'MAGAZZINO' : 'DOBLE FUNCIÓN';
  return badge(ESTADO_R[e] || 'badge-gray', lbl);
};

/**
 * Generates an alert badge based on days remaining
 * @param {number} days 
 * @returns {string}
 */
function badgeAlert(days, text = '') {
  let cls = 'badge-green';
  if (days <= 0) cls = 'badge-red';
  else if (days <= 15) cls = 'badge-amber';
  return `<span class="badge ${cls}">${text || (days <= 0 ? 'Vencido' : days <= 15 ? 'Próximo' : 'Vigente')}</span>`;
}

/**
 * Initializes UI based on user session
 */
function initUserUI() {
  const u = getSession();
  if (!u) return;

  // Profile Widget
  const nameEl = document.getElementById('u-name');
  const jobEl = document.getElementById('u-job');
  const photoEl = document.getElementById('u-photo');
  const roleEl = document.getElementById('u-role-badge');

  if (nameEl) nameEl.textContent = u.name;
  if (jobEl) jobEl.textContent = u.job;
  if (photoEl) photoEl.src = u.photo || 'https://i.pravatar.cc/150?u=' + u.user;
  if (roleEl) {
    roleEl.textContent = u.role;
    roleEl.className = 'badge ' + (u.role === 'ADMIN' ? 'badge-blue' : u.role === 'SUPERVISOR' ? 'badge-purple' : 'badge-gray');
  }

  // Dynamic Sidebar Menu
  SECTIONS.forEach(s => {
    const item = document.querySelector(`[onclick="nav('${s}')"]`);
    if (item) {
      if (!hasPermission(s)) {
        item.style.display = 'none';
      } else {
        item.style.display = 'flex';
      }
    }
  });

  // Hide labels if all children are hidden
  document.querySelectorAll('.nav-lbl').forEach(lbl => {
    let next = lbl.nextElementSibling;
    let hasVisible = false;
    while (next && next.classList.contains('nav-item')) {
      if (next.style.display !== 'none') hasVisible = true;
      next = next.nextElementSibling;
    }
    lbl.style.display = hasVisible ? 'block' : 'none';
  });
}

// Run init on load
document.addEventListener('DOMContentLoaded', initUserUI);
