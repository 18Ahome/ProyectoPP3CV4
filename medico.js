const API_URL = 'http://localhost:3000';
const NOMBRES_DIAS = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };

let usuarioActual = null;
let listaCitasCache = [];
let listaConsultoriosCache = [];
let listaDoctoresCache = [];
let bloquesDoctorSeleccionados = new Set();

function formatearFechaLocal(fechaISO) {
  if (!fechaISO) return '';
  const d = new Date(fechaISO);
  if (isNaN(d.getTime())) return String(fechaISO).replace('T', ' ').slice(0, 16);
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  const hrs = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${anio}-${mes}-${dia} ${hrs}:${min}`;
}

function mostrarAlerta(texto, tipo = 'error') {
  const mensaje = Array.isArray(texto) ? texto.join(' | ') : texto;
  const esExito = tipo === 'exito';
  const duracionMs = esExito ? 4500 : 7000;

  const dialogAbierto = document.querySelector('dialog[open]');
  const nodoPadre = dialogAbierto || document.body;

  let contenedor = nodoPadre.querySelector(':scope > .ebersys-toast-container');
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.className = 'ebersys-toast-container';
    nodoPadre.appendChild(contenedor);
  }

  const toast = document.createElement('div');
  toast.className = `ebersys-toast ${esExito ? 'exito' : 'error'}`;
  toast.innerHTML = `
    <div class="ebersys-toast-icon">${esExito ? '✅' : '🚫'}</div>
    <div class="ebersys-toast-body">
      <div class="ebersys-toast-title">${esExito ? 'Operación Exitosa' : 'Aviso de Validación'}</div>
      <div class="ebersys-toast-msg"></div>
    </div>
    <button type="button" class="ebersys-toast-close" aria-label="Cerrar notificación">✕</button>
    <div class="ebersys-toast-progress" style="animation-duration: ${duracionMs}ms;"></div>
  `;

  toast.querySelector('.ebersys-toast-msg').textContent = mensaje;

  const cerrarToast = () => {
    if (toast.classList.contains('closing')) return;
    toast.classList.add('closing');
    setTimeout(() => toast.remove(), 280);
  };

  toast.querySelector('.ebersys-toast-close').addEventListener('click', cerrarToast);
  contenedor.appendChild(toast);

  setTimeout(cerrarToast, duracionMs);
}

function formatearHorarios(horarios) {
  if (!horarios || horarios.length === 0) return 'Sin horario configurado';
  const ordenados = [...horarios].sort((a, b) => a.diaSemana - b.diaSemana);
  return `${ordenados.map((h) => NOMBRES_DIAS[h.diaSemana]).join(', ')} de ${ordenados[0].horaInicio.slice(0, 5)} a ${ordenados[0].horaFin.slice(0, 5)} hrs`;
}

function cerrarSesion() {
  localStorage.removeItem('hospital_sesion');
  window.location.href = 'login.html';
}

async function inicializarMedico() {
  const hoy = new Date();
  const fechaLocalHoy = new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  ['inputFechaCita', 'bloqueoFecha', 'cancelDocNuevaFecha'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) { el.min = fechaLocalHoy; el.value = fechaLocalHoy; }
  });

  const sesion = localStorage.getItem('hospital_sesion');
  if (sesion) {
    usuarioActual = JSON.parse(sesion);
  } else {
    const resDoc = await fetch(`${API_URL}/catalogos/doctores`);
    const docs = await resDoc.json();
    if (docs.length > 0) {
      usuarioActual = {
        id: docs[0].usuarioId,
        nombre: docs[0].usuario.nombre,
        apellidoPaterno: docs[0].usuario.apellidoPaterno,
        rol: 'doctor',
      };
    }
  }

  if (usuarioActual) {
    document.getElementById('lblNombreUsuario').textContent = `${usuarioActual.nombre} ${usuarioActual.apellidoPaterno}`;
  }

  await cargarCatalogos();
  await Promise.all([
    cargarCitas(),
    cargarBloquesParaCancelarUI(),
  ]);
}

async function cargarCatalogos() {
  const [resPac, resDoc, resCon] = await Promise.all([
    fetch(`${API_URL}/catalogos/pacientes`),
    fetch(`${API_URL}/catalogos/doctores`),
    fetch(`${API_URL}/catalogos/consultorios`),
  ]);
  const pacientes = await resPac.json();
  listaDoctoresCache = await resDoc.json();
  const todosConsultorios = await resCon.json();

  // Solo listar consultorios que tengan al menos un médico asignado de su misma especialidad
  listaConsultoriosCache = todosConsultorios.filter((c) =>
    (c.doctoresAsignados || []).some(
      (d) => (d.especialidad || '').trim() === (c.especialidad || '').trim()
    )
  );

  document.getElementById('selectPaciente').innerHTML = pacientes
    .map((p) => `<option value="${p.usuarioId}">${p.usuario.nombre} ${p.usuario.apellidoPaterno} (NSS: ${p.numSeguridadSocial})</option>`)
    .join('');

  const miDoc = listaDoctoresCache.find((d) => d.usuarioId === usuarioActual?.id) || listaDoctoresCache[0];
  if (miDoc) {
    document.getElementById('selectDoctorBloqueo').innerHTML =
      `<option value="${miDoc.usuarioId}">${miDoc.usuario.nombre} ${miDoc.usuario.apellidoPaterno} (${miDoc.especialidad})</option>`;
  }

  // Filtrar solo los consultorios asignados al médico con sesión activa
  const idMedicoActivo = usuarioActual?.id || miDoc?.usuarioId;
  const misConsultorios = idMedicoActivo
    ? listaConsultoriosCache.filter((c) =>
        (c.doctoresAsignados || []).some((d) => d.usuarioId === idMedicoActivo)
      )
    : listaConsultoriosCache;

  const selectConsultorio = document.getElementById('selectConsultorio');
  if (misConsultorios.length === 0) {
    selectConsultorio.innerHTML = '<option value="">No tienes consultorios asignados</option>';
  } else {
    const grupos = {};
    for (const c of misConsultorios) {
      const esp = c.especialidad || 'Medicina General';
      if (!grupos[esp]) grupos[esp] = [];
      grupos[esp].push(c);
    }
    selectConsultorio.innerHTML = Object.keys(grupos)
      .map((esp) => `<optgroup label="🩺 ${esp}">${grupos[esp].map((c) => `<option value="${c.id}">${c.numero} (${c.ubicacionPiso})</option>`).join('')}</optgroup>`)
      .join('');
  }

  actualizarInfoConsultorioCita();
}

function actualizarInfoConsultorioCita() {
  const consultorioId = document.getElementById('selectConsultorio').value;
  const consultorio = listaConsultoriosCache.find((c) => c.id === consultorioId);
  const infoBox = document.getElementById('infoHorarioConsultorio');
  const selectDoc = document.getElementById('selectDoctor');

  if (!consultorio) {
    if (infoBox) infoBox.innerHTML = 'No tienes consultorios asignados actualmente.';
    if (selectDoc) selectDoc.innerHTML = '<option value="">Sin médico disponible</option>';
    return;
  }

  const doctores = (consultorio.doctoresAsignados || []).filter(
    (d) => (d.especialidad || '').trim() === (consultorio.especialidad || '').trim()
  );

  // Dejar únicamente al médico con sesión activa en el selector
  const doctoresPropios = usuarioActual?.id
    ? doctores.filter((d) => d.usuarioId === usuarioActual.id)
    : doctores;

  infoBox.innerHTML = `
    <strong>📌 Especialidad:</strong> ${consultorio.especialidad}<br>
    <strong>🕒 Horario de atención:</strong> ${formatearHorarios(consultorio.horarios)}<br>
    <strong>🩺 Médicos asignados:</strong> ${
      doctores.length > 0
        ? doctores.map((d) => `${d.usuario.nombre} ${d.usuario.apellidoPaterno}`).join(', ')
        : 'Sin médicos de esta especialidad asignados'
    }
  `;

  selectDoc.innerHTML =
    doctoresPropios.length > 0
      ? doctoresPropios
          .map((d) => `<option value="${d.usuarioId}">${d.usuario.nombre} ${d.usuario.apellidoPaterno} - ${d.especialidad}</option>`)
          .join('')
      : '<option value="">Sin médico disponible</option>';

  cargarSlotsDisponiblesUI();
}

async function cargarSlotsDisponiblesUI() {
  const consultorioId = document.getElementById('selectConsultorio').value;
  const doctorId = document.getElementById('selectDoctor').value;
  const fecha = document.getElementById('inputFechaCita').value;
  const contenedor = document.getElementById('contenedorSlots');
  document.getElementById('inputSlotSeleccionado').value = '';

  if (!consultorioId || !doctorId || !fecha) return;
  const res = await fetch(`${API_URL}/citas/slots-disponibles?consultorioId=${consultorioId}&doctorId=${doctorId}&fecha=${fecha}`);
  const slots = await res.json();

  contenedor.innerHTML = (!Array.isArray(slots) || slots.length === 0)
    ? `<span style="grid-column: 1 / -1; color: var(--danger); font-size: 0.82rem;">⚠️ El consultorio no labora este día.</span>`
    : slots.map((s) => {
        if (s.disponible) return `<button type="button" class="slot-btn" onclick="seleccionarSlot('${s.fechaHoraISO}', this)">${s.hora}</button>`;
        const clase = (s.estadoSlot === 'BLOQUEADO' || s.estadoSlot === 'INACTIVO')
          ? 'slot-bloqueado'
          : (s.estadoSlot === 'PASADO' ? 'slot-pasado' : 'slot-ocupado');
        return `<button type="button" class="slot-btn ${clase}" disabled>${s.hora}<br><small style="font-size:0.65rem">${s.estadoSlot}</small></button>`;
      }).join('');
}

function seleccionarSlot(fechaHoraISO, btn) {
  document.getElementById('inputSlotSeleccionado').value = fechaHoraISO;
  document.querySelectorAll('#contenedorSlots .slot-btn').forEach((b) => b.classList.remove('selected'));
  btn.classList.add('selected');
}

function horaAMinutosDoc(horaStr) {
  const [h, m] = String(horaStr || '08:00').slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}

function minutosAHoraDoc(minTotal) {
  const h = String(Math.floor(minTotal / 60)).padStart(2, '0');
  const m = String(minTotal % 60).padStart(2, '0');
  return `${h}:${m}`;
}

async function cargarBloquesParaCancelarUI() {
  const contenedor = document.getElementById('contenedorBloquesDoctor');
  const fechaStr = document.getElementById('bloqueoFecha')?.value;
  const doctorId = document.getElementById('selectDoctorBloqueo')?.value || usuarioActual?.id;

  bloquesDoctorSeleccionados.clear();
  if (!contenedor || !fechaStr || !doctorId) return;

  const fechaBase = new Date(`${fechaStr}T00:00:00`);
  if (isNaN(fechaBase.getTime())) return;

  const diaISO = fechaBase.getDay() === 0 ? 7 : fechaBase.getDay();
  const miDoc = listaDoctoresCache.find((d) => d.usuarioId === doctorId);

  let iniTurno = horaAMinutosDoc(miDoc?.horaInicioTurno || '08:00');
  let finTurno = horaAMinutosDoc(miDoc?.horaFinTurno || '16:00');
  if (iniTurno >= finTurno) {
    iniTurno = 8 * 60;
    finTurno = 16 * 60;
  }

  // Reunir todos los bloques de 30 min de todos los consultorios donde atiende este médico ese día
  const misConsultorios = listaConsultoriosCache.filter((c) =>
    (c.doctoresAsignados || []).some((d) => d.usuarioId === doctorId),
  );

  const horasSet = new Set();
  for (const cons of misConsultorios) {
    const horariosDia = (cons.horarios || []).filter((h) => Number(h.diaSemana) === diaISO);
    for (const h of horariosDia) {
      const iniReal = Math.max(horaAMinutosDoc(h.horaInicio), iniTurno);
      const finReal = Math.min(horaAMinutosDoc(h.horaFin), finTurno);
      for (let m = iniReal; m + 30 <= finReal; m += 30) {
        horasSet.add(minutosAHoraDoc(m));
      }
    }
  }

  const bloques = Array.from(horasSet).sort();
  if (bloques.length === 0) {
    contenedor.innerHTML = `<span style="grid-column: 1 / -1; color: var(--danger); font-weight: 600; font-size: 0.82rem;">⚠️ No tienes consultorios con horario laboral asignado en este día.</span>`;
    return;
  }

  // Consultar bloqueos ya existentes para no volver a seleccionar los ya bloqueados
  let bloqueosDelDia = [];
  try {
    const resBloq = await fetch(`${API_URL}/citas/bloqueos`);
    if (resBloq.ok) {
      const todosBloq = await resBloq.json();
      const inicioDia = new Date(`${fechaStr}T00:00:00`);
      const finDia = new Date(`${fechaStr}T23:59:59`);
      bloqueosDelDia = (todosBloq || []).filter((b) => {
        if (b.doctorId !== doctorId) return false;
        const ini = new Date(b.fechaInicio);
        const fin = new Date(b.fechaFin);
        return ini <= finDia && fin >= inicioDia;
      });
    }
  } catch {}

  const ahora = new Date();
  let hayFuturosDisponibles = false;

  const botonesHtml = bloques.map((hora) => {
    const inicioSlot = new Date(`${fechaStr}T${hora}:00`);
    const finSlot = new Date(inicioSlot.getTime() + 30 * 60000);
    const esPasado = inicioSlot <= ahora;
    const bloqueoActivo = bloqueosDelDia.find((b) => {
      const iniB = new Date(b.fechaInicio);
      const finB = new Date(b.fechaFin);
      return inicioSlot < finB && finSlot > iniB;
    });

    if (esPasado) {
      return `<button type="button" class="slot-btn slot-pasado" disabled>${hora}<br><small style="font-size:0.65rem">PASADO</small></button>`;
    }
    if (bloqueoActivo) {
      return `<button type="button" class="slot-btn slot-bloqueado" disabled>${hora}<br><small style="font-size:0.65rem">${bloqueoActivo.estado || 'BLOQUEADO'}</small></button>`;
    }

    hayFuturosDisponibles = true;
    return `<button type="button" class="slot-btn btn-bloque-doc" data-hora="${hora}" onclick="toggleBloqueDoctor('${hora}', this)">${hora}</button>`;
  }).join('');

  const avisoFinDia = !hayFuturosDisponibles
    ? `<span style="grid-column: 1 / -1; color: var(--muted); font-weight: 600; font-size: 0.78rem; margin-bottom: 0.25rem;">ℹ️ Todos los horarios de este día ya finalizaron o están bloqueados. Elige una fecha futura.</span>`
    : '';

  contenedor.innerHTML = avisoFinDia + botonesHtml;
}

function toggleBloqueDoctor(hora, btn) {
  if (bloquesDoctorSeleccionados.has(hora)) {
    bloquesDoctorSeleccionados.delete(hora);
    btn.classList.remove('selected-danger');
  } else {
    bloquesDoctorSeleccionados.add(hora);
    btn.classList.add('selected-danger');
  }
}

function seleccionarTodosBloquesDoctor() {
  const botones = document.querySelectorAll('#contenedorBloquesDoctor .btn-bloque-doc:not(:disabled)');
  if (botones.length === 0) {
    return mostrarAlerta('No hay horarios futuros disponibles para bloquear en esta fecha.', 'error');
  }
  const todos = bloquesDoctorSeleccionados.size === botones.length;
  bloquesDoctorSeleccionados.clear();
  botones.forEach((btn) => {
    const hora = btn.getAttribute('data-hora');
    if (!todos) {
      bloquesDoctorSeleccionados.add(hora);
      btn.classList.add('selected-danger');
    } else {
      btn.classList.remove('selected-danger');
    }
  });
}

async function cargarCitas() {
  const res = await fetch(`${API_URL}/citas`);
  listaCitasCache = await res.json();
  const misCitas = usuarioActual ? listaCitasCache.filter((c) => c.doctorId === usuarioActual.id) : listaCitasCache;

  document.getElementById('kpiProgramadas').textContent = misCitas.filter((c) => c.estado === 'programada').length;
  document.getElementById('kpiFinalizadas').textContent = misCitas.filter((c) => c.estado === 'finalizada').length;
  document.getElementById('kpiCanceladasDoc').textContent = misCitas.filter((c) => c.estado === 'cancelada_medico').length;
  document.getElementById('kpiCanceladasPac').textContent = misCitas.filter((c) => c.estado === 'cancelada' || c.estado === 'inasistencia').length;

  const ahora = new Date();
  const tbody = document.getElementById('tablaCitas');

  tbody.innerHTML = misCitas.length === 0
    ? '<tr><td colspan="6" style="text-align:center;">No tienes citas registradas en tu agenda.</td></tr>'
    : misCitas.map((c) => {
        const fecha = formatearFechaLocal(c.fechaHora);
        const fechaCitaObj = new Date(c.fechaHora);
        // Permite atender desde 10 minutos antes de la cita
        const yaEsHoraDeAtender = ahora.getTime() >= (fechaCitaObj.getTime() - 10 * 60 * 1000);

        const pac = c.paciente ? `${c.paciente.usuario.nombre} ${c.paciente.usuario.apellidoPaterno}` : '';
        const doc = c.doctor ? `${c.doctor.usuario.nombre} ${c.doctor.usuario.apellidoPaterno}` : '';
        const con = c.consultorio ? `${c.consultorio.numero} (${c.consultorio.especialidad})` : '';
        const diag = c.diagnostico
          ? `<strong>${c.diagnostico}</strong><br><small>${c.observaciones || ''}</small>`
          : '<span style="color:#94a3b8">Sin registrar</span>';
        const detalle = c.motivoCancelacion ? `<br><small style="color:var(--muted)">${c.motivoCancelacion}</small>` : '';

        let acciones = '<span style="color:#94a3b8; font-size:0.8rem;">Cerrada</span>';
        if (c.estado === 'programada') {
          const btnAtender = yaEsHoraDeAtender
            ? `<button class="btn btn-sm btn-success" onclick="abrirModalDiagnostico('${c.id}')">Atender (CIE-10)</button>`
            : `<button class="btn btn-sm btn-secondary" disabled title="Disponible a partir de ${fecha}" style="opacity:0.65; cursor:not-allowed;">🕒 Espera horario (${fecha.slice(11)})</button>`;

          acciones = `
            <div style="display:flex; flex-direction:column; gap:0.35rem;">
              ${btnAtender}
              <button class="btn btn-sm btn-danger" onclick="abrirModalCancelarDoctor('${c.id}')">Cancelar / Reagendar</button>
            </div>`;
        }

        return `<tr><td><strong>${fecha}</strong></td><td>${pac}</td><td>${doc}<br><small>${con}</small></td><td><span class="badge badge-${c.estado}">${c.estado.replace('_', ' ')}</span>${detalle}</td><td>${diag}</td><td>${acciones}</td></tr>`;
      }).join('');
}

document.getElementById('formCita').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fechaHora = document.getElementById('inputSlotSeleccionado').value;
  if (!fechaHora) return mostrarAlerta('Selecciona un bloque disponible.', 'error');
  const res = await fetch(`${API_URL}/citas/agendar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pacienteId: document.getElementById('selectPaciente').value,
      doctorId: document.getElementById('selectDoctor').value,
      consultorioId: document.getElementById('selectConsultorio').value,
      fechaHora,
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  mostrarAlerta('¡Cita agendada exitosamente!', 'exito');
  await Promise.all([cargarCitas(), cargarSlotsDisponiblesUI()]);
});

document.getElementById('formBloqueoDoctor').addEventListener('submit', async (e) => {
  e.preventDefault();
  const bloques = Array.from(bloquesDoctorSeleccionados);
  if (bloques.length === 0) return mostrarAlerta('Selecciona al menos un bloque de 30 minutos.', 'error');
  const res = await fetch(`${API_URL}/citas/cancelar-bloque-doctor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      doctorId: document.getElementById('selectDoctorBloqueo').value,
      fecha: document.getElementById('bloqueoFecha').value,
      bloques,
      estadoSlot: document.getElementById('bloqueoEstadoSlot').value,
      motivo: document.getElementById('bloqueoMotivo').value.trim(),
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  document.getElementById('bloqueoMotivo').value = '';
  await Promise.all([
    cargarBloquesParaCancelarUI(),
    cargarCitas(),
    cargarSlotsDisponiblesUI(),
  ]);
  mostrarAlerta(data.mensaje, 'exito');
});

function abrirModalDiagnostico(id) {
  const cita = listaCitasCache.find((c) => c.id === id);
  if (!cita) return;

  if (new Date().getTime() < new Date(cita.fechaHora).getTime() - 10 * 60 * 1000) {
    return mostrarAlerta(
      `Aún no es la hora programada de la cita (${formatearFechaLocal(cita.fechaHora)} hrs). Puedes atenderla desde 10 minutos antes de su inicio.`,
      'error'
    );
  }

  document.getElementById('citaIdDiagnostico').value = id;
  const selCIE = document.getElementById('selectCodigoCIE10');
  if (selCIE) selCIE.value = '';
  document.getElementById('inputDiagnostico').value = '';
  document.getElementById('inputObservaciones').value = '';

  document.getElementById('modalDiagnostico').showModal();
}

document.getElementById('formDiagnostico').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('citaIdDiagnostico').value;

  const codigoCIE10 = document.getElementById('selectCodigoCIE10')?.value || '';
  const detalleClinico = document.getElementById('inputDiagnostico').value.trim();
  const diagnosticoNormalizado = codigoCIE10 ? `${codigoCIE10} — ${detalleClinico}` : detalleClinico;

  const res = await fetch(`${API_URL}/citas/${id}/diagnostico`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diagnostico: diagnosticoNormalizado,
      observaciones: document.getElementById('inputObservaciones').value.trim(),
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');

  document.getElementById('modalDiagnostico').close();
  await cargarCitas();
  mostrarAlerta('Diagnóstico CIE-10 registrado y consulta finalizada.', 'exito');
});

function abrirModalCancelarDoctor(citaId) {
  const cita = listaCitasCache.find((c) => c.id === citaId);
  if (!cita) return;

  const pac = cita.paciente ? `${cita.paciente.usuario.nombre} ${cita.paciente.usuario.apellidoPaterno}` : 'Paciente';
  const info = document.getElementById('infoCitaCancelarDoctor');
  if (info) {
    info.textContent = `Cita con ${pac} programada el ${formatearFechaLocal(cita.fechaHora)} hrs.`;
  }

  document.getElementById('cancelDocCitaId').value = cita.id;
  document.getElementById('cancelDocMotivo').value = '';
  document.getElementById('cancelDocQuiereReagendar').value = 'no';
  toggleSeccionReagendarDoctor();
  document.getElementById('modalCancelarCitaDoctor').showModal();
}

function toggleSeccionReagendarDoctor() {
  const quiere = document.getElementById('cancelDocQuiereReagendar').value === 'si';
  document.getElementById('seccionReagendarEnModal').classList.toggle('hidden', !quiere);
  if (quiere) cargarSlotsModalReagendarDoctor();
}

async function cargarSlotsModalReagendarDoctor() {
  const cita = listaCitasCache.find((c) => c.id === document.getElementById('cancelDocCitaId').value);
  const fecha = document.getElementById('cancelDocNuevaFecha').value;
  const contenedor = document.getElementById('contenedorSlotsModalDoctor');
  const inputSlotModal = document.getElementById('cancelDocNuevoSlotISO');

  if (inputSlotModal) inputSlotModal.value = '';
  if (!cita || !fecha || !contenedor) return;

  const res = await fetch(`${API_URL}/citas/slots-disponibles?consultorioId=${cita.consultorioId}&doctorId=${cita.doctorId}&fecha=${fecha}`);
  const slots = await res.json();

  if (!Array.isArray(slots) || slots.length === 0) {
    contenedor.innerHTML = `<span style="grid-column: 1 / -1; color: var(--danger); font-size: 0.82rem; font-weight: 600;">⚠️ El consultorio o el médico no tienen turnos disponibles en esta fecha.</span>`;
    return;
  }

  contenedor.innerHTML = slots.map((s) => {
    if (s.disponible) {
      return `<button type="button" class="slot-btn" onclick="seleccionarSlotModalDoctor('${s.fechaHoraISO}', this)">${s.hora}</button>`;
    }
    const clase = (s.estadoSlot === 'BLOQUEADO' || s.estadoSlot === 'INACTIVO')
      ? 'slot-bloqueado'
      : (s.estadoSlot === 'PASADO' ? 'slot-pasado' : 'slot-ocupado');
    return `<button type="button" class="slot-btn ${clase}" disabled>${s.hora}<br><small style="font-size:0.65rem">${s.estadoSlot}</small></button>`;
  }).join('');
}

function seleccionarSlotModalDoctor(fechaHoraISO, btn) {
  document.getElementById('cancelDocNuevoSlotISO').value = fechaHoraISO;
  document
    .querySelectorAll('#contenedorSlotsModalDoctor .slot-btn')
    .forEach((b) => b.classList.remove('selected'));
  btn.classList.add('selected');
}

document.getElementById('formCancelarCitaDoctor').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('cancelDocCitaId').value;
  const reagendar = document.getElementById('cancelDocQuiereReagendar').value === 'si';
  const nuevaFechaHora = document.getElementById('cancelDocNuevoSlotISO').value;

  if (reagendar && !nuevaFechaHora) {
    return mostrarAlerta('Selecciona un bloque de horario disponible (30 min) para reagendar la cita.', 'error');
  }

  const res = await fetch(`${API_URL}/citas/${id}/cancelar-doctor`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      motivo: document.getElementById('cancelDocMotivo').value.trim(),
      reagendar,
      nuevaFechaHora: reagendar ? nuevaFechaHora : undefined,
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  document.getElementById('modalCancelarCitaDoctor').close();
  await Promise.all([cargarCitas(), cargarSlotsDisponiblesUI()]);
  mostrarAlerta(data.mensaje, 'exito');
});

inicializarMedico();