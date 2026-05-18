/**
 * KilómetrosPRO - Main Application Logic
 * Contains module specific business logic
 */

// ─── CONDUCTORES ─────────────────────────────────────────────────────────────

function openCondModal(id = null) {
  ['id', 'nombres', 'apellidos', 'dni', 'tel', 'lic', 'venc', 'ingreso', 'email'].forEach(f => {
    const el = document.getElementById('c-' + f); if (el) el.value = '';
  });
  document.getElementById('c-cat').value = 'B-I';
  document.getElementById('c-estado').value = 'Activo';
  document.getElementById('c-role').value = 'Conductor';

  if (id) {
    const c = db(K.cond).find(x => x.id === id);
    if (!c) return;
    document.getElementById('c-id').value = c.id;
    document.getElementById('c-nombres').value = c.nombres || '';
    document.getElementById('c-apellidos').value = c.apellidos || '';
    document.getElementById('c-dni').value = c.dni || '';
    document.getElementById('c-tel').value = c.tel || '';
    document.getElementById('c-lic').value = c.lic || '';
    document.getElementById('c-cat').value = c.cat || 'B-I';
    document.getElementById('c-venc').value = c.venc || '';
    document.getElementById('c-ingreso').value = c.ingreso || '';
    document.getElementById('c-estado').value = c.estado || 'Activo';
    document.getElementById('c-role').value = c.role || 'Conductor';
    document.getElementById('c-email').value = c.email || '';
    document.getElementById('mc-title').textContent = 'Editar Conductor';
  } else {
    document.getElementById('mc-title').textContent = 'Registrar Conductor';
    document.getElementById('c-dni').value = '00000000';
    document.getElementById('c-tel').value = '+39';
    document.getElementById('c-ingreso').value = today();
  }
  openModal('modal-c');
}

function saveConductor() {
  const nombres = document.getElementById('c-nombres');
  const apellidos = document.getElementById('c-apellidos');
  const tel = document.getElementById('c-tel');

  // Reset validation styles
  [nombres, apellidos, tel].forEach(el => el.classList.remove('invalid'));

  const valN = nombres.value.trim();
  const valA = apellidos.value.trim();
  const valT = tel.value.trim();

  let errors = [];

  if (!valN) { errors.push('Nombres obligatorios'); nombres.classList.add('invalid'); }
  if (!valA) { errors.push('Apellidos obligatorios'); apellidos.classList.add('invalid'); }

  // Validación Teléfono Italiano (+39 + 10 dígitos)
  const phoneBody = valT.replace('+39', '');
  if (!valT.startsWith('+39') || phoneBody.length !== 10 || isNaN(phoneBody)) {
    errors.push('Teléfono debe ser +39 seguido de 10 números');
    tel.classList.add('invalid');
  }

  if (errors.length > 0) {
    toast(errors[0], 'error');
    return;
  }

  const dni = document.getElementById('c-dni').value.trim() || '00000000';

  const id = document.getElementById('c-id').value;
  const data = db(K.cond);

  if (!id && data.some(x => x.dni === dni)) {
    toast('Ya existe un conductor con ese DNI', 'error');
    return;
  }

  const obj = {
    id: id || uid(),
    nombres: valN, apellidos: valA, dni,
    tel: valT,
    lic: document.getElementById('c-lic').value.trim(),
    cat: document.getElementById('c-cat').value,
    venc: document.getElementById('c-venc').value,
    ingreso: document.getElementById('c-ingreso').value,
    estado: document.getElementById('c-estado').value,
    role: document.getElementById('c-role').value,
    email: document.getElementById('c-email').value.trim(),
  };

  let prev = null;
  if (id) {
    const i = data.findIndex(x => x.id === id);
    if (i >= 0) { prev = { ...data[i] }; data[i] = { ...data[i], ...obj }; }
  } else {
    data.push(obj);
  }

  saveDB(K.cond, data);
  closeModal('modal-c');
  renderConductores();

  // Refresh all selects that depend on conductors
  fillAsigSelects();
  fillKmCondSelect();
  fillTareaSelects();
  fillAsisSelects();

  // Auditoría
  if (id) {
    const diff = auditDiff(prev, obj, [
      { key: 'nombres',  label: 'Nombres' },
      { key: 'apellidos',label: 'Apellidos' },
      { key: 'tel',      label: 'Teléfono' },
      { key: 'lic',      label: 'Licencia' },
      { key: 'cat',      label: 'Categoría' },
      { key: 'venc',     label: 'Vencimiento' },
      { key: 'role',     label: 'Función' },
      { key: 'email',    label: 'Email' },
      { key: 'estado',   label: 'Estado' }
    ]);
    addAuditLog({
      module: AUDIT_MODULES.CONDUCTORES,
      type: prev && prev.estado !== obj.estado ? AUDIT_TYPES.CAMBIO : AUDIT_TYPES.MODIFICACION,
      action: `Edición de conductor: ${obj.nombres} ${obj.apellidos}`,
      driverId: obj.id,
      driverName: `${obj.nombres} ${obj.apellidos}`,
      oldValue: prev ? prev.estado : '',
      newValue: obj.estado,
      status: obj.estado,
      observation: diff || 'Datos del conductor actualizados'
    });
  } else {
    addAuditLog({
      module: AUDIT_MODULES.CONDUCTORES,
      type: AUDIT_TYPES.CREACION,
      action: `Alta de conductor: ${obj.nombres} ${obj.apellidos}`,
      driverId: obj.id,
      driverName: `${obj.nombres} ${obj.apellidos}`,
      newValue: obj.estado,
      status: obj.estado,
      observation: `DNI ${obj.dni} · ${obj.role} · Cat. ${obj.cat || '—'}`
    });
  }

  toast(id ? 'Conductor actualizado' : 'Conductor registrado', 'success');
}

function delConductor(id) {
  if (!confirm('¿Eliminar este conductor? Se eliminará su asignación de vehículo.')) return;

  const target = db(K.cond).find(x => x.id === id);
  const asigAfectada = db(K.asig).find(a => a.condId === id);

  const asigs = db(K.asig).filter(a => a.condId !== id);
  saveDB(K.asig, asigs);
  saveDB(K.cond, db(K.cond).filter(x => x.id !== id));

  renderConductores();

  // Refresh all selects that depend on conductors
  fillAsigSelects();
  fillKmCondSelect();
  fillTareaSelects();
  fillAsisSelects();

  if (target) {
    addAuditLog({
      module: AUDIT_MODULES.CONDUCTORES,
      type: AUDIT_TYPES.ELIMINACION,
      action: `Eliminación de conductor: ${target.nombres} ${target.apellidos}`,
      driverId: target.id,
      driverName: `${target.nombres} ${target.apellidos}`,
      vehicleId: asigAfectada ? asigAfectada.vehId : null,
      oldValue: target.estado,
      observation: asigAfectada
        ? `Se liberó la asignación con el vehículo ${auditVehName(asigAfectada.vehId)}`
        : 'Conductor sin asignación activa'
    });
  }

  toast('Conductor eliminado', 'warning');
}

function renderConductores() {
  const q = (document.getElementById('search-c')?.value || '').toLowerCase();
  const fRole = document.getElementById('f-role-c')?.value;

  let conductores = db(K.cond);
  
  if (fRole) {
    conductores = conductores.filter(c => c.role === fRole);
  }

  if (q) {
    conductores = conductores.filter(c => 
      `${c.nombres} ${c.apellidos} ${c.dni}`.toLowerCase().includes(q)
    );
  }

  const asigs = db(K.asig);
  const vehs = db(K.veh);
  const tbody = document.getElementById('tb-conductores');
  if (!tbody) return;

  if (!conductores.length) {
    tbody.innerHTML = `<tr><td colspan="10"><div class="empty"><i class="fas fa-id-card"></i><p>No hay conductores registrados.</p></div></td></tr>`;
    return;
  }

  const hoy = new Date();
  tbody.innerHTML = conductores.map(c => {
    const asig = asigs.find(a => a.condId === c.id);
    const veh = asig ? vehs.find(v => v.id === asig.vehId) : null;
    let vencEl = '—';

    if (c.venc) {
      const vd = new Date(c.venc + 'T00:00:00');
      const dias = Math.ceil((vd - hoy) / 86400000);
      vencEl = dias < 0
        ? `<span class="badge badge-red"><i class="fas fa-exclamation-triangle"></i> Vencida</span>`
        : dias <= 30
          ? `<span class="badge badge-amber"><i class="fas fa-clock"></i> ${dias}d</span>`
          : `<span class="badge badge-gray">${fmtDate(c.venc)}</span>`;
    }

    return `<tr>
      <td><strong>${c.nombres} ${c.apellidos}</strong><br><span style="font-size:11px;color:var(--text-muted)">${c.email || ''}</span></td>
      <td>${c.dni}</td>
      <td>${c.lic || '—'}</td>
      <td>${badge('badge-blue', c.cat || '—')}</td>
      <td>${vencEl}</td>
      <td>${badgeR(c.role || 'Conductor')}</td>
      <td>${c.tel || '—'}</td>
      <td>${badgeC(c.estado)}</td>
      <td>${veh ? badge('badge-blue', veh.placa) : badge('badge-gray', 'Sin asignar')}</td>
      <td style="white-space:nowrap">
        <button class="btn btn-secondary btn-sm btn-icon" onclick="openCondModal('${c.id}')" title="Editar"><i class="fas fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="delConductor('${c.id}')" title="Eliminar"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`;
  }).join('');
}

function fillCondSelects() { renderConductores(); }

/**
 * Handles phone input to enforce +39 prefix and 10 digits
 */
function handlePhoneInput(el) {
  let v = el.value;
  if (!v.startsWith('+39')) v = '+39' + v.replace(/\D/g, '');
  
  const body = v.slice(3).replace(/\D/g, '').slice(0, 10);
  el.value = '+39' + body;
}

// ─── VEHÍCULOS ───────────────────────────────────────────────────────────────

function openVehModal(id = null) {
  ['id', 'placa', 'marca', 'modelo', 'anio'].forEach(f => {
    const el = document.getElementById('v-' + f); if (el) el.value = '';
  });
  document.getElementById('v-tipo').value = 'Camión';
  document.getElementById('v-estado').value = 'Disponible';

  // Nuevos campos
  ['seg-cia', 'seg-pol', 'seg-ini', 'seg-venc', 'seg-tipo', 'rev-ult', 'rev-frec', 'rev-prox', 'rev-tipo', 'tprop', 'tcomb', 'serv'].forEach(f => {
    const el = document.getElementById('v-' + f); if (el) el.value = f === 'serv' ? 'Interno' : '';
  });

  if (id) {
    const v = db(K.veh).find(x => x.id === id);
    if (!v) return;
    document.getElementById('v-id').value = v.id;
    document.getElementById('v-placa').value = v.placa || '';
    document.getElementById('v-marca').value = v.marca || '';
    document.getElementById('v-modelo').value = v.modelo || '';
    document.getElementById('v-anio').value = v.anio || '';
    document.getElementById('v-tipo').value = v.tipo || 'Camión';
    document.getElementById('v-estado').value = v.estado || 'Disponible';

    // Cargar nuevos campos
    document.getElementById('v-seg-cia').value = v.segCia || '';
    document.getElementById('v-seg-pol').value = v.segPol || '';
    document.getElementById('v-seg-ini').value = v.segIni || '';
    document.getElementById('v-seg-venc').value = v.segVenc || '';
    document.getElementById('v-seg-tipo').value = v.segTipo || '';
    document.getElementById('v-rev-ult').value = v.revUlt || '';
    document.getElementById('v-rev-frec').value = v.revFrec || '';
    document.getElementById('v-rev-prox').value = v.revProx || '';
    document.getElementById('v-rev-tipo').value = v.revTipo || '';
    document.getElementById('v-tprop').value = v.tProp || '';
    document.getElementById('v-tcomb').value = v.tComb || '';
    document.getElementById('v-serv').value = v.serv || 'Interno';

    document.getElementById('mv-title').textContent = 'Editar Vehículo';
  } else {
    document.getElementById('mv-title').textContent = 'Registrar Vehículo';
  }
  openModal('modal-v');
}

function saveVehiculo() {
  const placa = document.getElementById('v-placa').value.trim().toUpperCase();
  const marca = document.getElementById('v-marca').value.trim();

  if (!placa || !marca) {
    toast('Placa y marca son obligatorios', 'error');
    return;
  }

  const id = document.getElementById('v-id').value;
  const data = db(K.veh);

  if (!id && data.some(x => x.placa === placa)) {
    toast('Ya existe un vehículo con esa placa', 'error');
    return;
  }

  const obj = {
    id: id || uid(),
    placa, marca,
    modelo: document.getElementById('v-modelo').value.trim(),
    anio: parseInt(document.getElementById('v-anio').value) || null,
    tipo: document.getElementById('v-tipo').value,
    estado: document.getElementById('v-estado').value,
    // Nuevos campos
    segCia: document.getElementById('v-seg-cia').value,
    segPol: document.getElementById('v-seg-pol').value,
    segIni: document.getElementById('v-seg-ini').value,
    segVenc: document.getElementById('v-seg-venc').value,
    segTipo: document.getElementById('v-seg-tipo').value,
    revUlt: document.getElementById('v-rev-ult').value,
    revFrec: document.getElementById('v-rev-frec').value,
    revProx: document.getElementById('v-rev-prox').value,
    revTipo: document.getElementById('v-rev-tipo').value,
    tProp: document.getElementById('v-tprop').value.trim(),
    tComb: document.getElementById('v-tcomb').value.trim(),
    serv: document.getElementById('v-serv').value,
  };

  let prev = null;
  if (id) {
    const i = data.findIndex(x => x.id === id);
    if (i >= 0) { prev = { ...data[i] }; data[i] = { ...data[i], ...obj }; }
  } else {
    data.push(obj);
  }

  saveDB(K.veh, data);
  closeModal('modal-v');
  renderVehiculos();

  // Refresh selects that depend on vehicles
  refreshVehDropdown();

  if (id) {
    const diff = auditDiff(prev, obj, [
      { key: 'placa',   label: 'Placa' },
      { key: 'marca',   label: 'Marca' },
      { key: 'modelo',  label: 'Modelo' },
      { key: 'anio',    label: 'Año' },
      { key: 'tipo',    label: 'Tipo' },
      { key: 'estado',  label: 'Estado' },
      { key: 'segCia',  label: 'Cía. Seguro' },
      { key: 'segVenc', label: 'Venc. Seguro' },
      { key: 'revProx', label: 'Prox. Revisión' },
      { key: 'serv',    label: 'Servicio' }
    ]);
    const isStateChange = prev && prev.estado !== obj.estado;
    addAuditLog({
      module: AUDIT_MODULES.VEHICULOS,
      type: isStateChange ? AUDIT_TYPES.CAMBIO : AUDIT_TYPES.MODIFICACION,
      action: `Edición de vehículo: ${obj.placa}`,
      vehicleId: obj.id,
      vehicleName: obj.placa,
      oldValue: prev ? prev.estado : '',
      newValue: obj.estado,
      status: obj.estado,
      observation: diff || 'Datos del vehículo actualizados'
    });
  } else {
    addAuditLog({
      module: AUDIT_MODULES.VEHICULOS,
      type: AUDIT_TYPES.CREACION,
      action: `Alta de vehículo: ${obj.placa}`,
      vehicleId: obj.id,
      vehicleName: obj.placa,
      newValue: obj.estado,
      status: obj.estado,
      observation: `${obj.marca} ${obj.modelo || ''} · ${obj.tipo} · ${obj.serv}`
    });
  }

  toast(id ? 'Vehículo actualizado' : 'Vehículo registrado', 'success');
}

function delVehiculo(id) {
  if (!confirm('¿Eliminar este vehículo?')) return;

  const target = db(K.veh).find(x => x.id === id);
  const asigAfectada = db(K.asig).find(a => a.vehId === id);

  saveDB(K.veh, db(K.veh).filter(x => x.id !== id));
  saveDB(K.asig, db(K.asig).filter(a => a.vehId !== id));

  renderVehiculos();

  // Refresh selects that depend on vehicles
  refreshVehDropdown();

  if (target) {
    addAuditLog({
      module: AUDIT_MODULES.VEHICULOS,
      type: AUDIT_TYPES.ELIMINACION,
      action: `Eliminación de vehículo: ${target.placa}`,
      vehicleId: target.id,
      vehicleName: target.placa,
      driverId: asigAfectada ? asigAfectada.condId : null,
      oldValue: target.estado,
      observation: asigAfectada
        ? `Se liberó la asignación con ${auditCondName(asigAfectada.condId)}`
        : `${target.marca} ${target.modelo || ''}`.trim()
    });
  }

  toast('Vehículo eliminado', 'warning');
}

function renderVehiculos() {
  const q = (document.getElementById('search-v')?.value || '').toLowerCase();
  const vehs = db(K.veh).filter(v => !q || `${v.placa} ${v.marca} ${v.modelo || ''}`.toLowerCase().includes(q));

  const asigs = db(K.asig);
  const conds = db(K.cond);
  const tbody = document.getElementById('tb-vehiculos');
  if (!tbody) return;

  if (!vehs.length) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty"><i class="fas fa-truck"></i><p>No hay vehículos registrados.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = vehs.map(v => {
    const asig = asigs.find(a => a.vehId === v.id);
    const cond = asig ? conds.find(c => c.id === asig.condId) : null;
    return `<tr>
      <td><strong>${v.placa}</strong></td>
      <td>${v.marca} ${v.modelo || ''}</td>
      <td>${v.anio || '—'}</td>
      <td>${v.tipo || '—'}</td>
      <td>${badgeV(v.estado)}</td>
      <td>
        ${v.segVenc ? `
          <div style="font-size:11px; margin-bottom:4px"><strong>${v.segCia || 'Seguro'}</strong></div>
          ${badgeAlert(diffDays(v.segVenc), fmtDate(v.segVenc))}
          <div style="font-size:10px; color:var(--text-muted); margin-top:2px">${diffDays(v.segVenc)} días restantes</div>
        ` : badge('badge-gray', 'Sin Seguro')}
      </td>
      <td>
        ${v.revProx ? `
          <div style="font-size:11px; margin-bottom:4px"><strong>${v.revFrec}</strong></div>
          ${badgeAlert(diffDays(v.revProx), fmtDate(v.revProx))}
          <div style="font-size:10px; color:var(--text-muted); margin-top:2px">${diffDays(v.revProx)} días restantes</div>
        ` : badge('badge-gray', 'Sin Revisión')}
      </td>
      <td>${cond ? `${cond.nombres} ${cond.apellidos}` : badge('badge-gray', 'Libre')}</td>
      <td style="white-space:nowrap">
        <button class="btn btn-secondary btn-sm btn-icon" onclick="openVehModal('${v.id}')" title="Editar"><i class="fas fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="delVehiculo('${v.id}')" title="Eliminar"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`;
  }).join('');
}

function autoCalcReview() {
  const ult = document.getElementById('v-rev-ult').value;
  const frec = document.getElementById('v-rev-frec').value;
  if (!ult || !frec || frec === 'Personalizado') return;
  const prox = calcNextReview(ult, frec);
  document.getElementById('v-rev-prox').value = prox;
}

// ─── ASIGNACIONES & KM ───────────────────────────────────────────────────────

function fillAsigSelects() {
  const conds = db(K.cond).filter(c => c.estado === 'Activo');
  const sel = document.getElementById('asig-cond');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '<option value="">— Seleccionar conductor activo —</option>' +
    conds.map(c => `<option value="${c.id}">${c.nombres} ${c.apellidos}</option>`).join('');
  sel.value = prev;
  refreshVehDropdown();
}

function fillKmCondSelect() {
  const conds = db(K.cond).filter(c => c.estado === 'Activo');
  ['km-cond', 'filter-km-cond'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = (id === 'filter-km-cond' ? '<option value="">Todos los conductores</option>' : '<option value="">— Seleccionar —</option>') +
      conds.map(c => `<option value="${c.id}">${c.nombres} ${c.apellidos}</option>`).join('');
    el.value = prev;
  });
}

function refreshVehDropdown() {
  const condId = document.getElementById('asig-cond')?.value;
  const asigs = db(K.asig);
  const vehs = db(K.veh);
  const asigActual = asigs.find(a => a.condId === condId);
  const disponibles = vehs.filter(v => v.estado === 'Disponible' || v.id === asigActual?.vehId);

  const sel = document.getElementById('asig-veh');
  if (!sel) return;
  sel.innerHTML = '<option value="">— Seleccionar vehículo —</option>' +
    disponibles.map(v => `<option value="${v.id}" ${asigActual?.vehId === v.id ? 'selected' : ''}>${v.placa} — ${v.marca} ${v.modelo || ''} (${v.estado})</option>`).join('');
}

function guardarAsignacion() {
  const condId = document.getElementById('asig-cond').value;
  const vehId = document.getElementById('asig-veh').value;
  const motivo = document.getElementById('asig-motivo').value;

  if (!condId || !vehId) {
    toast('Seleccioná conductor y vehículo', 'error');
    return;
  }

  const asigs = db(K.asig);
  const vehs = db(K.veh);
  const hist = db(K.hasig);
  const asigExist = asigs.find(a => a.condId === condId);
  const asigSobrescrita = asigs.find(a => a.vehId === vehId && a.condId !== condId);

  const isReasignacion = !!(asigExist && asigExist.vehId !== vehId);

  // Log history if vehicle changed
  if (isReasignacion) {
    hist.push({
      id: uid(), condId, vehAnteriorId: asigExist.vehId, vehNuevoId: vehId,
      motivo: motivo || 'Sin especificar', fecha: new Date().toISOString()
    });
    saveDB(K.hasig, hist);
    // Free previous vehicle
    const va = vehs.find(v => v.id === asigExist.vehId);
    if (va && va.estado === 'Asignado') va.estado = 'Disponible';
  }

  // Remove old assignments for this conductor or this vehicle
  let sinEste = asigs.filter(a => a.condId !== condId && a.vehId !== vehId);

  sinEste.push({ id: uid(), condId, vehId, fecha: new Date().toISOString() });
  saveDB(K.asig, sinEste);

  // Update vehicle status
  const vehObj = vehs.find(v => v.id === vehId);
  if (vehObj) vehObj.estado = 'Asignado';
  saveDB(K.veh, vehs);

  renderHasig();
  refreshVehDropdown();

  // Auditoría
  const driverName  = auditCondName(condId);
  const vehNuevo    = auditVehName(vehId);
  if (isReasignacion) {
    const vehPrev = auditVehName(asigExist.vehId);
    addAuditLog({
      module: AUDIT_MODULES.ASIGNACIONES,
      type: AUDIT_TYPES.CAMBIO,
      action: `Reasignación de vehículo a ${driverName}`,
      driverId: condId, driverName,
      vehicleId: vehId, vehicleName: vehNuevo,
      oldValue: vehPrev, newValue: vehNuevo,
      oldRoute: vehPrev, newRoute: vehNuevo,
      observation: `Motivo: ${motivo || 'Sin especificar'}`
    });
  } else {
    addAuditLog({
      module: AUDIT_MODULES.ASIGNACIONES,
      type: AUDIT_TYPES.ASIGNACION,
      action: `Asignación: ${vehNuevo} → ${driverName}`,
      driverId: condId, driverName,
      vehicleId: vehId, vehicleName: vehNuevo,
      newValue: 'Asignado',
      status: 'Asignado',
      observation: asigSobrescrita
        ? `Reemplazó asignación previa con ${auditCondName(asigSobrescrita.condId)}`
        : 'Primera asignación conductor–vehículo'
    });
  }

  toast('Asignación guardada correctamente', 'success');
}

function guardarKM() {
  const condId = document.getElementById('km-cond').value;
  const fecha = document.getElementById('km-fecha').value;
  const kmActual = parseFloat(document.getElementById('km-actual').value);
  const kmUltimo = parseFloat(document.getElementById('km-ultimo-ref').value) || 0;
  const entregas = parseInt(document.getElementById('km-entregas').value) || 0;
  const retornos = parseInt(document.getElementById('km-retornos').value) || 0;

  if (!condId) { toast('Selezionare un conducente', 'error'); return; }
  if (!fecha) { toast('Selezionare una data', 'error'); return; }
  if (isNaN(kmActual)) { toast('Inserire il chilometraggio attuale', 'error'); return; }

  // Validación: No puede ser menor al último registro
  if (kmUltimo > 0 && kmActual < kmUltimo) {
    toast(`Errore: Il KM attuale (${kmActual}) non può essere inferiore all'ultimo registro (${kmUltimo})`, 'error');
    return;
  }

  // Alerta si la diferencia es exagerada (ej. > 800km en un día)
  const kmRec = kmUltimo > 0 ? kmActual - kmUltimo : 0;
  if (kmRec > 800) {
    if (!confirm(`Il percorso calcolato è di ${kmRec} km. È corretto?`)) return;
  }

  const asig = db(K.asig).find(a => a.condId === condId);
  const veh = asig ? db(K.veh).find(v => v.id === asig.vehId) : null;
  // Case-insensitive check and default to false
  const isFornitore = veh && veh.serv && veh.serv.toLowerCase() === 'fornitore';
  
  let eccedenza = 0;
  let costoExtra = 0;
  
  if (isFornitore && kmRec > 300) {
    eccedenza = kmRec - 300;
    costoExtra = eccedenza * 0.50;
  }

  const reg = {
    id: uid(), condId, vehId: asig?.vehId || null,
    fecha, kmActual, kmRec, entregas, retornos,
    eccedenza, costoExtra, isFornitore,
    ts: new Date().toISOString(),
  };

  const data = db(K.km);
  data.push(reg);
  saveDB(K.km, data);

  // Reset
  ['km-actual', 'km-ultimo-ref', 'km-entregas', 'km-retornos'].forEach(id => {
    document.getElementById(id).value = '';
  });
  const resInfo = document.getElementById('km-diff-info');
  if (resInfo) resInfo.textContent = '0 km';

  renderKMHistorial();

  addAuditLog({
    module: AUDIT_MODULES.KM,
    type: isFornitore && eccedenza > 0 ? AUDIT_TYPES.ADVERTENCIA : AUDIT_TYPES.CREACION,
    action: `Registro KM ${kmRec > 0 ? `(+${kmRec} km)` : ''}`,
    driverId: condId,
    driverName: auditCondName(condId),
    vehicleId: asig?.vehId || null,
    vehicleName: asig ? auditVehName(asig.vehId) : '',
    oldValue: kmUltimo ? String(kmUltimo) : '',
    newValue: String(kmActual),
    observation: isFornitore && eccedenza > 0
      ? `Excedente ${eccedenza} km · costo extra €${costoExtra.toFixed(2)} (Fornitore)`
      : `${entregas} entregas · ${retornos} retornos`
  });

  toast('Registro KM salvato correttamente', 'success');
}

function calcKMSimple() {
  const actual = parseFloat(document.getElementById('km-actual').value) || 0;
  const ultimo = parseFloat(document.getElementById('km-ultimo-ref').value) || 0;
  const diff = actual > 0 && ultimo > 0 ? actual - ultimo : 0;
  
  const resInfo = document.getElementById('km-diff-info');
  if (resInfo) {
    resInfo.textContent = diff < 0 ? '—' : `${diff} km`;
    resInfo.style.color = diff < 0 ? 'var(--danger)' : 'var(--success)';
  }
}

function sugerirKmInicial() {
  const condId = document.getElementById('km-cond').value;
  const asig = db(K.asig).find(a => a.condId === condId);
  const refEl = document.getElementById('km-ultimo-ref');
  
  if (!condId || !asig) {
    if (refEl) refEl.value = '';
    return;
  }

  // Buscar el último registro DE ESTE VEHÍCULO (no necesariamente de este conductor)
  const regs = db(K.km).filter(r => r.vehId === asig.vehId).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.ts.localeCompare(a.ts));
  
  if (regs.length) {
    const lastKm = regs[0].kmActual;
    if (refEl) refEl.value = lastKm;
    calcKMSimple();
    toast(`Referencia cargada: ${lastKm} km (Vehículo ${vehPlaca(asig.vehId)})`, 'info');
  } else {
    if (refEl) refEl.value = '0';
  }
}

function renderKMHistorial() {
  const filtCond = document.getElementById('filter-km-cond')?.value || '';
  let regs = db(K.km).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.ts.localeCompare(a.ts));
  if (filtCond) regs = regs.filter(r => r.condId === filtCond);

  const tbody = document.getElementById('tb-km');
  if (!tbody) return;

  if (!regs.length) {
    tbody.innerHTML = `<tr><td colspan="10"><div class="empty" style="padding:24px"><i class="fas fa-road"></i><p>Sin registros de KM aún.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = regs.map(r => {
    const veh = r.vehId ? db(K.veh).find(v => v.id === r.vehId) : null;
    const serv = veh && veh.serv ? veh.serv : 'Interno';
    const isForn = serv.toLowerCase() === 'fornitore';
    
    // Recalculate on the fly for display if data is missing or to ensure accuracy
    const kmRec = r.kmRec || 0;
    const ecc = r.eccedenza !== undefined ? r.eccedenza : (isForn && kmRec > 300 ? kmRec - 300 : 0);
    const cost = r.costoExtra !== undefined ? r.costoExtra : (ecc * 0.50);
    
    const isExceeded = isForn && ecc > 0;
    const rowCls = isExceeded ? 'style="background:rgba(239,68,68,0.08)"' : '';
    const badgeServ = !isForn ? badge('badge-blue', 'INTERNO') : badge('badge-purple', 'FORNITORE');
    
    const statusBadge = isExceeded 
      ? `<span class="badge badge-red"><i class="fas fa-triangle-exclamation"></i> Superato limite KM</span>` 
      : `<span class="badge badge-green">Regolare</span>`;

    return `<tr ${rowCls}>
      <td>${fmtDate(r.fecha)}</td>
      <td>${condName(r.condId)}</td>
      <td>${r.vehId ? badge('badge-blue', vehPlaca(r.vehId)) : '—'}</td>
      <td>${badgeServ}</td>
      <td>${r.kmActual?.toLocaleString() || '—'}</td>
      <td><strong class="text-success">${kmRec > 0 ? `+${kmRec.toLocaleString()}` : '0'} km</strong></td>
      <td>${isExceeded ? `<span class="badge badge-amber">${ecc} km</span>` : '—'}</td>
      <td>${cost > 0 ? `<strong>€${cost.toFixed(2)}</strong>` : '—'}</td>
      <td>${statusBadge}</td>
      <td><button class="btn btn-danger btn-sm btn-icon" onclick="delKM('${r.id}')" title="Eliminar"><i class="fas fa-trash"></i></button></td>
    </tr>`;
  }).join('');
}

function delKM(id) {
  if (!confirm('¿Eliminar este registro?')) return;
  const target = db(K.km).find(r => r.id === id);
  saveDB(K.km, db(K.km).filter(r => r.id !== id));
  renderKMHistorial();
  if (target) {
    addAuditLog({
      module: AUDIT_MODULES.KM,
      type: AUDIT_TYPES.ELIMINACION,
      action: `Eliminación de registro KM (${target.fecha})`,
      driverId: target.condId,
      driverName: auditCondName(target.condId),
      vehicleId: target.vehId,
      vehicleName: target.vehId ? auditVehName(target.vehId) : '',
      oldValue: String(target.kmActual || ''),
      observation: `KM recorridos: ${target.kmRec || 0}`
    });
  }
  toast('Registro eliminado', 'warning');
}

function renderHasig() {
  const hist = db(K.hasig).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const tbody = document.getElementById('tb-hasig');
  if (!tbody) return;

  if (!hist.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty" style="padding:20px"><i class="fas fa-history"></i><p>Sin historial de cambios.</p></div></td></tr>`;
    return;
  }

  const vehs = db(K.veh);
  tbody.innerHTML = hist.map(h => {
    const va = vehs.find(v => v.id === h.vehAnteriorId);
    const vn = vehs.find(v => v.id === h.vehNuevoId);
    return `<tr>
      <td>${fmtDT(h.fecha)}</td>
      <td>${condName(h.condId)}</td>
      <td>${va ? badge('badge-red', va.placa) : '—'}</td>
      <td>${vn ? badge('badge-green', vn.placa) : '—'}</td>
      <td>${h.motivo}</td>
    </tr>`;
  }).join('');
}

// ─── TAREAS ──────────────────────────────────────────────────────────────────

let actividades = [];

function addAct() {
  const inp = document.getElementById('act-inp');
  const v = inp.value.trim();
  if (!v) return;
  actividades.push(v);
  inp.value = '';
  renderActList();
}

function removeAct(i) {
  actividades.splice(i, 1);
  renderActList();
}

function renderActList() {
  const list = document.getElementById('act-list');
  if (!list) return;
  list.innerHTML = actividades.map((a, i) => `
    <div class="act-item">
      <i class="fas fa-grip-vertical" style="color:var(--border);font-size:11px"></i>
      <span>${a}</span>
      <button onclick="removeAct(${i})" style="background:none;border:none;cursor:pointer;color:var(--danger);font-size:12px"><i class="fas fa-times"></i></button>
    </div>`).join('');
}

function fillTareaSelects() {
  const conds = db(K.cond).filter(c => c.estado === 'Activo');
  ['t-resp', 'f-resp-t'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = (id === 'f-resp-t' ? '<option value="">Todos los responsables</option>' : '<option value="">— Sin asignar —</option>') +
      conds.map(c => `<option value="${c.id}">${c.nombres} ${c.apellidos}</option>`).join('');
    el.value = prev;
  });
}

function guardarTarea() {
  const nombre = document.getElementById('t-nombre').value.trim();
  if (!nombre) { toast('El nombre de la tarea es obligatorio', 'error'); return; }

  const tarea = {
    id: uid(), nombre,
    desc: document.getElementById('t-desc').value.trim(),
    fecha: document.getElementById('t-fecha').value,
    hora: document.getElementById('t-hora').value,
    respId: document.getElementById('t-resp').value,
    prio: document.getElementById('t-prio').value,
    tiempo: parseInt(document.getElementById('t-tiempo').value) || 0,
    acts: [...actividades],
    estado: 'Pendiente',
    horaIni: null, horaFin: null, tiempoReal: null,
    creadoEn: new Date().toISOString(),
  };

  const data = db(K.tar);
  data.push(tarea);
  saveDB(K.tar, data);

  // Reset
  ['t-nombre', 't-desc', 't-hora', 't-tiempo'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('t-prio').value = 'Media';
  document.getElementById('t-resp').value = '';
  document.getElementById('t-fecha').value = today();
  actividades = [];
  renderActList();
  renderTareas();

  addAuditLog({
    module: AUDIT_MODULES.TAREAS,
    type: AUDIT_TYPES.CREACION,
    action: `Nueva tarea: ${tarea.nombre}`,
    driverId: tarea.respId || null,
    driverName: tarea.respId ? auditCondName(tarea.respId) : '',
    newValue: tarea.estado,
    status: tarea.estado,
    observation: `Prioridad ${tarea.prio} · ${tarea.fecha || 'sin fecha'} ${tarea.hora || ''}`.trim()
  });

  toast('Tarea creada', 'success');
}

function delTarea(id) {
  if (!confirm('¿Eliminar esta tarea?')) return;
  const target = db(K.tar).find(t => t.id === id);
  saveDB(K.tar, db(K.tar).filter(t => t.id !== id));
  renderTareas();
  if (target) {
    addAuditLog({
      module: AUDIT_MODULES.TAREAS,
      type: AUDIT_TYPES.ELIMINACION,
      action: `Eliminación de tarea: ${target.nombre}`,
      driverId: target.respId || null,
      driverName: target.respId ? auditCondName(target.respId) : '',
      oldValue: target.estado,
      observation: `Estado al borrar: ${target.estado}`
    });
  }
  toast('Tarea eliminada', 'warning');
}

function iniciarTarea(id) {
  const data = db(K.tar);
  const t = data.find(x => x.id === id);
  if (!t) return;
  const prevEst = t.estado;
  t.estado = 'En progreso';
  t.horaIni = new Date().toTimeString().slice(0, 5);
  saveDB(K.tar, data);
  renderTareas();
  addAuditLog({
    module: AUDIT_MODULES.TAREAS,
    type: AUDIT_TYPES.CAMBIO,
    action: `Inicio de tarea: ${t.nombre}`,
    driverId: t.respId || null,
    driverName: t.respId ? auditCondName(t.respId) : '',
    oldValue: prevEst,
    newValue: t.estado,
    status: t.estado,
    observation: `Hora de inicio: ${t.horaIni}`
  });
  toast('Tarea iniciada', 'success');
}

function openCompModal(id) {
  document.getElementById('comp-id').value = id;
  const tarea = db(K.tar).find(t => t.id === id);
  document.getElementById('comp-ini').value = tarea?.horaIni || new Date().toTimeString().slice(0, 5);
  document.getElementById('comp-fin').value = '';
  openModal('modal-comp');
}

function completarTarea() {
  const id = document.getElementById('comp-id').value;
  const ini = document.getElementById('comp-ini').value;
  const fin = document.getElementById('comp-fin').value;

  if (!ini || !fin) { toast('Ingresá hora de inicio y finalización', 'error'); return; }

  const toMin = t => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };

  const real = toMin(fin) - toMin(ini);
  if (real < 0) { toast('La hora de fin debe ser posterior al inicio', 'error'); return; }

  const data = db(K.tar);
  const t = data.find(x => x.id === id);
  if (!t) return;

  const prevEst = t.estado;
  t.estado = 'Completada';
  t.horaIni = ini;
  t.horaFin = fin;
  t.tiempoReal = real;

  saveDB(K.tar, data);
  closeModal('modal-comp');
  renderTareas();

  const eff = t.tiempo ? Math.round(t.tiempo / real * 100) : null;
  addAuditLog({
    module: AUDIT_MODULES.TAREAS,
    type: AUDIT_TYPES.CAMBIO,
    action: `Tarea completada: ${t.nombre}`,
    driverId: t.respId || null,
    driverName: t.respId ? auditCondName(t.respId) : '',
    oldValue: prevEst,
    newValue: t.estado,
    status: t.estado,
    observation: `Duración real ${real} min${eff !== null ? ` · Eficiencia ${eff}%` : ''}`
  });

  toast('Tarea completada 🎉', 'success');
}

function clearFiltrosTareas() {
  ['f-prio', 'f-est', 'f-fecha-t', 'f-resp-t'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  renderTareas();
}

const PRIO_RANK = { Alta: 1, Media: 2, Baja: 3 };

function renderTareas() {
  const fPrio = document.getElementById('f-prio')?.value;
  const fEst = document.getElementById('f-est')?.value;
  const fFecha = document.getElementById('f-fecha-t')?.value;
  const fResp = document.getElementById('f-resp-t')?.value;

  let tareas = db(K.tar);
  const user = getSession();

  if (user && user.role === 'USUARIO') {
    tareas = tareas.filter(t => t.respId === user.condId);
  } else {
    if (fResp) tareas = tareas.filter(t => t.respId === fResp);
  }

  if (fPrio) tareas = tareas.filter(t => t.prio === fPrio);
  if (fEst) tareas = tareas.filter(t => t.estado === fEst);
  if (fFecha) tareas = tareas.filter(t => t.fecha === fFecha);

  tareas.sort((a, b) => (PRIO_RANK[a.prio] || 2) - (PRIO_RANK[b.prio] || 2) || (a.hora || '').localeCompare(b.hora || ''));

  const container = document.getElementById('lista-tareas');
  if (!container) return;

  if (!tareas.length) {
    container.innerHTML = `<div class="empty"><i class="fas fa-calendar-check"></i><p>No hay tareas que coincidan con los filtros.</p></div>`;
    return;
  }

  container.innerHTML = tareas.map(t => {
    const cond = t.respId ? db(K.cond).find(c => c.id === t.respId) : null;
    const pCls = `prio-${(t.prio || 'media').toLowerCase()}`;
    const comp = t.estado === 'Completada';
    const eff = comp && t.tiempo && t.tiempoReal ? Math.round(t.tiempo / t.tiempoReal * 100) : null;

    return `<div class="task-card ${comp ? 'completada' : ''}">
      <div class="t-header">
        <div>
          <span class="badge ${pCls}" style="margin-bottom:4px">${t.prio}</span>
          <div class="t-name">${t.nombre}</div>
        </div>
        <div class="t-actions">
          ${t.estado === 'Pendiente' ? `<button class="btn btn-secondary btn-sm" onclick="iniciarTarea('${t.id}')"><i class="fas fa-play"></i> Iniciar</button>` : ''}
          ${!comp ? `<button class="btn btn-success btn-sm" onclick="openCompModal('${t.id}')"><i class="fas fa-check"></i> Completar</button>` : ''}
          <button class="btn btn-danger btn-sm btn-icon" onclick="delTarea('${t.id}')" title="Eliminar"><i class="fas fa-trash"></i></button>
        </div>
      </div>
      <div class="t-meta">
        ${t.fecha ? `<span><i class="fas fa-calendar"></i> ${fmtDate(t.fecha)}</span>` : ''}
        ${t.hora ? `<span><i class="fas fa-clock"></i> ${t.hora}</span>` : ''}
        ${cond ? `<span><i class="fas fa-user"></i> ${cond.nombres} ${cond.apellidos}</span>` : ''}
        ${t.tiempo ? `<span><i class="fas fa-hourglass"></i> ${t.tiempo} min est.</span>` : ''}
        ${badgeT(t.estado)}
      </div>
      ${t.desc ? `<div style="font-size:12px;color:var(--text-muted);margin-top:5px">${t.desc}</div>` : ''}
      ${t.acts?.length ? `<div style="margin-top:7px;padding-top:7px;border-top:1px dashed var(--border)">${t.acts.map(a =>
      `<div style="font-size:12px;color:var(--text-muted)"><i class="fas fa-circle" style="font-size:5px;margin-right:6px;vertical-align:middle"></i>${a}</div>`).join('')}</div>` : ''}
      ${comp ? `<div style="margin-top:8px;background:var(--surface2);border-radius:8px;padding:9px 12px;font-size:12px;display:flex;gap:16px;flex-wrap:wrap;align-items:center">
        <span><i class="fas fa-play" style="color:var(--success)"></i> ${t.horaIni}</span>
        <span><i class="fas fa-stop" style="color:var(--danger)"></i> ${t.horaFin}</span>
        <span><i class="fas fa-clock" style="color:var(--info)"></i> ${t.tiempoReal} min reales</span>
        ${eff !== null ? `<span><i class="fas fa-gauge-high" style="color:var(--accent)"></i> Eficiencia: <strong>${eff}%</strong></span>` : ''}
      </div>` : ''}
    </div>`;
  }).join('');
}

// ─── DASHBOARD GENERAL ───────────────────────────────────────────────────────

let chKM, chTareas, chEntregas;

function renderDashboard() {
  const conds = db(K.cond);
  const vehs = db(K.veh);
  let tareas = db(K.tar);
  let kms = db(K.km);
  const user = getSession();
  const isUser = user && user.role === 'USUARIO';

  if (isUser) {
    tareas = tareas.filter(t => t.respId === user.condId);
    kms = kms.filter(r => r.condId === user.condId);
  }

  const activos = conds.filter(c => c.estado === 'Activo').length;
  const operativos = vehs.filter(v => ['Disponible', 'Asignado'].includes(v.estado)).length;
  const manten = vehs.filter(v => ['En mantenimiento', 'En taller', 'Averiado'].includes(v.estado)).length;
  const totalKM = kms.reduce((s, r) => s + (r.kmRec || 0), 0);
  const completadas = tareas.filter(t => t.estado === 'Completada').length;
  const totalEntr = kms.reduce((s, r) => s + (r.entregas || 0), 0);

  // Estadísticas de personal
  const soloCond = conds.filter(c => c.estado === 'Activo' && c.role === 'Conductor').length;
  const soloAlm = conds.filter(c => c.estado === 'Activo' && c.role === 'Almacenero').length;
  const dobleFunc = conds.filter(c => c.estado === 'Activo' && c.role === 'Conductor + Almacenero').length;

  // Alertas de flota
  const vAlertasCount = vehs.filter(v => {
    const s = v.segVenc ? diffDays(v.segVenc) : 999;
    const r = v.revProx ? diffDays(v.revProx) : 999;
    return s <= 30 || r <= 30;
  }).length;

  // Estadísticas Fornitori
  const fKms = kms.filter(r => r.isFornitore);
  const totalFornKM = fKms.reduce((s, r) => s + (r.kmRec || 0), 0);
  const totalFornEcc = fKms.reduce((s, r) => s + (r.eccedenza || 0), 0);
  const totalFornCost = fKms.reduce((s, r) => s + (r.costoExtra || 0), 0);

  // Fornitore con più eccedenza
  const forns = {};
  fKms.forEach(r => {
    const v = r.vehId ? vehPlaca(r.vehId) : 'Senza Placca';
    forns[v] = (forns[v] || 0) + (r.eccedenza || 0);
  });
  let topForn = 'Nessuno';
  let maxEcc = 0;
  for (const [v, ecc] of Object.entries(forns)) {
    if (ecc > maxEcc) { maxEcc = ecc; topForn = v; }
  }

  const grid = document.getElementById('kpi-cards');
  if (grid) {
    if (isUser) {
      grid.innerHTML = `
        <div class="card"><div class="card-icon ci-blue"><i class="fas fa-id-card"></i></div><div class="card-val">${user.job || 'Conductor'}</div><div class="card-lbl">Mi Cargo</div></div>
        <div class="card"><div class="card-icon ci-amber"><i class="fas fa-road"></i></div><div class="card-val">${totalKM.toLocaleString()}</div><div class="card-lbl">Mis KM</div></div>
        <div class="card"><div class="card-icon ci-purple"><i class="fas fa-tasks"></i></div><div class="card-val">${completadas}</div><div class="card-lbl">Mis Tareas</div></div>
        <div class="card"><div class="card-icon ci-cyan"><i class="fas fa-box"></i></div><div class="card-val">${totalEntr}</div><div class="card-lbl">Mis Entregas</div></div>
      `;
    } else {
      grid.innerHTML = `
        <div class="card"><div class="card-icon ci-blue"><i class="fas fa-truck"></i></div><div class="card-val">${soloCond + dobleFunc}</div><div class="card-lbl">Conductores</div></div>
        <div class="card"><div class="card-icon ci-purple"><i class="fas fa-warehouse"></i></div><div class="card-val">${soloAlm + dobleFunc}</div><div class="card-lbl">Almaceneros</div></div>
        <div class="card"><div class="card-icon ci-amber"><i class="fas fa-users-gear"></i></div><div class="card-val">${dobleFunc}</div><div class="card-lbl">Doble Función</div></div>
        <div class="card"><div class="card-icon ci-green"><i class="fas fa-truck-ramp-box"></i></div><div class="card-val">${operativos}</div><div class="card-lbl">Flota Operativa</div></div>
        <div class="card"><div class="card-icon ci-purple"><i class="fas fa-tasks"></i></div><div class="card-val">${completadas}</div><div class="card-lbl">Tareas Listas</div></div>
        <div class="card"><div class="card-icon ${vAlertasCount > 0 ? 'ci-red' : 'ci-green'}"><i class="fas fa-triangle-exclamation"></i></div><div class="card-val">${vAlertasCount}</div><div class="card-lbl">Alertas Flota</div></div>
        <div class="card"><div class="card-icon ci-purple"><i class="fas fa-euro-sign"></i></div><div class="card-val">€${totalFornCost.toFixed(0)}</div><div class="card-lbl">Extra Fornitori</div></div>
        <div class="card"><div class="card-icon ci-amber"><i class="fas fa-user-ninja"></i></div><div class="card-val">${topForn}</div><div class="card-lbl">Top Eccedenza</div></div>
      `;
    }
  }

  // KM por conductor
  const kmByCond = {};
  kms.forEach(r => { kmByCond[r.condId] = (kmByCond[r.condId] || 0) + (r.kmRec || 0); });
  const condNames = Object.keys(kmByCond).map(id => condName(id));
  const kmVals = Object.values(kmByCond);

  if (chKM) chKM.destroy();
  const ctxKM = document.getElementById('ch-km')?.getContext('2d');
  if (ctxKM) {
    chKM = new Chart(ctxKM, {
      type: 'bar',
      data: { labels: condNames.length ? condNames : ['Sin datos'], datasets: [{ label: 'KM', data: kmVals.length ? kmVals : [0], backgroundColor: '#3b82f6', borderRadius: 6 }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  }

  // Estado tareas
  const pend = tareas.filter(t => t.estado === 'Pendiente').length;
  const enProg = tareas.filter(t => t.estado === 'En progreso').length;

  if (chTareas) chTareas.destroy();
  const ctxTar = document.getElementById('ch-tareas')?.getContext('2d');
  if (ctxTar) {
    chTareas = new Chart(ctxTar, {
      type: 'doughnut',
      data: { labels: ['Completadas', 'En Progreso', 'Pendientes'], datasets: [{ data: [completadas, enProg, pend], backgroundColor: ['#10b981', '#3b82f6', '#e2e8f0'], borderWidth: 0 }] },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
    });
  }

  // Entregas últimos 7 días
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 6 + i);
    return d.toISOString().split('T')[0];
  });
  const entPorDia = last7.map(d => kms.filter(r => r.fecha === d).reduce((s, r) => s + (r.entregas || 0), 0));

  if (chEntregas) chEntregas.destroy();
  const ctxEnt = document.getElementById('ch-entregas')?.getContext('2d');
  if (ctxEnt) {
    chEntregas = new Chart(ctxEnt, {
      type: 'line',
      data: { labels: last7.map(d => d.slice(5)), datasets: [{ label: 'Entregas', data: entPorDia, borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,.12)', fill: true, tension: .4, pointRadius: 5, pointBackgroundColor: '#f59e0b' }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
  }

  // Alertas vencimiento licencias
  const hoy = new Date();
  const alertas = db(K.cond).filter(c => c.venc).map(c => {
    const dias = Math.ceil((new Date(c.venc + 'T00:00:00') - hoy) / 86400000);
    return { c, dias };
  }).filter(x => x.dias <= 30);

  const alertEl = document.getElementById('alertas-venc');
  if (alertEl) {
    if (alertas.length) {
      alertEl.innerHTML = alertas.map(({ c, dias }) =>
        `<div class="alert ${dias < 0 ? 'alert-danger' : 'alert-warning'}">
          <i class="fas fa-exclamation-triangle"></i>
          <div><strong>${c.nombres} ${c.apellidos}</strong> — Licencia ${dias < 0 ? `vencida hace ${-dias} días` : `vence en ${dias} días`} (${fmtDate(c.venc)})</div>
        </div>`).join('');
    } else {
      alertEl.innerHTML = '';
    }
  }

  // Alertas vencimiento Vehículos
  const vAlerts = db(K.veh).map(v => {
    const res = [];
    if (v.segVenc) {
      const d = diffDays(v.segVenc);
      if (d <= 30) res.push({ v, tipo: 'Seguro', dias: d, fecha: v.segVenc });
    }
    if (v.revProx) {
      const d = diffDays(v.revProx);
      if (d <= 30) res.push({ v, tipo: 'Revisión', dias: d, fecha: v.revProx });
    }
    return res;
  }).flat();

  if (alertEl && vAlerts.length) {
    alertEl.innerHTML += vAlerts.map(({ v, tipo, dias, fecha }) =>
      `<div class="alert ${dias < 0 ? 'alert-danger' : 'alert-warning'}">
        <i class="fas fa-truck"></i>
        <div><strong>Vehículo ${v.placa}</strong> — ${tipo} ${dias < 0 ? `vencido hace ${-dias} días` : `vence en ${dias} días`} (${fmtDate(fecha)})</div>
      </div>`).join('');
  }
}

/**
 * Checks for critical expirations and shows smart notifications
 */
function checkVehNotifications() {
  const vehs = db(K.veh);
  const critical = vehs.filter(v => {
    const s = v.segVenc ? diffDays(v.segVenc) : 999;
    const r = v.revProx ? diffDays(v.revProx) : 999;
    return s <= 7 || r <= 7;
  });

  if (critical.length > 0) {
    setTimeout(() => {
      toast(`Atención: Hay ${critical.length} vehículos con documentos por vencer (menos de 7 días).`, 'warning');
    }, 1500);
  }
}

// Call checkVehNotifications on load
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(checkVehNotifications, 1000);
});

// ─── DASHBOARD MENSUAL ───────────────────────────────────────────────────────

let dmChCum, dmChTiem, dmChKM;

function renderMensual() {
  const mes = parseInt(document.getElementById('dm-mes').value);
  const anio = parseInt(document.getElementById('dm-anio').value);
  const start = new Date(anio, mes, 1).toISOString().split('T')[0];
  const end = new Date(anio, mes + 1, 0).toISOString().split('T')[0];

  const tareas = db(K.tar).filter(t => t.fecha >= start && t.fecha <= end);
  const kms = db(K.km).filter(r => r.fecha >= start && r.fecha <= end);
  const conds = db(K.cond);

  const total = tareas.length;
  const comp = tareas.filter(t => t.estado === 'Completada').length;
  const pend = tareas.filter(t => t.estado === 'Pendiente').length;
  const totalKM = kms.reduce((s, r) => s + (r.kmRec || 0), 0);
  const totalEn = kms.reduce((s, r) => s + (r.entregas || 0), 0);
  const cumpl = total ? Math.round(comp / total * 100) : 0;

  const kpis = document.getElementById('dm-kpis');
  if (kpis) {
    kpis.innerHTML = `
      <div class="card"><div class="card-icon ci-blue"><i class="fas fa-list-check"></i></div><div class="card-val">${total}</div><div class="card-lbl">Tareas Mes</div></div>
      <div class="card"><div class="card-icon ci-green"><i class="fas fa-check-double"></i></div><div class="card-val">${comp}</div><div class="card-lbl">Completas</div></div>
      <div class="card"><div class="card-icon ci-red"><i class="fas fa-hourglass-half"></i></div><div class="card-val">${pend}</div><div class="card-lbl">Pendientes</div></div>
      <div class="card"><div class="card-icon ci-amber"><i class="fas fa-percent"></i></div><div class="card-val">${cumpl}%</div><div class="card-lbl">Cumplimiento</div></div>
      <div class="card"><div class="card-icon ci-purple"><i class="fas fa-road"></i></div><div class="card-val">${totalKM.toLocaleString()}</div><div class="card-lbl">KM Mes</div></div>
      <div class="card"><div class="card-icon ci-cyan"><i class="fas fa-box"></i></div><div class="card-val">${totalEn}</div><div class="card-lbl">Entregas Mes</div></div>
    `;
  }

  const activos = conds.filter(c => c.estado === 'Activo');
  const shortName = c => `${c.nombres.split(' ')[0]} ${c.apellidos.split(' ')[0]}`;

  // Cumplimiento por conductor
  const cumData = activos.map(c => {
    const tc = tareas.filter(t => t.respId === c.id);
    return tc.length ? Math.round(tc.filter(t => t.estado === 'Completada').length / tc.length * 100) : 0;
  });

  if (dmChCum) dmChCum.destroy();
  const ctxCum = document.getElementById('dm-ch-cum')?.getContext('2d');
  if (ctxCum) {
    dmChCum = new Chart(ctxCum, {
      type: 'bar',
      data: { labels: activos.length ? activos.map(shortName) : ['Sin datos'], datasets: [{ label: '%', data: cumData.length ? cumData : [0], backgroundColor: '#10b981', borderRadius: 5 }] },
      options: { responsive: true, scales: { y: { beginAtZero: true, max: 100, ticks: { callback: v => v + '%' } } }, plugins: { legend: { display: false } } }
    });
  }

  // Tiempo real vs estimado
  const tiEst = activos.map(c => tareas.filter(t => t.respId === c.id && t.estado === 'Completada').reduce((s, t) => s + (t.tiempo || 0), 0));
  const tiReal = activos.map(c => tareas.filter(t => t.respId === c.id && t.estado === 'Completada').reduce((s, t) => s + (t.tiempoReal || 0), 0));

  if (dmChTiem) dmChTiem.destroy();
  const ctxTiem = document.getElementById('dm-ch-tiem')?.getContext('2d');
  if (ctxTiem) {
    dmChTiem = new Chart(ctxTiem, {
      type: 'bar',
      data: {
        labels: activos.length ? activos.map(shortName) : ['Sin datos'],
        datasets: [
          { label: 'Estimado', data: tiEst.length ? tiEst : [0], backgroundColor: '#93c5fd', borderRadius: 4 },
          { label: 'Real', data: tiReal.length ? tiReal : [0], backgroundColor: '#3b82f6', borderRadius: 4 },
        ]
      },
      options: { responsive: true, scales: { y: { beginAtZero: true } }, plugins: { legend: { position: 'bottom' } } }
    });
  }

  // KM por conductor en el mes
  const kmMes = activos.map(c => kms.filter(r => r.condId === c.id).reduce((s, r) => s + (r.kmRec || 0), 0));
  if (dmChKM) dmChKM.destroy();
  const ctxKMMes = document.getElementById('dm-ch-km')?.getContext('2d');
  if (ctxKMMes) {
    dmChKM = new Chart(ctxKMMes, {
      type: 'bar',
      data: { labels: activos.length ? activos.map(shortName) : ['Sin datos'], datasets: [{ label: 'KM', data: kmMes.length ? kmMes : [0], backgroundColor: '#8b5cf6', borderRadius: 5 }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  }

  // Tabla rendimiento
  const tbody = document.getElementById('dm-tbody');
  if (!tbody) return;

  if (!activos.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty" style="padding:20px"><i class="fas fa-users"></i><p>No hay conductores activos.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = activos.map(c => {
    const tc = tareas.filter(t => t.respId === c.id);
    const compC = tc.filter(t => t.estado === 'Completada');
    const pct = tc.length ? Math.round(compC.length / tc.length * 100) : 0;
    const kmC = kms.filter(r => r.condId === c.id).reduce((s, r) => s + (r.kmRec || 0), 0);
    const enC = kms.filter(r => r.condId === c.id).reduce((s, r) => s + (r.entregas || 0), 0);
    const retC = kms.filter(r => r.condId === c.id).reduce((s, r) => s + (r.retornos || 0), 0);
    const eff = compC.length
      ? Math.round(compC.reduce((s, t) => s + (t.tiempo && t.tiempoReal ? t.tiempo / t.tiempoReal * 100 : 100), 0) / compC.length) : 0;
    const clsPct = pct >= 80 ? 'badge-green' : pct >= 50 ? 'badge-amber' : 'badge-red';
    const clsEff = eff >= 90 ? 'badge-green' : eff >= 70 ? 'badge-amber' : 'badge-red';

    return `<tr>
      <td><strong>${c.nombres} ${c.apellidos}</strong></td>
      <td>${tc.length}</td>
      <td>${compC.length}</td>
      <td>
        <div class="eff-bar">
          <span class="badge ${clsPct}">${pct}%</span>
          <div class="prog-bar" style="width:80px"><div class="prog-fill" style="width:${pct}%;background:${pct >= 80 ? 'var(--success)' : pct >= 50 ? 'var(--warning)' : 'var(--danger)'}"></div></div>
        </div>
      </td>
      <td>${kmC.toLocaleString()} km</td>
      <td>${enC}</td>
      <td>${retC}</td>
      <td><span class="badge ${clsEff}">${eff}%</span></td>
    </tr>`;
  }).join('');
}



// ─── CONTROL DE ASISTENCIA ──────────────────────────────────────────────────

const ASIS_ESTADOS = {
  P: { lbl: 'Presente', cls: 'asis-p' },
  A: { lbl: 'Ausente', cls: 'asis-a' },
  T: { lbl: 'Tardanza', cls: 'asis-t' },
  M: { lbl: 'Enfermedad', cls: 'asis-m' },
  PM: { lbl: 'Presente Almacén', cls: 'asis-pm' },
  AM: { lbl: 'Ausente Almacén', cls: 'asis-am' },
  V: { lbl: 'Vacaciones', cls: 'asis-v' },
  L: { lbl: 'Licencia', cls: 'asis-l' }
};

function showAsisView(view) {
  const listEl = document.getElementById('asis-view-list');
  const statsEl = document.getElementById('asis-view-stats');
  if (listEl) listEl.style.display = view === 'list' ? 'block' : 'none';
  if (statsEl) statsEl.style.display = view === 'stats' ? 'block' : 'none';
  if (view === 'stats') renderAsistenciaStats();
}

function fillAsisSelects() {
  const conds = db(K.cond).filter(c => c.estado === 'Activo');
  ['f-asis-cond', 'asis-m-cond'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = (id === 'f-asis-cond' ? '<option value="">Todos los conductores</option>' : '<option value="">— Seleccionar —</option>') +
      conds.map(c => `<option value="${c.id}">${c.nombres} ${c.apellidos}</option>`).join('');
    el.value = prev;
  });
  const fFecha = document.getElementById('f-asis-fecha');
  if (fFecha && !fFecha.value) fFecha.value = today();
}

function openAsisModal(id = null) {
  ['asis-id', 'asis-m-cond', 'asis-hora-ini', 'asis-hora-fin', 'asis-obs'].forEach(f => {
    const el = document.getElementById(f); if (el) el.value = '';
  });
  const estEl = document.getElementById('asis-estado');
  if (estEl) estEl.value = 'P';
  const fecEl = document.getElementById('asis-fecha');
  if (fecEl) fecEl.value = today();
  const titEl = document.getElementById('masis-title');
  if (titEl) titEl.textContent = 'Registrar Asistencia';

  if (id) {
    const a = db(K.asis).find(x => x.id === id);
    if (a) {
      document.getElementById('asis-id').value = a.id;
      document.getElementById('asis-m-cond').value = a.condId;
      document.getElementById('asis-fecha').value = a.fecha;
      filterAsisStates(); // Filter based on loaded conductor
      document.getElementById('asis-estado').value = a.estado;
      document.getElementById('asis-hora-ini').value = a.horaIni || '';
      document.getElementById('asis-hora-fin').value = a.horaFin || '';
      document.getElementById('asis-obs').value = a.obs || '';
      if (titEl) titEl.textContent = 'Editar Asistencia';
    }
  }
  openModal('modal-asis');
}

/**
 * Filters attendance states based on the selected worker's role
 */
function filterAsisStates() {
  const condId = document.getElementById('asis-m-cond').value;
  const estEl = document.getElementById('asis-estado');
  if (!estEl) return;

  const currentVal = estEl.value;
  const c = db(K.cond).find(x => x.id === condId);
  const role = c ? c.role : 'Conductor';

  // State definitions
  const states = [
    { v: 'P', t: 'P - Presente (Ruta)', r: ['Conductor', 'Conductor + Almacenero'] },
    { v: 'PM', t: 'PM - Presente Almacén', r: ['Almacenero', 'Conductor + Almacenero'] },
    { v: 'A', t: 'A - Ausente (Ruta)', r: ['Conductor', 'Conductor + Almacenero'] },
    { v: 'AM', t: 'AM - Ausente Almacén', r: ['Almacenero', 'Conductor + Almacenero'] },
    { v: 'T', t: 'T - Tardanza', r: ['Conductor', 'Almacenero', 'Conductor + Almacenero'] },
    { v: 'M', t: 'M - Enfermedad', r: ['Conductor', 'Almacenero', 'Conductor + Almacenero'] },
    { v: 'V', t: 'V - Vacaciones', r: ['Conductor', 'Almacenero', 'Conductor + Almacenero'] },
    { v: 'L', t: 'L - Licencia', r: ['Conductor', 'Almacenero', 'Conductor + Almacenero'] }
  ];

  const filtered = states.filter(s => s.r.includes(role));
  
  estEl.innerHTML = filtered.map(s => `<option value="${s.v}">${s.t}</option>`).join('');
  
  // Try to restore previous value if still valid
  if (filtered.some(s => s.v === currentVal)) {
    estEl.value = currentVal;
  } else {
    estEl.value = filtered[0]?.v || '';
  }
}

function saveAsistencia() {
  const condId = document.getElementById('asis-m-cond').value;
  const fecha = document.getElementById('asis-fecha').value;
  const estado = document.getElementById('asis-estado').value;

  if (!condId || !fecha) {
    toast('Conductor y fecha son obligatorios', 'error');
    return;
  }

  const id = document.getElementById('asis-id').value;
  const data = db(K.asis);

  const obj = {
    id: id || uid(),
    condId, fecha, estado,
    horaIni: document.getElementById('asis-hora-ini').value,
    horaFin: document.getElementById('asis-hora-fin').value,
    obs: document.getElementById('asis-obs').value.trim(),
    ts: new Date().toISOString()
  };

  let prev = null;
  let isEdit = false;
  if (id) {
    isEdit = true;
    const i = data.findIndex(x => x.id === id);
    if (i >= 0) { prev = { ...data[i] }; data[i] = obj; }
  } else {
    const exist = data.findIndex(x => x.condId === condId && x.fecha === fecha);
    if (exist >= 0) {
      if (!confirm('Ya existe un registro para este conductor en esta fecha. ¿Deseas sobrescribirlo?')) return;
      prev = { ...data[exist] };
      isEdit = true;
      data[exist] = obj;
    } else {
      data.push(obj);
    }
  }

  saveDB(K.asis, data);
  closeModal('modal-asis');
  renderAsistencia();

  const estLbl = (ASIS_ESTADOS[obj.estado] && ASIS_ESTADOS[obj.estado].lbl) || obj.estado;
  const prevLbl = prev ? ((ASIS_ESTADOS[prev.estado] && ASIS_ESTADOS[prev.estado].lbl) || prev.estado) : '';
  addAuditLog({
    module: AUDIT_MODULES.ASISTENCIA,
    type: isEdit ? AUDIT_TYPES.CAMBIO : AUDIT_TYPES.CREACION,
    action: `Asistencia ${fecha}: ${auditCondName(condId)} → ${estLbl}`,
    driverId: condId,
    driverName: auditCondName(condId),
    oldValue: prevLbl,
    newValue: estLbl,
    status: estLbl,
    observation: obj.obs || `Entrada ${obj.horaIni || '—'} · Salida ${obj.horaFin || '—'}`
  });

  toast('Asistencia guardada', 'success');
}

function delAsistencia(id) {
  if (!confirm('¿Eliminar este registro de asistencia?')) return;
  const target = db(K.asis).find(x => x.id === id);
  saveDB(K.asis, db(K.asis).filter(x => x.id !== id));
  renderAsistencia();
  if (target) {
    const estLbl = (ASIS_ESTADOS[target.estado] && ASIS_ESTADOS[target.estado].lbl) || target.estado;
    addAuditLog({
      module: AUDIT_MODULES.ASISTENCIA,
      type: AUDIT_TYPES.ELIMINACION,
      action: `Eliminación de asistencia ${target.fecha}`,
      driverId: target.condId,
      driverName: auditCondName(target.condId),
      oldValue: estLbl,
      observation: target.obs || `Estado al borrar: ${estLbl}`
    });
  }
  toast('Registro eliminado', 'warning');
}

function renderAsistencia() {
  const fFecha = document.getElementById('f-asis-fecha')?.value;
  const fCond = document.getElementById('f-asis-cond')?.value;
  const fEst = document.getElementById('f-asis-est')?.value;

  let records = db(K.asis).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.ts.localeCompare(a.ts));
  const user = getSession();

  if (user && user.role === 'USUARIO') {
    records = records.filter(r => r.condId === user.condId);
  } else {
    if (fCond) records = records.filter(r => r.condId === fCond);
  }

  if (fFecha) records = records.filter(r => r.fecha === fFecha);
  if (fEst) records = records.filter(r => r.estado === fEst);

  const tbody = document.getElementById('tb-asistencia');
  if (!tbody) return;

  if (!records.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty"><i class="fas fa-user-check"></i><p>No hay registros de asistencia.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = records.map(r => {
    const est = ASIS_ESTADOS[r.estado] || { lbl: r.estado, cls: '' };
    return `<tr>
      <td>${fmtDate(r.fecha)}</td>
      <td><strong>${condName(r.condId)}</strong></td>
      <td><span class="badge ${est.cls}">${est.lbl}</span></td>
      <td>${r.horaIni || '—'}</td>
      <td>${r.horaFin || '—'}</td>
      <td><span style="font-size:12px;color:var(--text-muted)">${r.obs || '—'}</span></td>
      <td style="white-space:nowrap">
        <button class="btn btn-secondary btn-sm btn-icon" onclick="openAsisModal('${r.id}')"><i class="fas fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="delAsistencia('${r.id}')"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`;
  }).join('');
}

let chAsisMensual;

function renderAsistenciaStats() {
  const allAsis = db(K.asis);
  const conds = db(K.cond).filter(c => c.estado === 'Activo');

  const hoy = today();
  const asisHoy = allAsis.filter(a => a.fecha === hoy);
  const presentes = asisHoy.filter(a => ['P', 'PM', 'T'].includes(a.estado)).length;
  const presRuta = asisHoy.filter(a => ['P', 'T'].includes(a.estado)).length;
  const presAlm = asisHoy.filter(a => a.estado === 'PM').length;
  const ausentes = asisHoy.filter(a => ['A', 'AM'].includes(a.estado)).length;
  const tardanzas = asisHoy.filter(a => a.estado === 'T').length;

  const kpis = document.getElementById('asis-kpi-cards');
  if (kpis) {
    kpis.innerHTML = `
      <div class="card"><div class="card-icon ci-green"><i class="fas fa-user-check"></i></div><div class="card-val">${presentes}</div><div class="card-lbl">Presentes Hoy</div></div>
      <div class="card"><div class="card-icon ci-blue"><i class="fas fa-truck-moving"></i></div><div class="card-val">${presRuta}</div><div class="card-lbl">Asistencia Ruta</div></div>
      <div class="card"><div class="card-icon ci-purple"><i class="fas fa-warehouse"></i></div><div class="card-val">${presAlm}</div><div class="card-lbl">Asistencia Almacén</div></div>
      <div class="card"><div class="card-icon ci-red"><i class="fas fa-user-xmark"></i></div><div class="card-val">${ausentes}</div><div class="card-lbl">Ausentes Hoy</div></div>
      <div class="card"><div class="card-icon ci-amber"><i class="fas fa-clock"></i></div><div class="card-val">${tardanzas}</div><div class="card-lbl">Tardanzas Hoy</div></div>
      <div class="card"><div class="card-icon ci-blue"><i class="fas fa-percent"></i></div><div class="card-val">${conds.length ? Math.round(presentes / conds.length * 100) : 0}%</div><div class="card-lbl">% Asistencia Hoy</div></div>
    `;
  }

  const mesActual = hoy.slice(0, 7);
  const asisMes = allAsis.filter(a => a.fecha.startsWith(mesActual));
  let alertHtml = '';

  conds.forEach(c => {
    const cAsis = asisMes.filter(a => a.condId === c.id);
    const faltas = cAsis.filter(a => ['A', 'AM'].includes(a.estado)).length;
    const tards = cAsis.filter(a => a.estado === 'T').length;
    const worked = cAsis.filter(a => ['P', 'PM', 'T'].includes(a.estado)).length;
    const totalDays = cAsis.length;
    const perc = totalDays ? (worked / totalDays * 100) : 100;

    if (faltas >= 3) alertHtml += `<div class="alert alert-danger"><i class="fas fa-exclamation-circle"></i> <strong>${c.nombres}</strong> tiene ${faltas} ausencias este mes.</div>`;
    if (tards >= 5) alertHtml += `<div class="alert alert-warning"><i class="fas fa-clock"></i> <strong>${c.nombres}</strong> tiene ${tards} tardanzas este mes.</div>`;
    if (totalDays > 5 && perc < 80) alertHtml += `<div class="alert alert-warning"><i class="fas fa-chart-line"></i> <strong>${c.nombres}</strong> tiene baja asistencia (${Math.round(perc)}%).</div>`;
  });
  const alertCont = document.getElementById('asis-alerts');
  if (alertCont) alertCont.innerHTML = alertHtml;

  const tbody = document.getElementById('tb-asis-stats');
  if (tbody) {
    tbody.innerHTML = conds.map(c => {
      const cAsis = allAsis.filter(a => a.condId === c.id);
      const pres = cAsis.filter(a => ['P', 'PM', 'T'].includes(a.estado)).length;
      const aus = cAsis.filter(a => ['A', 'AM'].includes(a.estado)).length;
      const tar = cAsis.filter(a => a.estado === 'T').length;
      const total = cAsis.length;
      const perc = total ? Math.round(pres / total * 100) : 0;

      let badgeCls = 'badge-gray';
      let estLbl = 'Sin datos';
      if (total > 0) {
        if (perc >= 95) { badgeCls = 'badge-green'; estLbl = 'Excelente'; }
        else if (perc >= 85) { badgeCls = 'badge-blue'; estLbl = 'Bueno'; }
        else if (perc >= 75) { badgeCls = 'badge-amber'; estLbl = 'Regular'; }
        else { badgeCls = 'badge-red'; estLbl = 'Crítico'; }
      }

      return `<tr>
        <td><strong>${c.nombres} ${c.apellidos}</strong></td>
        <td>${total}</td>
        <td>${pres}</td>
        <td>${aus}</td>
        <td>${tar}</td>
        <td><strong>${perc}%</strong></td>
        <td><span class="badge ${badgeCls}">${estLbl}</span></td>
      </tr>`;
    }).join('');
  }

  const last15 = Array.from({ length: 15 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - 14 + i);
    return d.toISOString().split('T')[0];
  });
  const percDia = last15.map(d => {
    const diaAsis = allAsis.filter(a => a.fecha === d);
    if (!diaAsis.length) return null;
    const pres = diaAsis.filter(a => ['P', 'PM', 'T'].includes(a.estado)).length;
    return Math.round(pres / diaAsis.length * 100);
  });

  if (chAsisMensual) chAsisMensual.destroy();
  const ctx = document.getElementById('ch-asis-mensual')?.getContext('2d');
  if (ctx) {
    chAsisMensual = new Chart(ctx, {
      type: 'line',
      data: {
        labels: last15.map(d => d.slice(8) + '/' + d.slice(5, 7)),
        datasets: [{
          label: '% Asistencia',
          data: percDia,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16,185,129,0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        scales: { y: { beginAtZero: true, max: 100 } },
        plugins: { legend: { display: false } }
      }
    });
  }

  const topList = conds.map(c => {
    const ca = allAsis.filter(a => a.condId === c.id);
    const p = ca.length ? Math.round(ca.filter(a => ['P', 'PM', 'T'].includes(a.estado)).length / ca.length * 100) : 0;
    return { name: c.nombres, perc: p };
  }).sort((a, b) => b.perc - a.perc).slice(0, 5);

  const topCont = document.getElementById('asis-top-list');
  if (topCont) {
    topCont.innerHTML = topList.map(t => `
      <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px">
        <span>${t.name}</span>
        <strong>${t.perc}%</strong>
      </div>
      <div style="height:6px; background:var(--surface2); border-radius:3px; margin-bottom:12px">
        <div style="height:100%; width:${t.perc}%; background:var(--success); border-radius:3px"></div>
      </div>
    `).join('');
  }

  const incList = conds.map(c => {
    const ca = allAsis.filter(a => a.condId === c.id);
    const incs = ca.filter(a => ['A', 'AM', 'T'].includes(a.estado)).length;
    return { name: c.nombres, count: incs };
  }).sort((a, b) => b.count - a.count).slice(0, 5);

  const incCont = document.getElementById('asis-incidences-list');
  if (incCont) {
    incCont.innerHTML = incList.map(t => `
      <div style="display:flex; justify-content:space-between; margin-bottom:10px; font-size:13px">
        <span>${t.name}</span>
        <span class="badge badge-red">${t.count} incidencias</span>
      </div>
    `).join('');
  }
}

function exportAsisExcel() {
  const records = db(K.asis).sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!records.length) { toast('No hay datos para exportar', 'error'); return; }

  const data = records.map(r => ({
    Fecha: r.fecha,
    Conductor: condName(r.condId),
    Estado: ASIS_ESTADOS[r.estado]?.lbl || r.estado,
    'Hora Entrada': r.horaIni || '',
    'Hora Salida': r.horaFin || '',
    Observaciones: r.obs || ''
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Asistencia");
  XLSX.writeFile(wb, `Asistencia_KilometrosPRO_${today()}.xlsx`);
  toast('Excel generado correctamente', 'success');
}

function exportAsisPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text("Reporte de Asistencia — KilómetrosPRO", 14, 20);
  doc.setFontSize(10);
  doc.text(`Generado el: ${new Date().toLocaleString()}`, 14, 28);

  const records = db(K.asis).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const body = records.map(r => [
    fmtDate(r.fecha),
    condName(r.condId),
    ASIS_ESTADOS[r.estado]?.lbl || r.estado,
    r.horaIni || '—',
    r.horaFin || '—',
    r.obs || ''
  ]);

  doc.autoTable({
    startY: 35,
    head: [['Fecha', 'Conductor', 'Estado', 'Entrada', 'Salida', 'Obs.']],
    body: body,
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] }
  });

  doc.save(`Asistencia_KilometrosPRO_${today()}.pdf`);
  toast('PDF generado correctamente', 'success');
}

// ─── INIT ────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const now = new Date();
  const dateDisplay = document.getElementById('tb-date');
  if (dateDisplay) {
    dateDisplay.textContent = now.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  const mesSel = document.getElementById('dm-mes');
  if (mesSel) mesSel.value = now.getMonth();

  const anioInp = document.getElementById('dm-anio');
  if (anioInp) anioInp.value = now.getFullYear();

  const kmFecha = document.getElementById('km-fecha');
  if (kmFecha) kmFecha.value = today();

  const tFecha = document.getElementById('t-fecha');
  if (tFecha) tFecha.value = today();

  const actInp = document.getElementById('act-inp');
  if (actInp) {
    actInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); addAct(); }
    });
  }

  renderDashboard();
});
