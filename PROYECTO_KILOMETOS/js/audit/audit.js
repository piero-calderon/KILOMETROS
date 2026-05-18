/**
 * KilómetrosPRO - Audit Core
 * API pública del sistema de historial operativo.
 *
 * Funciones globales expuestas:
 *   addAuditLog(entry)
 *   getAuditLogs(filters?)
 *   clearAuditLogs()
 *   auditDiff(prev, next, fields)   ← genera observación legible
 *
 * Eventos personalizados:
 *   window dispara 'audit:new'   cuando se agrega un registro
 *   window dispara 'audit:clear' cuando se vacía el historial
 */

/**
 * Lee el usuario activo desde la sesión sin forzar dependencia dura
 * sobre auth.js (que también consume este módulo).
 */
function auditCurrentUser() {
  try {
    if (typeof getSession === 'function') {
      const u = getSession();
      if (u) return { id: u.id, name: u.name || u.user, role: u.role || 'USUARIO' };
    }
  } catch (e) { /* getSession aún no disponible */ }

  const raw = sessionStorage.getItem('kp_session') || localStorage.getItem('kp_session');
  if (!raw) return { id: null, name: 'Sistema', role: 'SYS' };
  try {
    const u = JSON.parse(raw);
    return { id: u.id, name: u.name || u.user, role: u.role || 'USUARIO' };
  } catch (e) {
    return { id: null, name: 'Sistema', role: 'SYS' };
  }
}

/**
 * Resuelve nombre de vehículo (placa) a partir de un vehId.
 */
function auditVehName(vehId) {
  if (!vehId) return '';
  try {
    if (typeof K !== 'undefined' && typeof db === 'function') {
      const v = db(K.veh).find(x => x.id === vehId);
      if (v) return v.placa + (v.marca ? ` · ${v.marca}` : '');
    }
  } catch (e) { /* storage aún no inicializado */ }
  return vehId;
}

/**
 * Resuelve nombre de conductor a partir de su id.
 */
function auditCondName(condId) {
  if (!condId) return '';
  try {
    if (typeof K !== 'undefined' && typeof db === 'function') {
      const c = db(K.cond).find(x => x.id === condId);
      if (c) return `${c.nombres} ${c.apellidos}`;
    }
  } catch (e) { /* idem */ }
  return condId;
}

/**
 * Registra un evento en el historial operativo.
 *
 * @param {Object} entry
 * @param {string} entry.module       - Uno de AUDIT_MODULES
 * @param {string} entry.action       - Texto corto: "Creación de vehículo"
 * @param {string} [entry.type]       - Uno de AUDIT_TYPES (define color/ícono)
 * @param {string} [entry.vehicleId]
 * @param {string} [entry.vehicleName]
 * @param {string} [entry.driverId]
 * @param {string} [entry.driverName]
 * @param {string} [entry.oldValue]
 * @param {string} [entry.newValue]
 * @param {string} [entry.oldRoute]
 * @param {string} [entry.newRoute]
 * @param {string} [entry.status]
 * @param {string} [entry.observation]
 * @returns {Object} el registro completo persistido
 */
function addAuditLog(entry) {
  if (!entry || typeof entry !== 'object') return null;

  const user   = auditCurrentUser();
  const nowIso = new Date().toISOString();
  const type   = entry.type || AUDIT_TYPES.MODIFICACION;
  const style  = auditStyle(type);

  const log = {
    id:           auditUid(),
    module:       entry.module || AUDIT_MODULES.SISTEMA,
    action:       entry.action || 'Evento sin descripción',
    type:         type,
    color:        style.color,

    vehicleId:    entry.vehicleId   || null,
    vehicleName:  entry.vehicleName || (entry.vehicleId ? auditVehName(entry.vehicleId) : ''),
    driverId:     entry.driverId    || null,
    driverName:   entry.driverName  || (entry.driverId  ? auditCondName(entry.driverId) : ''),

    userId:       user.id,
    user:         user.name,
    userRole:     user.role,

    oldValue:     entry.oldValue   || '',
    newValue:     entry.newValue   || '',
    oldRoute:     entry.oldRoute   || '',
    newRoute:     entry.newRoute   || '',
    status:       entry.status     || '',
    observation:  entry.observation|| '',

    createdAt:    nowIso,
    fecha:        nowIso.slice(0, 10),
    hora:         nowIso.slice(11, 19)
  };

  auditPush(log);

  // Notifica a la UI para refrescos en vivo (dashboard, tabla, timeline)
  try {
    window.dispatchEvent(new CustomEvent('audit:new', { detail: log }));
  } catch (e) { /* CustomEvent no soportado: silencioso */ }

  return log;
}

/**
 * Devuelve el historial completo, ordenado por fecha desc.
 *
 * @param {Object} [filters]
 * @param {string} [filters.module]
 * @param {string} [filters.type]
 * @param {string} [filters.userId]
 * @param {string} [filters.vehicleId]
 * @param {string} [filters.driverId]
 * @param {string} [filters.from]   YYYY-MM-DD
 * @param {string} [filters.to]     YYYY-MM-DD
 * @param {string} [filters.search] texto libre
 */
function getAuditLogs(filters = {}) {
  let logs = auditReadAll().slice();
  logs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  if (filters.module)    logs = logs.filter(l => l.module === filters.module);
  if (filters.type)      logs = logs.filter(l => l.type === filters.type);
  if (filters.userId)    logs = logs.filter(l => l.userId === filters.userId);
  if (filters.vehicleId) logs = logs.filter(l => l.vehicleId === filters.vehicleId);
  if (filters.driverId)  logs = logs.filter(l => l.driverId === filters.driverId);

  if (filters.from) logs = logs.filter(l => (l.fecha || '') >= filters.from);
  if (filters.to)   logs = logs.filter(l => (l.fecha || '') <= filters.to);

  if (filters.search) {
    const q = filters.search.toLowerCase();
    logs = logs.filter(l =>
      (l.action || '').toLowerCase().includes(q) ||
      (l.user || '').toLowerCase().includes(q) ||
      (l.vehicleName || '').toLowerCase().includes(q) ||
      (l.driverName || '').toLowerCase().includes(q) ||
      (l.observation || '').toLowerCase().includes(q) ||
      (l.oldValue || '').toLowerCase().includes(q) ||
      (l.newValue || '').toLowerCase().includes(q)
    );
  }

  return logs;
}

/**
 * Vacía todos los registros (operación destructiva, pide confirmación
 * únicamente desde la UI; aquí es silenciosa para permitir scripting).
 */
function clearAuditLogs() {
  auditReset();
  try {
    window.dispatchEvent(new CustomEvent('audit:clear'));
  } catch (e) { /* silencioso */ }
}

/**
 * Compara dos objetos y devuelve un string descriptivo de los campos
 * que cambiaron. Útil para construir `observation` en ediciones.
 *
 * @param {Object} prev
 * @param {Object} next
 * @param {Array<{key:string,label:string}>} fields
 */
function auditDiff(prev, next, fields) {
  if (!prev || !next || !Array.isArray(fields)) return '';
  const changes = [];
  fields.forEach(({ key, label }) => {
    const a = prev[key] ?? '';
    const b = next[key] ?? '';
    if (String(a) !== String(b)) {
      changes.push(`${label}: "${a || '—'}" → "${b || '—'}"`);
    }
  });
  return changes.join(' · ');
}

// Exposición global explícita (defensivo si algún script altera el scope)
window.addAuditLog    = addAuditLog;
window.getAuditLogs   = getAuditLogs;
window.clearAuditLogs = clearAuditLogs;
window.auditDiff      = auditDiff;
