/**
 * KilómetrosPRO - Authentication & RBAC
 * Handles sessions, roles and route protection
 */

const SESSION_KEY = 'kp_session';

/**
 * Checks if a user is logged in
 * @returns {Object|null} User data or null
 */
function getSession() {
  const session = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
  return session ? JSON.parse(session) : null;
}

/**
 * Validates credentials and creates a session
 * @param {string} user 
 * @param {string} pass 
 * @param {boolean} remember 
 * @returns {boolean}
 */
function login(user, pass, remember = false) {
  const users = db(K.users);
  const u = users.find(x => x.user === user && x.pass === pass);

  if (u) {
    const sessionData = { ...u, loginTime: new Date().toISOString() };
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(SESSION_KEY, JSON.stringify(sessionData));

    // Log audit (legacy)
    const audit = db(K.audit);
    audit.push({ userId: u.id, action: 'LOGIN', time: new Date().toISOString(), role: u.role });
    saveDB(K.audit, audit);

    // Log audit (sistema unificado)
    if (typeof addAuditLog === 'function') {
      addAuditLog({
        module: AUDIT_MODULES.USUARIOS,
        type: AUDIT_TYPES.LOGIN,
        action: `Inicio de sesión: ${u.name}`,
        status: u.role,
        observation: remember ? 'Sesión persistente activada' : 'Sesión de navegador'
      });
    }

    return true;
  }
  return false;
}

/**
 * Destroys the current session
 */
function logout() {
  if (typeof addAuditLog === 'function') {
    addAuditLog({
      module: AUDIT_MODULES.USUARIOS,
      type: AUDIT_TYPES.LOGIN,
      action: 'Cierre de sesión',
      observation: 'El usuario salió manualmente del sistema'
    });
  }
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = 'login.html';
}

/**
 * Checks permissions for a specific section
 * @param {string} section 
 * @returns {boolean}
 */
function hasPermission(section) {
  const u = getSession();
  if (!u) return false;
  if (u.role === 'ADMIN') return true;

  const perms = {
    SUPERVISOR: ['dashboard', 'vehiculos', 'conductores', 'asignaciones', 'tareas', 'asistencia', 'historial', 'mensual'],
    USUARIO: ['dashboard', 'tareas', 'asistencia', 'asignaciones'] // Only personal data
  };

  return (perms[u.role] || []).includes(section);
}

/**
 * Protects the current page
 */
function protectRoute() {
  const u = getSession();
  const isLoginPage = window.location.pathname.endsWith('login.html');

  if (!u && !isLoginPage) {
    window.location.href = 'login.html';
  } else if (u && isLoginPage) {
    window.location.href = 'index.html';
  }
}

// Auto-protect on load
protectRoute();
