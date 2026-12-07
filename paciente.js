const API_URL = 'http://localhost:3000';
const NOMBRES_DIAS = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };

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

function obtenerFechaLocalHoy() {
  const hoy = new Date();
  return new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000).toISOString().split('T')[0];
}

let usuarioActual = null;
let listaConsultoriosCache = [];
let listaDoctoresCache = [];
let listaCitasCache = [];

function asegurarEstilosToast() {
  if (document.getElementById('ebersys-toast-styles')) return;
  const style = document.createElement('style');
  style.id = 'ebersys-toast-styles';
  style.textContent = `
    #alertaGlobal { display: none !important; }
    .ebersys-toast-container {
      position: fixed; bottom: 24px; right: 24px; z-index: 99999;
      display: flex; flex-direction: column-reverse; gap: 12px;
      max-width: 420px; width: calc(100vw - 48px); pointer-events: none;
    }
    .ebersys-toast {
      pointer-events: auto; position: relative; display: flex; align-items: flex-start;
      gap: 12px; padding: 15px 18px; border-radius: 16px;
      background: rgba(255, 255, 255, 0.96); backdrop-filter: blur(16px);
      box-shadow: 0 18px 38px rgba(35, 113, 186, 0.2), 0 4px 12px rgba(0, 0, 0, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.9); overflow: hidden;
      animation: toastPushUpIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .ebersys-toast.closing { animation: toastPushUpOut 0.28s ease forwards; }
    .ebersys-toast.error { border-left: 6px solid #900C3F; background: linear-gradient(135deg, rgba(255, 245, 248, 0.98), rgba(255, 255, 255, 0.96)); }
    .ebersys-toast.exito { border-left: 6px solid #06D6A0; background: linear-gradient(135deg, rgba(240, 253, 249, 0.98), rgba(255, 255, 255, 0.96)); }
    .ebersys-toast-icon { font-size: 1.25rem; line-height: 1; margin-top: 2px; flex-shrink: 0; }
    .ebersys-toast-body { flex: 1; min-width: 0; text-align: left; }
    .ebersys-toast-title { font-size: 0.82rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.03em; margin-bottom: 3px; }
    .ebersys-toast.error .ebersys-toast-title { color: #900C3F; }
    .ebersys-toast.exito .ebersys-toast-title { color: #047857; }
    .ebersys-toast-msg { font-size: 0.87rem; font-weight: 500; color: #333333; line-height: 1.4; word-wrap: break-word; }
    .ebersys-toast-close { background: transparent; border: none; color: #666666; font-size: 1rem; font-weight: 700; cursor: pointer; padding: 2px 6px; border-radius: 8px; line-height: 1; }
    .ebersys-toast-progress { position: absolute; bottom: 0; left: 0; height: 3.5px; width: 100%; transform-origin: left; animation: toastProgressShrink linear forwards; }
    .ebersys-toast.error .ebersys-toast-progress { background: linear-gradient(90deg, #900C3F, #FF66C4); }
    .ebersys-toast.exito .ebersys-toast-progress { background: linear-gradient(90deg, #06D6A0, #2371BA); }
    @keyframes toastPushUpIn { from { opacity: 0; transform: translateY(24px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @keyframes toastPushUpOut { from { opacity: 1; transform: translateY(0) scale(1); } to { opacity: 0; transform: translateY(16px) scale(0.95); } }
    @keyframes toastProgressShrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  `;
  document.head.appendChild(style);
}

function mostrarAlerta(texto, tipo = 'error') {
  asegurarEstilosToast();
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
  const dias = ordenados.map((h) => NOMBRES_DIAS[h.diaSemana]).join(', ');
  return `${dias} de ${ordenados[0].horaInicio.slice(0, 5)} a ${ordenados[0].horaFin.slice(0, 5)} hrs`;
}

function cerrarSesion() {
  localStorage.removeItem('hospital_sesion');
  window.location.href = 'login.html';
}

async function inicializarPaciente() {
  asegurarEstilosToast();
  const fechaLocalHoy = obtenerFechaLocalHoy();
  const inputFecha = document.getElementById('inputFechaCita');
  if (inputFecha) {
    inputFecha.min = fechaLocalHoy;
    inputFecha.value = fechaLocalHoy;
  }

  const sesion = localStorage.getItem('hospital_sesion');
  if (!sesion) {
    window.location.href = 'login.html';
    return;
  }

  usuarioActual = JSON.parse(sesion);
  document.getElementById('lblNombreUsuario').textContent = `${usuarioActual.nombre} ${usuarioActual.apellidoPaterno}`;

  await cargarCatalogos();
  await Promise.all([cargarCitas(), cargarNotificacionesUI()]);
}

async function cargarCatalogos() {
  const [resPac, resDoc, resCon] = await Promise.all([
    fetch(`${API_URL}/catalogos/pacientes`),
    fetch(`${API_URL}/catalogos/doctores`),
    fetch(`${API_URL}/catalogos/consultorios`),
  ]);
  const pacientes = await resPac.json();
  listaDoctoresCache = await resDoc.json();
  listaConsultoriosCache = await resCon.json();

  const miPerfil = pacientes.find((p) =>
    p.usuarioId === usuarioActual?.id ||
    p.id === usuarioActual?.id ||
    (usuarioActual?.correo && p.usuario?.correo?.toLowerCase() === usuarioActual.correo.toLowerCase())
  );

  if (miPerfil) {
    usuarioActual.id = miPerfil.usuarioId;
    localStorage.setItem('hospital_sesion', JSON.stringify(usuarioActual));

    document.getElementById('selectPaciente').innerHTML =
      `<option value="${miPerfil.usuarioId}">${miPerfil.usuario.nombre} ${miPerfil.usuario.apellidoPaterno} (NSS: ${miPerfil.numSeguridadSocial})</option>`;
  }

  const selectCon = document.getElementById('selectConsultorio');
  if (!selectCon) return;

  const consultoriosValidos = listaConsultoriosCache.filter((c) =>
    (c.doctoresAsignados || []).some(
      (d) => (d.especialidad || '').trim() === (c.especialidad || '').trim(),
    ),
  );
  const listaUsar = consultoriosValidos.length > 0 ? consultoriosValidos : listaConsultoriosCache;

  const grupos = {};
  for (const c of listaUsar) {
    const esp = c.especialidad || 'Medicina General';
    if (!grupos[esp]) grupos[esp] = [];
    grupos[esp].push(c);
  }

  const seleccionPrevia = selectCon.value;
  selectCon.innerHTML = Object.keys(grupos)
    .map(
      (esp) =>
        `<optgroup label="🩺 ${esp}">${grupos[esp]
          .map((c) => `<option value="${c.id}">${c.numero} (${c.ubicacionPiso})</option>`)
          .join('')}</optgroup>`,
    )
    .join('');

  if (seleccionPrevia && [...selectCon.options].some((o) => o.value === seleccionPrevia)) {
    selectCon.value = seleccionPrevia;
  }

  actualizarInfoConsultorioCita();
}

function actualizarInfoConsultorioCita() {
  const consultorioId = document.getElementById('selectConsultorio').value;
  const consultorio = listaConsultoriosCache.find((c) => c.id === consultorioId);
  if (!consultorio) return;

  const doctores = (consultorio.doctoresAsignados || []).filter(
    (d) => (d.especialidad || '').trim() === (consultorio.especialidad || '').trim()
  );

  document.getElementById('infoHorarioConsultorio').innerHTML = `
  <strong>📌 Especialidad:</strong> ${consultorio.especialidad}<br>
  <strong>🕒 Horario del consultorio:</strong> ${formatearHorarios(consultorio.horarios)}<br>
  <strong>🩺 Médicos asignados:</strong> ${doctores.map((d) => `${d.usuario.nombre} ${d.usuario.apellidoPaterno} (Turno: ${(d.horaInicioTurno || '08:00').slice(0, 5)}-${(d.horaFinTurno || '16:00').slice(0, 5)})`).join(', ') || 'Sin médicos asignados'}
  <div id="infoHorarioEfectivo" style="margin-top:0.35rem; padding-top:0.35rem; border-top:1px dashed rgba(35,113,186,0.25);"></div>
`;

  const selectDoc = document.getElementById('selectDoctor');
  selectDoc.innerHTML = doctores
    .map((d) => `<option value="${d.usuarioId}">${d.usuario.nombre} ${d.usuario.apellidoPaterno} - ${d.especialidad}</option>`)
    .join('');

  cargarSlotsDisponiblesUI();
}

async function cargarSlotsDisponiblesUI() {
  const consultorioId = document.getElementById('selectConsultorio').value;
  const doctorId = document.getElementById('selectDoctor').value;
  const fecha = document.getElementById('inputFechaCita').value;
  
  const boxEfectivo = document.getElementById('infoHorarioEfectivo');
  const consultorioActual = listaConsultoriosCache.find((c) => c.id === consultorioId);
  const doctorActual = (consultorioActual?.doctoresAsignados || []).find((d) => d.usuarioId === doctorId);
  if (boxEfectivo && consultorioActual && doctorActual && consultorioActual.horarios?.length > 0) {
    const iniCon = consultorioActual.horarios[0].horaInicio.slice(0, 5);
    const finCon = consultorioActual.horarios[0].horaFin.slice(0, 5);
    const iniDoc = (doctorActual.horaInicioTurno || '08:00').slice(0, 5);
    const finDoc = (doctorActual.horaFinTurno || '16:00').slice(0, 5);
    const iniReal = iniCon > iniDoc ? iniCon : iniDoc;
    const finReal = finCon < finDoc ? finCon : finDoc;
    boxEfectivo.innerHTML = iniReal < finReal
      ? `<strong>✅ Horario efectivo con ${doctorActual.usuario.nombre}:</strong> ${iniReal} a ${finReal} hrs <small>(bloques de 30 min)</small>`
      : `<strong style="color:var(--danger);">⚠️ Sin horario coincidente entre consultorio y médico.</strong>`;
  }

  const contenedor = document.getElementById('contenedorSlots');
  document.getElementById('inputSlotSeleccionado').value = '';

  if (!consultorioId || !doctorId || !fecha) return;
  const res = await fetch(`${API_URL}/citas/slots-disponibles?consultorioId=${consultorioId}&doctorId=${doctorId}&fecha=${fecha}`);
  const slots = await res.json();

  if (!Array.isArray(slots) || slots.length === 0) {
    const consultorio = listaConsultoriosCache.find((c) => c.id === consultorioId);
    const diasHabiles = formatearHorarios(consultorio?.horarios);
    contenedor.innerHTML = `<span style="grid-column: 1 / -1; color: var(--danger); font-weight: 600; font-size: 0.82rem;">⚠️ El consultorio no labora en este día de la semana (Horario: ${diasHabiles}).</span>`;
    return;
  }

  contenedor.innerHTML = slots.map((s) => {
    if (s.disponible) return `<button type="button" class="slot-btn" onclick="seleccionarSlot('${s.fechaHoraISO}', this)">${s.hora}</button>`;
    const clase = (s.estadoSlot === 'BLOQUEADO' || s.estadoSlot === 'INACTIVO') ? 'slot-bloqueado' : (s.estadoSlot === 'PASADO' ? 'slot-pasado' : 'slot-ocupado');
    return `<button type="button" class="slot-btn ${clase}" disabled>${s.hora}<br><small style="font-size:0.65rem">${s.estadoSlot}</small></button>`;
  }).join('');
}

function seleccionarSlot(fechaHoraISO, btn) {
  document.getElementById('inputSlotSeleccionado').value = fechaHoraISO;
  document.querySelectorAll('#contenedorSlots .slot-btn').forEach((b) => b.classList.remove('selected'));
  btn.classList.add('selected');
}

/* ================= MODAL DEDICADO DE REAGENDADO ================= */

function abrirModalReagendar(notifId = null, citaId = null) {
  let cita = citaId ? listaCitasCache.find((c) => c.id === citaId) : null;
  if (!cita) {
    cita = listaCitasCache.find((c) => c.estado === 'cancelada_medico');
  }
  if (!cita) {
    return mostrarAlerta('No se encontró la cita seleccionada para reagendar.', 'error');
  }

  const ahora = new Date();
  const fechaCitaObj = new Date(cita.fechaHora);
  const horasRestantes = (fechaCitaObj.getTime() - ahora.getTime()) / (1000 * 60 * 60);

  if (cita.estado === 'programada' && horasRestantes <= 24) {
    const hrsTexto = Math.max(0, horasRestantes).toFixed(1);
    return mostrarAlerta(
      `No puedes reagendar esta cita porque faltan ${hrsTexto} hrs. El reagendado de citas activas solo está permitido con más de 24 horas de anticipación.`,
      'error',
    );
  }

  const esAusenciaMedica = cita.estado === 'cancelada_medico';
  const consultorioOrigen =
    cita.consultorio || listaConsultoriosCache.find((c) => c.id === cita.consultorioId);
  const especialidadOrigen = consultorioOrigen?.especialidad || 'Medicina General';
  const docOrigenNombre = cita.doctor
    ? `${cita.doctor.usuario.nombre} ${cita.doctor.usuario.apellidoPaterno}`
    : 'Médico asignado';

  document.getElementById('reagCitaId').value = cita.id;
  document.getElementById('reagNotifId').value = notifId || '';
  document.getElementById('reagEspecialidadFija').value = `🩺 ${especialidadOrigen}`;

  // Diferenciación visual clara del modal
  const header = document.getElementById('modalReagendarHeader');
  const badge = document.getElementById('modalReagendarBadge');
  const titulo = document.getElementById('tituloModalReagendar');

  if (esAusenciaMedica) {
    header.className = 'modal-reagendar-header modo-ausencia';
    badge.className = 'badge badge-cancelada_medico';
    badge.textContent = '⚠️ AUSENCIA MÉDICA';
    titulo.textContent = 'Reagendar Cita Cancelada por Médico';
  } else {
    header.className = 'modal-reagendar-header modo-paciente';
    badge.className = 'badge badge-doctor';
    badge.textContent = '📅 CITA ACTIVA (>24H)';
    titulo.textContent = 'Reagendar Cita Programada';
  }

  document.getElementById('resumenCitaOriginal').innerHTML = `
    <strong>Cita original:</strong> ${formatearFechaLocal(cita.fechaHora)} hrs<br>
    <strong>Médico / Consultorio:</strong> ${docOrigenNombre} — ${consultorioOrigen?.numero || ''}<br>
    <small style="color:var(--muted);">Puedes elegir otra fecha, horario, consultorio o médico únicamente dentro de <strong>${especialidadOrigen}</strong>.</small>
  `;

  // Filtrar consultorios estrictamente a la misma especialidad
  const espNorm = especialidadOrigen.trim().toLowerCase();
  const consultoriosMismaEsp = listaConsultoriosCache.filter(
    (c) =>
      (c.especialidad || '').trim().toLowerCase() === espNorm &&
      (c.doctoresAsignados || []).some((d) => (d.especialidad || '').trim().toLowerCase() === espNorm),
  );

  const selectCon = document.getElementById('reagSelectConsultorio');
  selectCon.innerHTML = consultoriosMismaEsp
    .map((c) => `<option value="${c.id}">${c.numero} (${c.ubicacionPiso}) — ${c.especialidad}</option>`)
    .join('');

  if (cita.consultorioId && [...selectCon.options].some((o) => o.value === cita.consultorioId)) {
    selectCon.value = cita.consultorioId;
  }

  const hoyLocal = obtenerFechaLocalHoy();
  const fechaCitaStr = formatearFechaLocal(cita.fechaHora).slice(0, 10);
  const inputFechaModal = document.getElementById('reagInputFecha');
  inputFechaModal.min = hoyLocal;
  inputFechaModal.value = fechaCitaStr >= hoyLocal ? fechaCitaStr : hoyLocal;

  actualizarDoctoresModalReagendar(cita.doctorId);
  document.getElementById('modalReagendarCita').showModal();
}

function cerrarModalReagendar() {
  const modal = document.getElementById('modalReagendarCita');
  if (modal && modal.open) modal.close();
}

function actualizarDoctoresModalReagendar(doctorIdPreseleccionar = null) {
  const consultorioId = document.getElementById('reagSelectConsultorio').value;
  const consultorio = listaConsultoriosCache.find((c) => c.id === consultorioId);
  if (!consultorio) return;

  const doctores = (consultorio.doctoresAsignados || []).filter(
    (d) => (d.especialidad || '').trim() === (consultorio.especialidad || '').trim(),
  );

  document.getElementById('reagInfoConsultorio').innerHTML = `
    <strong>🕒 Horario:</strong> ${formatearHorarios(consultorio.horarios)}<br>
    <strong>🩺 Médicos en ${consultorio.numero}:</strong> ${doctores.map((d) => `${d.usuario.nombre} ${d.usuario.apellidoPaterno} (${(d.horaInicioTurno || '08:00').slice(0, 5)}-${(d.horaFinTurno || '16:00').slice(0, 5)})`).join(', ') || 'Sin médicos'}
  `;

  const selectDoc = document.getElementById('reagSelectDoctor');
  selectDoc.innerHTML = doctores
    .map((d) => `<option value="${d.usuarioId}">${d.usuario.nombre} ${d.usuario.apellidoPaterno} - ${d.especialidad}</option>`)
    .join('');

  if (doctorIdPreseleccionar && [...selectDoc.options].some((o) => o.value === doctorIdPreseleccionar)) {
    selectDoc.value = doctorIdPreseleccionar;
  }

  cargarSlotsModalReagendar();
}

async function cargarSlotsModalReagendar() {
  const consultorioId = document.getElementById('reagSelectConsultorio').value;
  const doctorId = document.getElementById('reagSelectDoctor').value;
  const fecha = document.getElementById('reagInputFecha').value;
  const contenedor = document.getElementById('reagContenedorSlots');
  document.getElementById('reagSlotSeleccionado').value = '';

  if (!consultorioId || !doctorId || !fecha) return;
  const res = await fetch(`${API_URL}/citas/slots-disponibles?consultorioId=${consultorioId}&doctorId=${doctorId}&fecha=${fecha}`);
  const slots = await res.json();

  if (!Array.isArray(slots) || slots.length === 0) {
    const consultorio = listaConsultoriosCache.find((c) => c.id === consultorioId);
    contenedor.innerHTML = `<span style="grid-column: 1 / -1; color: var(--danger); font-weight: 600; font-size: 0.82rem;">⚠️ Sin servicio en este día (Horario: ${formatearHorarios(consultorio?.horarios)}).</span>`;
    return;
  }

  contenedor.innerHTML = slots.map((s) => {
    if (s.disponible) return `<button type="button" class="slot-btn" onclick="seleccionarSlotModalReagendar('${s.fechaHoraISO}', this)">${s.hora}</button>`;
    const clase = (s.estadoSlot === 'BLOQUEADO' || s.estadoSlot === 'INACTIVO') ? 'slot-bloqueado' : (s.estadoSlot === 'PASADO' ? 'slot-pasado' : 'slot-ocupado');
    return `<button type="button" class="slot-btn ${clase}" disabled>${s.hora}<br><small style="font-size:0.65rem">${s.estadoSlot}</small></button>`;
  }).join('');
}

function seleccionarSlotModalReagendar(fechaHoraISO, btn) {
  document.getElementById('reagSlotSeleccionado').value = fechaHoraISO;
  document.querySelectorAll('#reagContenedorSlots .slot-btn').forEach((b) => b.classList.remove('selected'));
  btn.classList.add('selected');
}

const formReagendarCita = document.getElementById('formReagendarCita');
if (formReagendarCita) {
  formReagendarCita.addEventListener('submit', async (e) => {
    e.preventDefault();
    const citaId = document.getElementById('reagCitaId').value;
    const notifId = document.getElementById('reagNotifId').value;
    const nuevaFechaHora = document.getElementById('reagSlotSeleccionado').value;

    if (!nuevaFechaHora) {
      return mostrarAlerta('Selecciona un bloque de horario disponible (verde) para confirmar el reagendado.', 'error');
    }

    const res = await fetch(`${API_URL}/citas/${citaId}/reagendar-paciente`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nuevaFechaHora,
        consultorioId: document.getElementById('reagSelectConsultorio').value,
        doctorId: document.getElementById('reagSelectDoctor').value,
        notificacionId: notifId || undefined,
      }),
    });

    const data = await res.json();
    if (!res.ok) return mostrarAlerta(data.message, 'error');

    cerrarModalReagendar();
    mostrarAlerta(data.mensaje || '¡Cita reagendada exitosamente!', 'exito');
    await cargarCatalogos();
    await Promise.all([cargarCitas(), cargarSlotsDisponiblesUI(), cargarNotificacionesUI()]);
  });
}

/* ================= LISTADO, AGENDADO Y CANCELACIÓN ================= */

async function cargarCitas() {
  const res = await fetch(`${API_URL}/citas`);
  const todas = await res.json();
  const ahora = new Date();
  const misCitas = usuarioActual ? todas.filter((c) => c.pacienteId === usuarioActual.id) : todas;
  listaCitasCache = misCitas;

  const citasActivasVigentes = misCitas.filter(
    (c) => c.estado === 'programada' && new Date(c.fechaHora) > ahora
  );
  const citasFinalizadas = misCitas.filter((c) => c.estado === 'finalizada');
  const citasPorReagendar = misCitas.filter((c) => c.estado === 'cancelada_medico');
  const citasCanceladasOFaltas = misCitas.filter(
    (c) =>
      c.estado === 'cancelada' ||
      c.estado === 'inasistencia' ||
      (c.estado === 'programada' && ahora > new Date(new Date(c.fechaHora).getTime() + 30 * 60 * 1000))
  );

  const kpiCitasActivas = document.getElementById('kpiCitasActivas');
  if (kpiCitasActivas) kpiCitasActivas.textContent = `${citasActivasVigentes.length} / 2`;

  const kpiFinalizadas = document.getElementById('kpiCitasFinalizadas');
  if (kpiFinalizadas) kpiFinalizadas.textContent = citasFinalizadas.length;

  const kpiPorReagendar = document.getElementById('kpiPorReagendar');
  if (kpiPorReagendar) kpiPorReagendar.textContent = citasPorReagendar.length;

  const kpiCanceladas = document.getElementById('kpiCitasCanceladas');
  if (kpiCanceladas) kpiCanceladas.textContent = citasCanceladasOFaltas.length;

  const tbody = document.getElementById('tablaCitas');
  if (!tbody) return;

  tbody.innerHTML = misCitas.length === 0
    ? '<tr><td colspan="6" style="text-align:center;">No tienes citas registradas.</td></tr>'
    : misCitas.map((c) => {
        const fechaCitaObj = new Date(c.fechaHora);
        const limiteTolerancia = new Date(fechaCitaObj.getTime() + 30 * 60 * 1000);
        const yaPaso = ahora > limiteTolerancia;
        const horasRestantes = (fechaCitaObj.getTime() - ahora.getTime()) / (1000 * 60 * 60);
        const fecha = formatearFechaLocal(c.fechaHora);
        const pac = c.paciente ? `${c.paciente.usuario.nombre} ${c.paciente.usuario.apellidoPaterno}` : '';
        const doc = c.doctor ? `${c.doctor.usuario.nombre} ${c.doctor.usuario.apellidoPaterno}` : '';
        const con = c.consultorio ? `${c.consultorio.numero} (${c.consultorio.especialidad})` : '';
        const diag = c.diagnostico ? `<strong>${c.diagnostico}</strong><br><small>${c.observaciones || ''}</small>` : '<span style="color:#94a3b8">Sin registrar</span>';
        const detalle = c.motivoCancelacion ? `<br><small style="color:var(--muted)">${c.motivoCancelacion}</small>` : '';

        let acciones = '<span style="color:#94a3b8; font-size:0.8rem;">Cerrada</span>';
        if (c.estado === 'programada' && !yaPaso) {
          const btnReagendarPac = horasRestantes > 24
            ? `<button class="btn btn-sm btn-warning" onclick="abrirModalReagendar(null, '${c.id}')">📅 Reagendar</button>`
            : `<button class="btn btn-sm btn-locked" onclick="abrirModalReagendar(null, '${c.id}')" title="Solo permitido con más de 24h de anticipación">🔒 Reagendar (&gt;24h)</button>`;
          acciones = `${btnReagendarPac}<button class="btn btn-sm btn-danger" onclick="cancelarCita('${c.id}')">Cancelar Cita</button>`;
        } else if (c.estado === 'cancelada_medico') {
          acciones = `<button class="btn btn-sm btn-warning" onclick="abrirModalReagendar(null, '${c.id}')">🔄 Reagendar (Ausencia)</button>`;
        } else if (yaPaso && c.estado === 'programada') {
          acciones = `<span style="color:#94a3b8; font-size:0.8rem;">🔒 Fecha vencida</span>`;
        }

        const estadoMostrar = (c.estado === 'programada' && yaPaso) ? 'inasistencia' : c.estado;

        return `<tr><td><strong>${fecha}</strong></td><td>${pac}</td><td>${doc}<br><small>${con}</small></td><td><span class="badge badge-${estadoMostrar}">${estadoMostrar.replace('_', ' ')}</span>${detalle}</td><td>${diag}</td><td>${acciones}</td></tr>`;
      }).join('');
}

const formCita = document.getElementById('formCita');
if (formCita) {
  formCita.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fechaHora = document.getElementById('inputSlotSeleccionado').value;
    if (!fechaHora) return mostrarAlerta('Selecciona un bloque de horario disponible.', 'error');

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
    await cargarCatalogos();
    await Promise.all([cargarCitas(), cargarSlotsDisponiblesUI(), cargarNotificacionesUI()]);
  });
}

async function cancelarCita(id) {
  if (!confirm('¿Deseas cancelar tu cita? El horario quedará liberado.')) return;
  const res = await fetch(`${API_URL}/citas/${id}/cancelar`, { method: 'PATCH' });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  await cargarCatalogos();
  await Promise.all([cargarCitas(), cargarSlotsDisponiblesUI()]);
  mostrarAlerta(data.avisoRegla || 'Cita cancelada.', 'exito');
}

async function cargarNotificacionesUI() {
  if (!usuarioActual) return;
  const res = await fetch(`${API_URL}/citas/notificaciones?pacienteId=${usuarioActual.id}`);
  const notifs = await res.json();
  const panel = document.getElementById('panelNotificacionesPaciente');
  if (!panel) return;

  if (!Array.isArray(notifs) || notifs.length === 0) {
    panel.classList.add('hidden');
    return;
  }

  panel.classList.remove('hidden');
  document.getElementById('listaNotificacionesPaciente').innerHTML = notifs.map((n) => {
    const esCancelacionMedica = /ausencia|cancelada|reagendar/i.test(n.mensaje || '');
    const citaRefId = n.citaId || '';
    let botonesHtml = '';

    if (n.requiereConfirmacion && !n.doctorSustitutoId) {
      botonesHtml = `
        <button class="btn btn-sm btn-success" onclick="responderNotificacion('${n.id}', 'aceptar_nuevo_horario')">✅ Aceptar Horario</button>
        <button class="btn btn-sm btn-warning" onclick="responderNotificacion('${n.id}', 'rechazar_nuevo_horario', '${citaRefId}')">📅 Elegir otro</button>
      `;
    } else if (esCancelacionMedica) {
      botonesHtml = `
        <button class="btn btn-sm btn-warning" onclick="abrirModalReagendar('${n.id}', '${citaRefId}')">🔄 Reagendar ahora</button>
        <button class="btn btn-sm btn-secondary" onclick="marcarNotificacionLeidaUI('${n.id}')">✓ Entendido</button>
      `;
    } else {
      botonesHtml = `<button class="btn btn-sm btn-secondary" onclick="marcarNotificacionLeidaUI('${n.id}')">✓ Entendido</button>`;
    }

    return `
      <div class="notif-item">
        <div>${n.mensaje}</div>
        <div style="margin-top:0.45rem;">${botonesHtml}</div>
      </div>`;
  }).join('');
}

async function marcarNotificacionLeidaUI(id) {
  await fetch(`${API_URL}/citas/notificaciones/${id}/leer`, { method: 'PATCH' });
  await cargarNotificacionesUI();
}

async function responderNotificacion(id, accion, citaId = '') {
  const res = await fetch(`${API_URL}/citas/notificaciones/${id}/responder`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accion }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    return mostrarAlerta(data.message || 'No se pudo procesar tu respuesta.', 'error');
  }

  await cargarCatalogos();
  await Promise.all([cargarCitas(), cargarNotificacionesUI(), cargarSlotsDisponiblesUI()]);

  if (accion === 'rechazar_nuevo_horario') {
    abrirModalReagendar(null, citaId);
  } else {
    mostrarAlerta('Horario confirmado correctamente.', 'exito');
  }
}

window.addEventListener('DOMContentLoaded', inicializarPaciente);