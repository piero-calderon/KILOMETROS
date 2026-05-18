/**
 * KilómetrosPRO - Utilities
 * Shared helper functions
 */

/**
 * Generates a unique identifier
 * @returns {string}
 */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/**
 * Returns today's date in YYYY-MM-DD format
 * @returns {string}
 */
function today() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Formats a date string to local Peruvian format (DD/MM/YYYY)
 * @param {string} d - Date string (YYYY-MM-DD)
 * @returns {string}
 */
function fmtDate(d) {
  if (!d) return '—';
  const [year, month, day] = d.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Formats a ISO datetime string to local format
 * @param {string} dt 
 * @returns {string}
 */
function fmtDT(dt) {
  return dt ? new Date(dt).toLocaleString('es-PE') : '—';
}

/**
 * Gets the full name of a conductor by ID
 * @param {string} id 
 * @returns {string}
 */
function condName(id) {
  const c = db(K.cond).find(x => x.id === id);
  return c ? `${c.nombres} ${c.apellidos}` : '—';
}

/**
 * Gets the plate of a vehicle by ID
 * @param {string} id 
 * @returns {string}
 */
function vehPlaca(id) {
  const v = db(K.veh).find(x => x.id === id);
  return v ? v.placa : '—';
}

/**
 * Calculates a future date based on months
 * @param {string} date - ISO date string
 * @param {number} months 
 * @returns {string} - ISO date string
 */
function addMonths(date, months) {
  if (!date) return '';
  const d = new Date(date + 'T00:00:00');
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}

/**
 * Calculates days between two dates
 * @param {string} d1 - Date string
 * @param {string} d2 - Date string
 * @returns {number}
 */
function diffDays(d1, d2 = today()) {
  if (!d1) return 0;
  const t1 = new Date(d1 + 'T00:00:00').getTime();
  const t2 = new Date(d2 + 'T00:00:00').getTime();
  return Math.ceil((t1 - t2) / 86400000);
}

/**
 * Calculates next review date based on frequency
 * @param {string} lastDate 
 * @param {string} freq 
 * @returns {string}
 */
function calcNextReview(lastDate, freq) {
  if (!lastDate || !freq) return '';
  const map = { 'Mensual': 1, 'Cada 3 meses': 3, 'Cada 6 meses': 6, 'Anual': 12 };
  if (map[freq]) return addMonths(lastDate, map[freq]);
  return ''; // Personalizado or empty
}
