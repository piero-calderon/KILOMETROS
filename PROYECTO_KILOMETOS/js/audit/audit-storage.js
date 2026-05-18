/**
 * KilómetrosPRO - Audit Storage Layer
 * Capa de persistencia exclusiva del historial operativo.
 * Usa una clave aislada (kp_audit_logs) para no colisionar con
 * el log heredado de login almacenado en kp_audit (auth.js).
 */

const AUDIT_KEY = 'kp_audit_logs';
const AUDIT_MAX = 5000; // tope de seguridad para no saturar localStorage

/**
 * Lee todos los registros del historial desde localStorage.
 * @returns {Array<Object>}
 */
function auditReadAll() {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('[audit] error leyendo storage:', e);
    return [];
  }
}

/**
 * Escribe la lista completa de registros aplicando el tope AUDIT_MAX.
 * @param {Array<Object>} list
 */
function auditWriteAll(list) {
  try {
    const trimmed = list.length > AUDIT_MAX ? list.slice(-AUDIT_MAX) : list;
    localStorage.setItem(AUDIT_KEY, JSON.stringify(trimmed));
  } catch (e) {
    console.error('[audit] error guardando storage:', e);
  }
}

/**
 * Inserta un único registro al final de la lista.
 * @param {Object} entry
 */
function auditPush(entry) {
  const list = auditReadAll();
  list.push(entry);
  auditWriteAll(list);
}

/**
 * Vacía por completo el historial operativo.
 */
function auditReset() {
  localStorage.removeItem(AUDIT_KEY);
}

// Inicialización: garantizamos que la clave exista para evitar `null`
if (localStorage.getItem(AUDIT_KEY) === null) {
  auditWriteAll([]);
}
