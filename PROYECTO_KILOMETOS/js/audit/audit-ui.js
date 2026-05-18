/**
 * KilómetrosPRO - Audit UI
 * Renderiza la vista "Historial Operativo": KPI cards, tabla cronológica,
 * timeline visual, filtros avanzados y paginación.
 *
 * Funciones globales expuestas:
 *   renderHistorial()         entrypoint que pinta toda la sección
 *   renderAuditTable()        sólo la tabla (con filtros activos)
 *   renderAuditTimeline()     sólo el timeline (con filtros activos)
 *   renderAuditCards()        sólo las tarjetas resumen
 *   renderAuditRecent()       feed compacto para el dashboard principal
 *   auditOnFilterChange()     handler de los inputs de filtro
 *   auditClearFilters()       resetea todos los filtros
 *   auditConfirmClear()       limpia todo el historial (con confirm)
 */

const AUDIT_PAGE_SIZE = 15;
let auditPage = 1;

/**
 * Lee el estado actual de los filtros desde el DOM.
 */
function auditReadFilters() {
  const $ = id => document.getElementById(id);
  return {
    search:    $('au-search')?.value.trim() || '',
    module:    $('au-f-module')?.value || '',
    type:      $('au-f-type')?.value || '',
    vehicleId: $('au-f-vehicle')?.value || '',
    driverId:  $('au-f-driver')?.value || '',
    userId:    $('au-f-user')?.value || '',
    from:      $('au-f-from')?.value || '',
    to:        $('au-f-to')?.value || ''
  };
}

/**
 * Aplica un rango de fechas según el preset elegido (hoy/semana/mes).
 */
function auditApplyPreset(preset) {
  const $ = id => document.getElementById(id);
  const today = new Date();
  const iso = d => d.toISOString().slice(0, 10);

  let from = '', to = iso(today);
  if (preset === 'today') {
    from = iso(today);
  } else if (preset === 'week') {
    const d = new Date(today); d.setDate(d.getDate() - 6);
    from = iso(d);
  } else if (preset === 'month') {
    const d = new Date(today); d.setDate(d.getDate() - 29);
    from = iso(d);
  } else if (preset === 'all') {
    from = '';
    to = '';
  }
  if ($('au-f-from')) $('au-f-from').value = from;
  if ($('au-f-to'))   $('au-f-to').value   = to;
  auditPage = 1;
  renderHistorial();
}

/**
 * Resetea todos los filtros.
 */
function auditClearFilters() {
  ['au-search','au-f-module','au-f-type','au-f-vehicle',
   'au-f-driver','au-f-user','au-f-from','au-f-to'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  auditPage = 1;
  renderHistorial();
}

/**
 * Cualquier cambio en un filtro recarga la vista.
 */
function auditOnFilterChange() {
  auditPage = 1;
  renderHistorial();
}

/**
 * Limpia el historial con confirmación previa.
 */
function auditConfirmClear() {
  if (!confirm('¿Eliminar TODOS los registros del historial operativo? Esta acción no se puede deshacer.')) return;
  clearAuditLogs();
  renderHistorial();
  if (typeof toast === 'function') toast('Historial operativo limpiado', 'warning');
}

/* ─── Selects dinámicos para filtros ─── */
function auditFillFilterSelects() {
  const $ = id => document.getElementById(id);
  // Módulos
  const modSel = $('au-f-module');
  if (modSel && modSel.options.length <= 1) {
    modSel.innerHTML = '<option value="">Todos los módulos</option>' +
      Object.values(AUDIT_MODULES).map(m => `<option value="${m}">${m}</option>`).join('');
  }
  // Tipos
  const tSel = $('au-f-type');
  if (tSel && tSel.options.length <= 1) {
    tSel.innerHTML = '<option value="">Todos los tipos</option>' +
      Object.entries(AUDIT_STYLE).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  }
  // Vehículos
  const vSel = $('au-f-vehicle');
  if (vSel) {
    const prev = vSel.value;
    const vehs = (typeof K !== 'undefined' && typeof db === 'function') ? db(K.veh) : [];
    vSel.innerHTML = '<option value="">Todos los vehículos</option>' +
      vehs.map(v => `<option value="${v.id}">${auditEsc(v.placa)} — ${auditEsc(v.marca || '')}</option>`).join('');
    vSel.value = prev;
  }
  // Conductores
  const dSel = $('au-f-driver');
  if (dSel) {
    const prev = dSel.value;
    const conds = (typeof K !== 'undefined' && typeof db === 'function') ? db(K.cond) : [];
    dSel.innerHTML = '<option value="">Todos los conductores</option>' +
      conds.map(c => `<option value="${c.id}">${auditEsc(c.nombres)} ${auditEsc(c.apellidos)}</option>`).join('');
    dSel.value = prev;
  }
  // Usuarios (deducidos del propio historial + tabla users)
  const uSel = $('au-f-user');
  if (uSel) {
    const prev = uSel.value;
    const set = new Map();
    if (typeof K !== 'undefined' && typeof db === 'function') {
      db(K.users).forEach(u => set.set(u.id, u.name || u.user));
    }
    getAuditLogs().forEach(l => {
      if (l.userId && !set.has(l.userId)) set.set(l.userId, l.user);
    });
    uSel.innerHTML = '<option value="">Todos los usuarios</option>' +
      Array.from(set.entries()).map(([id, name]) =>
        `<option value="${auditEsc(id)}">${auditEsc(name)}</option>`).join('');
    uSel.value = prev;
  }
}

/* ─── Tarjetas resumen ─── */
function renderAuditCards() {
  const wrap = document.getElementById('au-cards');
  if (!wrap) return;

  const all = getAuditLogs();
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayLogs = all.filter(l => l.fecha === todayKey);

  const count = (type) => todayLogs.filter(l => l.type === type).length;

  const last = all[0];
  const lastTxt = last
    ? `${auditRelativeTime(last.createdAt)} · ${auditEsc(last.user)}`
    : 'Sin actividad';

  wrap.innerHTML = `
    <div class="card audit-card-anim">
      <div class="card-icon ci-blue"><i class="fas fa-bolt"></i></div>
      <div class="card-val">${todayLogs.length}</div>
      <div class="card-lbl">Cambios del día</div>
    </div>
    <div class="card audit-card-anim">
      <div class="card-icon ci-green"><i class="fas fa-link"></i></div>
      <div class="card-val">${count('asignacion') + count('creacion')}</div>
      <div class="card-lbl">Asignaciones / Altas hoy</div>
    </div>
    <div class="card audit-card-anim">
      <div class="card-icon ci-amber"><i class="fas fa-right-left"></i></div>
      <div class="card-val">${count('modificacion') + count('cambio')}</div>
      <div class="card-lbl">Modificaciones hoy</div>
    </div>
    <div class="card audit-card-anim">
      <div class="card-icon ci-red"><i class="fas fa-trash"></i></div>
      <div class="card-val">${count('eliminacion')}</div>
      <div class="card-lbl">Eliminaciones hoy</div>
    </div>
    <div class="card audit-card-anim">
      <div class="card-icon ci-purple"><i class="fas fa-database"></i></div>
      <div class="card-val">${all.length}</div>
      <div class="card-lbl">Total histórico</div>
    </div>
    <div class="card audit-card-anim">
      <div class="card-icon ci-cyan"><i class="fas fa-clock-rotate-left"></i></div>
      <div class="card-val" style="font-size:14px;line-height:1.3">${lastTxt}</div>
      <div class="card-lbl">Última modificación</div>
    </div>
  `;
}

/* ─── Tabla cronológica ─── */
function renderAuditTable() {
  const tbody = document.getElementById('au-tbody');
  const info  = document.getElementById('au-page-info');
  const pager = document.getElementById('au-pager');
  if (!tbody) return;

  const logs = getAuditLogs(auditReadFilters());
  const totalPages = Math.max(1, Math.ceil(logs.length / AUDIT_PAGE_SIZE));
  if (auditPage > totalPages) auditPage = totalPages;

  const slice = logs.slice((auditPage - 1) * AUDIT_PAGE_SIZE, auditPage * AUDIT_PAGE_SIZE);

  if (!logs.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty"><i class="fas fa-clock-rotate-left"></i><p>Sin registros que coincidan con los filtros.</p></div></td></tr>`;
  } else {
    tbody.innerHTML = slice.map(l => {
      const st = auditStyle(l.type);
      const route = (l.oldRoute || l.newRoute)
        ? `<span class="audit-route">${auditEsc(l.oldRoute || '—')} <i class="fas fa-arrow-right"></i> ${auditEsc(l.newRoute || '—')}</span>`
        : '—';
      const estado = (l.oldValue || l.newValue || l.status)
        ? (l.status
            ? `<span class="badge ${st.cls}-badge">${auditEsc(l.status)}</span>`
            : `<span class="audit-state">${auditEsc(l.oldValue || '—')} <i class="fas fa-arrow-right"></i> ${auditEsc(l.newValue || '—')}</span>`)
        : '—';
      return `<tr class="audit-row ${st.cls}-row">
        <td>${auditEsc(auditFmtDate(l.createdAt))}</td>
        <td><strong>${auditEsc(l.hora || '')}</strong></td>
        <td>${l.vehicleName ? `<span class="badge badge-blue">${auditEsc(l.vehicleName)}</span>` : '—'}</td>
        <td>
          <span class="audit-pill ${st.cls}"><i class="fas ${st.icon}"></i> ${auditEsc(st.label)}</span>
          <div class="audit-action-txt">${auditEsc(l.action)}</div>
          <div class="audit-mod-txt">${auditEsc(l.module)}</div>
        </td>
        <td>${auditEsc(l.user)}<br><span class="audit-role">${auditEsc(l.userRole || '')}</span></td>
        <td>${estado}</td>
        <td>${route}</td>
        <td>${auditEsc(l.observation || '—')}</td>
      </tr>`;
    }).join('');
  }

  if (info)  info.textContent  = `Mostrando ${slice.length} de ${logs.length} · Página ${auditPage}/${totalPages}`;
  if (pager) pager.innerHTML = `
    <button class="btn btn-secondary btn-sm" ${auditPage<=1?'disabled':''} onclick="auditPage=1;renderHistorial()"><i class="fas fa-angles-left"></i></button>
    <button class="btn btn-secondary btn-sm" ${auditPage<=1?'disabled':''} onclick="auditPage--;renderHistorial()"><i class="fas fa-angle-left"></i></button>
    <span style="font-size:12px;color:var(--text-muted);padding:0 8px">${auditPage} / ${totalPages}</span>
    <button class="btn btn-secondary btn-sm" ${auditPage>=totalPages?'disabled':''} onclick="auditPage++;renderHistorial()"><i class="fas fa-angle-right"></i></button>
    <button class="btn btn-secondary btn-sm" ${auditPage>=totalPages?'disabled':''} onclick="auditPage=${totalPages};renderHistorial()"><i class="fas fa-angles-right"></i></button>
  `;
}

/* ─── Timeline visual ─── */
function renderAuditTimeline() {
  const wrap = document.getElementById('au-timeline');
  if (!wrap) return;

  const filters = auditReadFilters();
  const logs = getAuditLogs(filters).slice(0, 25);

  if (!logs.length) {
    wrap.innerHTML = `<div class="empty" style="padding:24px"><i class="fas fa-stream"></i><p>Sin eventos en el rango seleccionado.</p></div>`;
    return;
  }

  // Agrupado por día
  const groups = {};
  logs.forEach(l => {
    (groups[l.fecha] = groups[l.fecha] || []).push(l);
  });

  wrap.innerHTML = Object.keys(groups).sort().reverse().map(day => `
    <div class="audit-tl-day">
      <div class="audit-tl-day-lbl"><i class="fas fa-calendar-day"></i> ${auditFmtDate(day)}</div>
      <ul class="audit-tl">
        ${groups[day].map(l => {
          const st = auditStyle(l.type);
          const details = [];
          if (l.vehicleName) details.push(`<i class="fas fa-truck"></i> ${auditEsc(l.vehicleName)}`);
          if (l.driverName)  details.push(`<i class="fas fa-user"></i> ${auditEsc(l.driverName)}`);
          if (l.oldValue || l.newValue) details.push(`<i class="fas fa-right-left"></i> ${auditEsc(l.oldValue || '—')} → ${auditEsc(l.newValue || '—')}`);
          if (l.oldRoute || l.newRoute) details.push(`<i class="fas fa-route"></i> ${auditEsc(l.oldRoute || '—')} → ${auditEsc(l.newRoute || '—')}`);
          return `
            <li class="audit-tl-item ${st.cls}">
              <span class="audit-tl-dot"><i class="fas ${st.icon}"></i></span>
              <div class="audit-tl-body">
                <div class="audit-tl-head">
                  <strong>${auditEsc(l.hora)}</strong>
                  <span class="audit-pill ${st.cls}">${auditEsc(st.label)}</span>
                  <span class="audit-tl-mod">${auditEsc(l.module)}</span>
                </div>
                <div class="audit-tl-action">${auditEsc(l.action)}</div>
                ${details.length ? `<div class="audit-tl-meta">${details.join(' · ')}</div>` : ''}
                ${l.observation ? `<div class="audit-tl-obs">${auditEsc(l.observation)}</div>` : ''}
                <div class="audit-tl-foot"><i class="fas fa-user-tie"></i> ${auditEsc(l.user)} · ${auditEsc(l.userRole || '')}</div>
              </div>
            </li>`;
        }).join('')}
      </ul>
    </div>
  `).join('');
}

/* ─── Feed compacto para el dashboard ─── */
function renderAuditRecent() {
  const wrap = document.getElementById('dash-recent');
  if (!wrap) return;

  const logs = getAuditLogs().slice(0, 6);
  if (!logs.length) {
    wrap.innerHTML = `<div class="empty" style="padding:18px"><i class="fas fa-stream"></i><p>Aún no hay actividad reciente.</p></div>`;
    return;
  }
  wrap.innerHTML = `<ul class="audit-tl audit-tl-compact">
    ${logs.map(l => {
      const st = auditStyle(l.type);
      return `<li class="audit-tl-item ${st.cls}">
        <span class="audit-tl-dot"><i class="fas ${st.icon}"></i></span>
        <div class="audit-tl-body">
          <div class="audit-tl-head">
            <strong>${auditEsc(auditFmtDate(l.createdAt))} · ${auditEsc(l.hora)}</strong>
            <span class="audit-pill ${st.cls}">${auditEsc(st.label)}</span>
          </div>
          <div class="audit-tl-action">${auditEsc(l.action)}</div>
          <div class="audit-tl-foot">
            ${l.vehicleName ? `<i class="fas fa-truck"></i> ${auditEsc(l.vehicleName)} · ` : ''}
            <i class="fas fa-user-tie"></i> ${auditEsc(l.user)}
          </div>
        </div>
      </li>`;
    }).join('')}
  </ul>`;
}

/* ─── Entrypoint principal ─── */
function renderHistorial() {
  auditFillFilterSelects();
  renderAuditCards();
  renderAuditTable();
  renderAuditTimeline();
}

/* ─── Refresco en vivo ─── */
window.addEventListener('audit:new', () => {
  // Si la sección está visible, refresca todo. Si no, solo el feed del dashboard.
  const sec = document.getElementById('section-historial');
  if (sec && sec.classList.contains('active')) renderHistorial();
  renderAuditRecent();
});
window.addEventListener('audit:clear', () => {
  renderAuditRecent();
  renderHistorial();
});

// Exposición global (defensivo)
window.renderHistorial      = renderHistorial;
window.renderAuditTable     = renderAuditTable;
window.renderAuditTimeline  = renderAuditTimeline;
window.renderAuditCards     = renderAuditCards;
window.renderAuditRecent    = renderAuditRecent;
window.auditOnFilterChange  = auditOnFilterChange;
window.auditClearFilters    = auditClearFilters;
window.auditApplyPreset     = auditApplyPreset;
window.auditConfirmClear    = auditConfirmClear;

/* Pinta el feed de actividad reciente al cargar la página (vista por defecto = dashboard) */
document.addEventListener('DOMContentLoaded', () => {
  // Diferido para que ui.js / app.js terminen de inicializar el DOM dinámico
  setTimeout(renderAuditRecent, 0);
});
