/**
 * KilómetrosPRO - Storage Layer
 * Manages all interactions with LocalStorage
 */

const K = {
  cond: 'kp_conductores',
  veh: 'kp_vehiculos',
  asig: 'kp_asignaciones',
  hasig: 'kp_historial_asig',
  km: 'kp_registros_km',
  tar: 'kp_tareas',
  asis: 'kp_asistencia',
  users: 'kp_users',
  audit: 'kp_audit'
};

/**
 * Retrieves data from localStorage by key
 * @param {string} key 
 * @returns {Array}
 */
function db(key) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error(`Error reading from storage (${key}):`, error);
    return [];
  }
}

/**
 * Saves data to localStorage
 * @param {string} key 
 * @param {any} data 
 */
function saveDB(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error(`Error saving to storage (${key}):`, error);
  }
}

/**
 * Initializes storage with default data if empty
 */
function initStorage() {
  const ls = (k) => localStorage.getItem(k);

  if (!ls(K.cond)) saveDB(K.cond, []);
  if (!ls(K.veh)) saveDB(K.veh, []);
  if (!ls(K.asig)) saveDB(K.asig, []);
  if (!ls(K.hasig)) saveDB(K.hasig, []);
  if (!ls(K.km)) saveDB(K.km, []);
  if (!ls(K.tar)) saveDB(K.tar, []);
  if (!ls(K.asis)) saveDB(K.asis, []);
  if (!ls(K.audit)) saveDB(K.audit, []);

  if (!ls(K.users)) {
    const defaultUsers = [
      { id: 'u1', user: 'admin', pass: 'admin123', name: 'Administrador', role: 'ADMIN', photo: 'https://i.pravatar.cc/150?u=admin', job: 'Gerente de Operaciones' },
      { id: 'u2', user: 'super', pass: 'super123', name: 'Supervisor', role: 'SUPERVISOR', photo: 'https://i.pravatar.cc/150?u=super', job: 'Jefe de Patio' },
      { id: 'u3', user: 'user', pass: 'user123', name: 'Conductor Prueba', role: 'USUARIO', photo: 'https://i.pravatar.cc/150?u=user', job: 'Conductor A-IIIc', condId: null }
    ];
    saveDB(K.users, defaultUsers);
  }
}

// Run initialization
initStorage();
