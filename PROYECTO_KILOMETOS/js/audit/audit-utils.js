/**
 * KilómetrosPRO - Audit Utils
 * Constantes, iconos, colores y formatters para el módulo de historial.
 */

/* ─── Catálogo de módulos ─── */
const AUDIT_MODULES = {
  CONDUCTORES: 'Conductores',
  VEHICULOS:   'Vehículos',
  ASIGNACIONES:'Asignaciones',
  KM:          'Registro KM',
  TAREAS:      'Tareas',
  ASISTENCIA:  'Asistencia',
  USUARIOS:    'Usuarios',
  SISTEMA:     'Sistema'
};

/* ─── Tipos de evento (controla color e ícono) ─── */
const AUDIT_TYPES = {
  ASIGNACION:   'asignacion',
  MODIFICACION: 'modificacion',
  CAMBIO:       'cambio',
  ADVERTENCIA:  'advertencia',
  ELIMINACION:  'eliminacion',
  CREACION:     'creacion',
  LOGIN:        'login'
};

/* ─── Mapa tipo → estilo visual ─── */
const AUDIT_STYLE = {
  asignacion:   { color: 'green',  cls: 'audit-green',  icon: 'fa-link',           label: 'Asignación'   },
  creacion:     { color: 'green',  cls: 'audit-green',  icon: 'fa-circle-plus',    label: 'Creación'     },
  modificacion: { color: 'blue',   cls: 'audit-blue',   icon: 'fa-pen-to-square',  label: 'Modificación' },
  cambio:       { color: 'amber',  cls: 'audit-amber',  icon: 'fa-right-left',     label: 'Cambio'       },
  advertencia:  { color: 'orange', cls: 'audit-orange', icon: 'fa-triangle-exclamation', label: 'Advertencia' },
  eliminacion:  { color: 'red',    cls: 'audit-red',    icon: 'fa-trash',          label: 'Eliminación'  },
  login:        { color: 'blue',   cls: 'audit-blue',   icon: 'fa-right-to-bracket',label:'Acceso'       }
};

/**
 * Devuelve el estilo asociado a un tipo de evento.
 * @param {string} type
 */
function auditStyle(type) {
  return AUDIT_STYLE[type] || { color: 'gray', cls: 'audit-gray', icon: 'fa-circle-info', label: 'Evento' };
}

/**
 * Generador de id corto para registros de auditoría.
 * Evita depender de uid() (definido en utils.js) por orden de carga.
 */
function auditUid() {
  return 'a_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * Formatea fecha ISO -> DD/MM/YYYY.
 */
function auditFmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return d.toLocaleDateString('es-PE');
}

/**
 * Formatea fecha ISO -> HH:MM:SS.
 */
function auditFmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/**
 * Devuelve "hace X tiempo" en español, útil para feeds recientes.
 */
function auditRelativeTime(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff)) return '—';
  const s = Math.floor(diff / 1000);
  if (s < 60) return `hace ${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `hace ${d} d`;
  return auditFmtDate(iso);
}

/**
 * Escapa contenido para inyectarlo en HTML sin riesgo de XSS básico.
 */
function auditEsc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Calcula a qué fecha (YYYY-MM-DD) pertenece un ISO timestamp.
 */
function auditDayKey(iso) {
  if (!iso) return '';
  return new Date(iso).toISOString().slice(0, 10);
}

/**
 * Calcula la clave de semana ISO (YYYY-Www) para un ISO timestamp.
 */
function auditWeekKey(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((target - yearStart) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/**
 * Calcula clave de mes (YYYY-MM).
 */
function auditMonthKey(iso) {
  if (!iso) return '';
  return new Date(iso).toISOString().slice(0, 7);
}
