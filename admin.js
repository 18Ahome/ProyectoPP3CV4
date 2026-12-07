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

let listaEspecialidadesCache = [];
let listaDoctoresCache = [];
let listaConsultoriosCache = [];

function soloLetras(input) { input.value = input.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, ''); }
function soloNumeros(input, max) { input.value = input.value.replace(/\D/g, '').slice(0, max); }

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
  if (!horarios || horarios.length === 0) return 'Sin horario';
  const ord = [...horarios].sort((a, b) => a.diaSemana - b.diaSemana);
  return `${ord.map((h) => NOMBRES_DIAS[h.diaSemana]).join(', ')} de ${ord[0].horaInicio.slice(0, 5)} a ${ord[0].horaFin.slice(0, 5)} hrs`;
}

function validarMinimo4Horas(horaInicio, horaFin) {
  const [h1, m1] = horaInicio.split(':').map(Number);
  const [h2, m2] = horaFin.split(':').map(Number);
  return (h2 * 60 + m2) - (h1 * 60 + m1) >= 240;
}

function renderizarDoctoresDeEspecialidad(especialidadSeleccionada, claseCheckbox, idsSeleccionados = []) {
  if (!especialidadSeleccionada) {
    return '<small style="color:var(--muted)">Selecciona primero una especialidad.</small>';
  }

  const doctoresDeLaEspecialidad = (listaDoctoresCache || []).filter(
    (d) => (d.especialidad || '').trim() === especialidadSeleccionada.trim()
  );

  if (doctoresDeLaEspecialidad.length === 0) {
    return `
      <div style="padding: 0.55rem; border-radius: 8px; background: rgba(144, 12, 63, 0.08); border: 1px dashed #900C3F; color: #900C3F; font-size: 0.8rem; line-height: 1.4;">
        🚫 <strong>Sin médicos de ${especialidadSeleccionada}:</strong> No hay ningún médico registrado en esta especialidad. No es posible asignar doctores hasta dar de alta un especialista en esta área.
      </div>
    `;
  }

  return `
    <div>
      <div style="font-size: 0.75rem; font-weight: 700; color: #7400B8; background: rgba(116, 0, 184, 0.1); padding: 0.25rem 0.55rem; border-radius: 6px; margin-bottom: 0.4rem;">
        🩺 Especialistas en ${especialidadSeleccionada} (${doctoresDeLaEspecialidad.length})
      </div>
      ${doctoresDeLaEspecialidad
        .map((d) => {
          const checked = idsSeleccionados.includes(d.usuarioId) ? 'checked' : '';
          const turnoDoc = `${(d.horaInicioTurno || '08:00').slice(0, 5)}–${(d.horaFinTurno || '16:00').slice(0, 5)}`;
          return `
            <label class="checkbox-item" style="padding-left: 0.35rem;">
              <input type="checkbox" class="${claseCheckbox}" value="${d.usuarioId}" ${checked} />
              <span>${d.usuario.nombre} ${d.usuario.apellidoPaterno} <small style="color:var(--primary); font-weight:700;">(🕒 ${turnoDoc})</small></span>
            </label>`;
        })
        .join('')}
    </div>
  `;
}

function actualizarCheckboxesDoctoresAlta() {
  const esp = document.getElementById('conEspecialidad').value;
  document.getElementById('listaCheckDoctores').innerHTML =
    renderizarDoctoresDeEspecialidad(esp, 'chk-doctor-con');

  const hayMedicos = (listaDoctoresCache || []).some(
    (d) => (d.especialidad || '').trim() === esp.trim()
  );
  const btnSubmit = document.querySelector('#formConsultorio button[type="submit"]');
  if (btnSubmit) {
    btnSubmit.disabled = !hayMedicos;
    btnSubmit.style.opacity = hayMedicos ? '1' : '0.5';
    btnSubmit.style.cursor = hayMedicos ? 'pointer' : 'not-allowed';
  }
}

function actualizarCheckboxesDoctoresEdicion(idsPreseleccionados = []) {
  const esp = document.getElementById('editConEspecialidad').value;
  document.getElementById('editListaCheckDoctores').innerHTML =
    renderizarDoctoresDeEspecialidad(esp, 'edit-chk-doctor-con', idsPreseleccionados);

  const hayMedicos = (listaDoctoresCache || []).some(
    (d) => (d.especialidad || '').trim() === esp.trim()
  );
  const btnSubmit = document.querySelector('#formEditarConsultorio button[type="submit"]');
  if (btnSubmit) {
    btnSubmit.disabled = !hayMedicos;
    btnSubmit.style.opacity = hayMedicos ? '1' : '0.5';
    btnSubmit.style.cursor = hayMedicos ? 'pointer' : 'not-allowed';
  }
}

function actualizarPreviewConsultorio() {
  const piso = Math.min(Math.max(parseInt(document.getElementById('conPisoNum').value, 10) || 1, 1), 9);
  const num = String(Math.min(Math.max(parseInt(document.getElementById('conNumInterno').value, 10) || 1, 1), 99)).padStart(2, '0');
  document.getElementById('conCodigoPreview').value = `CONS-${piso}${num} (Piso ${piso})`;
}

function actualizarPreviewEditarConsultorio() {
  const piso = Math.min(Math.max(parseInt(document.getElementById('editConPisoNum').value, 10) || 1, 1), 9);
  const num = String(Math.min(Math.max(parseInt(document.getElementById('editConNumInterno').value, 10) || 1, 1), 99)).padStart(2, '0');
  document.getElementById('editConCodigoPreview').value = `CONS-${piso}${num} (Piso ${piso})`;
}

function cerrarSesion() {
  localStorage.removeItem('hospital_sesion');
  window.location.href = 'login.html';
}

async function inicializarAdmin() {
  const hoy = new Date();
  const fechaLocalHoy = new Date(hoy.getTime() - hoy.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  const inputNac = document.getElementById('pacNacimiento');
  if (inputNac) inputNac.max = fechaLocalHoy;

  const lbl = document.getElementById('lblNombreUsuario');
  if (lbl) lbl.textContent = 'Administración Ebersys';

  await cargarTodoAdmin();
}

async function cargarTodoAdmin() {
  const [resEsp, resOficial, resPac, resDoc, resCon, resCit] = await Promise.all([
    fetch(`${API_URL}/catalogos/especialidades`),
    fetch(`${API_URL}/catalogos/especialidades/catalogo-oficial`),
    fetch(`${API_URL}/catalogos/pacientes`),
    fetch(`${API_URL}/catalogos/doctores`),
    fetch(`${API_URL}/catalogos/consultorios`),
  ]);

  const especialidades = await resEsp.json();
  const catalogoOficial = resOficial.ok ? await resOficial.json() : { todas: [], disponiblesParaAgregar: [] };
  const pacientes = await resPac.json();
  const doctores = await resDoc.json();
  const consultorios = await resCon.json();

  listaEspecialidadesCache = especialidades;
  listaDoctoresCache = doctores;
  listaConsultoriosCache = consultorios;

  document.getElementById('kpiTotalPacientes').textContent = pacientes.length;
  document.getElementById('kpiTotalDoctores').textContent = doctores.length;
  document.getElementById('kpiTotalConsultorios').textContent = consultorios.length;
  document.getElementById('kpiTotalEspecialidades').textContent = especialidades.length;

  const opEsp = especialidades.map((e) => `<option value="${e.nombre}">${e.nombre}</option>`).join('');
  document.getElementById('docEspecialidad').innerHTML = opEsp;
  document.getElementById('editDocEspecialidad').innerHTML = opEsp;
  document.getElementById('conEspecialidad').innerHTML = opEsp;
  document.getElementById('editConEspecialidad').innerHTML = opEsp;

  const disponibles = catalogoOficial.disponiblesParaAgregar || [];
  document.getElementById('espNombreInput').innerHTML = disponibles.length === 0
    ? '<option value="">-- Todas las especialidades oficiales ya están activas --</option>'
    : disponibles.map((nombre) => `<option value="${nombre}">${nombre}</option>`).join('');

  document.getElementById('editEspNombre').innerHTML = (catalogoOficial.todas || [])
    .map((nombre) => `<option value="${nombre}">${nombre}</option>`)
    .join('');

  document.getElementById('tablaEspecialidades').innerHTML = especialidades.length === 0
    ? '<tr><td colspan="2" style="text-align:center;">Sin especialidades activas.</td></tr>'
    : especialidades.map((e) => `
        <tr>
          <td><strong>${e.nombre}</strong></td>
          <td><button class="btn btn-sm" onclick="abrirModalEditarEspecialidad('${e.id}')">✏️ Editar</button></td>
        </tr>`).join('');

  actualizarCheckboxesDoctoresAlta();

  document.getElementById('tablaDirectorioPacientes').innerHTML = pacientes.length === 0
    ? '<tr><td colspan="4" style="text-align:center;">No hay pacientes registrados.</td></tr>'
    : pacientes.map((p) => `
        <tr>
          <td><strong>${p.usuario.nombre} ${p.usuario.apellidoPaterno}</strong><br><small>${p.usuario.correo}</small></td>
          <td><code>${p.numSeguridadSocial}</code><br><span class="badge badge-finalizada">✅ Registrado</span></td>
          <td>${p.telefono || ''}<br><small>Nac: ${p.fechaNacimiento}</small></td>
          <td><span class="badge badge-paciente">🔒 Solo lectura (Protegido)</span></td>
        </tr>`).join('');

  document.getElementById('tablaDirectorioDoctores').innerHTML = doctores.length === 0
    ? '<tr><td colspan="4" style="text-align:center;">No hay médicos registrados.</td></tr>'
    : doctores.map((d) => {
        const cedEsp = d.cedulaEspecialidad ? `<br><small style="color:var(--primary)">Céd. Esp: ${d.cedulaEspecialidad}</small>` : '';
        const turno = d.horaInicioTurno && d.horaFinTurno ? `<br><small>🕒 Turno: ${d.horaInicioTurno.slice(0, 5)} - ${d.horaFinTurno.slice(0, 5)}</small>` : '';
        return `
          <tr>
            <td><strong>${d.usuario.nombre} ${d.usuario.apellidoPaterno}</strong><br><small>${d.usuario.correo}</small></td>
            <td>Emp: <code>${d.numEmpleado}</code><br><small>Céd. Prof: ${d.cedulaProfesional}</small>${cedEsp}${turno}</td>
            <td><span class="badge badge-admin">${d.especialidad}</span></td>
            <td><button class="btn btn-sm" onclick="abrirModalEditarDoctor('${d.usuarioId}')">✏️ Editar</button></td>
          </tr>`;
      }).join('');

  document.getElementById('tablaDirectorioConsultorios').innerHTML = consultorios.length === 0
    ? '<tr><td colspan="5" style="text-align:center;">No hay consultorios registrados.</td></tr>'
    : consultorios.map((c) => `
        <tr>
          <td><span class="badge badge-admin">${c.especialidad}</span></td>
          <td><strong>${c.numero}</strong><br><small>${c.ubicacionPiso}</small></td>
          <td>${(c.doctoresAsignados || []).map((d) => `• ${d.usuario.nombre} ${d.usuario.apellidoPaterno} <small style="color:var(--primary); font-weight:600;">(${(d.horaInicioTurno || '08:00').slice(0, 5)}–${(d.horaFinTurno || '16:00').slice(0, 5)})</small>`).join('<br>') || 'Sin asignar'}</td>
          <td><strong>${formatearHorarios(c.horarios)}</strong></td>
          <td><button class="btn btn-sm" onclick="abrirModalEditarConsultorio('${c.id}')">✏️ Editar</button></td>
        </tr>`).join('');
}

function abrirModalEditarDoctor(usuarioId) {
  const d = listaDoctoresCache.find((item) => item.usuarioId === usuarioId);
  if (!d) return;

  document.getElementById('editDocId').value = d.usuarioId;
  const esDra = d.usuario.nombre.startsWith('Dra.');
  const nombreSinPrefijo = d.usuario.nombre.replace(/^(Dr\.|Dra\.)\s*/i, '').trim();

  document.getElementById('editDocPrefijo').value = esDra ? 'Dra.' : 'Dr.';
  document.getElementById('editDocNombre').value = nombreSinPrefijo;
  document.getElementById('editDocPaterno').value = d.usuario.apellidoPaterno;
  document.getElementById('editDocMaterno').value = d.usuario.apellidoMaterno || '';
  document.getElementById('editDocCorreo').value = d.usuario.correo;
  document.getElementById('editDocEmpleado').value = d.numEmpleado || '';
  document.getElementById('editDocCedula').value = d.cedulaProfesional || '';
  document.getElementById('editDocCedulaEsp').value = d.cedulaEspecialidad || 'Sin registrar';
  document.getElementById('editDocEspecialidad').value = d.especialidad || 'Medicina General';

  const inputIni = document.getElementById('editDocHoraInicio');
  const inputFin = document.getElementById('editDocHoraFin');
  if (inputIni) inputIni.value = d.horaInicioTurno ? d.horaInicioTurno.slice(0, 5) : '08:00';
  if (inputFin) inputFin.value = d.horaFinTurno && d.horaFinTurno.slice(0, 5) !== (d.horaInicioTurno || '').slice(0, 5) ? d.horaFinTurno.slice(0, 5) : '16:00';

  document.getElementById('modalEditarDoctor').showModal();
}

document.getElementById('formEditarDoctor').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editDocId').value;
  const hIni = (document.getElementById('editDocHoraInicio')?.value || '08:00').slice(0, 5);
  const hFin = (document.getElementById('editDocHoraFin')?.value || '16:00').slice(0, 5);

  if (!validarMinimo4Horas(hIni, hFin)) {
    return mostrarAlerta('El turno de atención del médico debe cubrir un mínimo de 4 horas continuas y la hora fin debe ser mayor a la hora inicio.', 'error');
  }

  const body = {
    prefijo: document.getElementById('editDocPrefijo').value,
    correo: document.getElementById('editDocCorreo').value.trim(),
    especialidad: document.getElementById('editDocEspecialidad').value,
    horaInicioTurno: hIni,
    horaFinTurno: hFin,
  };

  const res = await fetch(`${API_URL}/catalogos/doctores/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');

  document.getElementById('modalEditarDoctor').close();
  await cargarTodoAdmin();
  mostrarAlerta('¡Datos y horario de turno del médico actualizados!', 'exito');
});

function abrirModalEditarConsultorio(id) {
  const c = listaConsultoriosCache.find((item) => item.id === id);
  if (!c) return;

  document.getElementById('editConId').value = c.id;
  const match = /^CONS-(\d)(\d{2})$/.exec(c.numero);
  document.getElementById('editConPisoNum').value = match ? parseInt(match[1], 10) : 1;
  document.getElementById('editConNumInterno').value = match ? parseInt(match[2], 10) : 1;
  actualizarPreviewEditarConsultorio();
  document.getElementById('editConEspecialidad').value = c.especialidad || 'Medicina General';

  const idsAsignados = (c.doctoresAsignados || []).map((d) => d.usuarioId);
  actualizarCheckboxesDoctoresEdicion(idsAsignados);

  const diasActivos = (c.horarios || []).map((h) => h.diaSemana);
  document.querySelectorAll('.edit-chk-dia').forEach((chk) => {
    chk.checked = diasActivos.includes(parseInt(chk.value, 10));
  });

  if (c.horarios && c.horarios.length > 0) {
    document.getElementById('editConHoraInicio').value = c.horarios[0].horaInicio.slice(0, 5);
    document.getElementById('editConHoraFin').value = c.horarios[0].horaFin.slice(0, 5);
  }
  document.getElementById('modalEditarConsultorio').showModal();
}

document.getElementById('formPaciente').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch(`${API_URL}/catalogos/pacientes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: document.getElementById('pacNombre').value,
      apellidoPaterno: document.getElementById('pacPaterno').value,
      apellidoMaterno: document.getElementById('pacMaterno').value || undefined,
      correo: document.getElementById('pacCorreo').value,
      password: document.getElementById('pacPassword').value,
      numSeguridadSocial: document.getElementById('pacNss').value,
      fechaNacimiento: document.getElementById('pacNacimiento').value,
      lada: document.getElementById('pacLada').value,
      telefono: document.getElementById('pacTelefono').value,
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  e.target.reset();
  await cargarTodoAdmin();
  mostrarAlerta('¡Paciente registrado exitosamente!', 'exito');
});

document.getElementById('formDoctor').addEventListener('submit', async (e) => {
  e.preventDefault();
  const hIni = (document.getElementById('docHoraInicio')?.value || '08:00').slice(0, 5);
  const hFin = (document.getElementById('docHoraFin')?.value || '16:00').slice(0, 5);

  if (!validarMinimo4Horas(hIni, hFin)) {
    return mostrarAlerta('El turno del médico debe cubrir un mínimo de 4 horas continuas (no puede ser de 08:00 a 08:00).', 'error');
  }

  const res = await fetch(`${API_URL}/catalogos/doctores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prefijo: document.getElementById('docPrefijo').value,
      nombre: document.getElementById('docNombre').value,
      apellidoPaterno: document.getElementById('docPaterno').value,
      apellidoMaterno: document.getElementById('docMaterno').value || undefined,
      correo: document.getElementById('docCorreo').value,
      password: document.getElementById('docPassword').value,
      numEmpleado: document.getElementById('docEmpleado').value,
      cedulaProfesional: document.getElementById('docCedula').value,
      cedulaEspecialidad: document.getElementById('docCedulaEsp').value || undefined,
      especialidad: document.getElementById('docEspecialidad').value,
      horaInicioTurno: hIni,
      horaFinTurno: hFin,
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  e.target.reset();
  await cargarTodoAdmin();
  mostrarAlerta('¡Médico registrado exitosamente con su horario de turno!', 'exito');
});

document.getElementById('formConsultorio').addEventListener('submit', async (e) => {
  e.preventDefault();
  const hIni = document.getElementById('conHoraInicio').value;
  const hFin = document.getElementById('conHoraFin').value;
  if (!validarMinimo4Horas(hIni, hFin)) {
    return mostrarAlerta('El horario del consultorio debe cubrir un mínimo de 4 horas continuas (ej. 08:00 a 12:00).', 'error');
  }

  const doctoresAsignadosIds = Array.from(document.querySelectorAll('.chk-doctor-con:checked')).map((el) => el.value);
  if (doctoresAsignadosIds.length === 0) {
    return mostrarAlerta('No puede existir un consultorio sin médico. Debes marcar al menos un médico de la especialidad seleccionada.', 'error');
  }

  const diasSemana = Array.from(document.querySelectorAll('.chk-dia:checked')).map((el) => parseInt(el.value, 10));
  if (diasSemana.length === 0) {
    return mostrarAlerta('Selecciona al menos un día laboral para el consultorio.', 'error');
  }

  const res = await fetch(`${API_URL}/catalogos/consultorios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      piso: parseInt(document.getElementById('conPisoNum').value, 10),
      numeroConsultorio: parseInt(document.getElementById('conNumInterno').value, 10),
      especialidad: document.getElementById('conEspecialidad').value,
      doctoresAsignadosIds,
      diasSemana,
      horaInicio: `${hIni}:00`,
      horaFin: `${hFin}:00`,
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  await cargarTodoAdmin();
  mostrarAlerta(`¡Consultorio ${data.numero} registrado con su médico asignado!`, 'exito');
});

document.getElementById('formEditarConsultorio').addEventListener('submit', async (e) => {
  e.preventDefault();
  const hIni = document.getElementById('editConHoraInicio').value;
  const hFin = document.getElementById('editConHoraFin').value;
  if (!validarMinimo4Horas(hIni, hFin)) {
    return mostrarAlerta('El horario del consultorio debe cubrir un mínimo de 4 horas continuas.', 'error');
  }

  const doctoresAsignadosIds = Array.from(document.querySelectorAll('.edit-chk-doctor-con:checked')).map((el) => el.value);
  if (doctoresAsignadosIds.length === 0) {
    return mostrarAlerta('No puede existir un consultorio sin médico. Selecciona al menos un médico de esta especialidad.', 'error');
  }

  const diasSemana = Array.from(document.querySelectorAll('.edit-chk-dia:checked')).map((el) => parseInt(el.value, 10));
  if (diasSemana.length === 0) {
    return mostrarAlerta('Selecciona al menos un día laboral para el consultorio.', 'error');
  }

  const id = document.getElementById('editConId').value;
  const res = await fetch(`${API_URL}/catalogos/consultorios/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      piso: parseInt(document.getElementById('editConPisoNum').value, 10),
      numeroConsultorio: parseInt(document.getElementById('editConNumInterno').value, 10),
      especialidad: document.getElementById('editConEspecialidad').value,
      doctoresAsignadosIds,
      diasSemana,
      horaInicio: `${hIni}:00`,
      horaFin: `${hFin}:00`,
    }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');

  document.getElementById('modalEditarConsultorio').close();
  await cargarTodoAdmin();
  mostrarAlerta(`¡Consultorio ${data.numero} actualizado!`, 'exito');
});

document.getElementById('formEspecialidad').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = document.getElementById('espNombreInput').value;
  if (!nombre) return mostrarAlerta('Selecciona una especialidad de la lista oficial.', 'error');

  const res = await fetch(`${API_URL}/catalogos/especialidades`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');
  await cargarTodoAdmin();
  mostrarAlerta(`¡Especialidad "${nombre}" activada desde el catálogo oficial!`, 'exito');
});

function abrirModalEditarEspecialidad(id) {
  const esp = listaEspecialidadesCache.find((e) => e.id === id);
  if (!esp) return;
  document.getElementById('editEspId').value = esp.id;
  document.getElementById('editEspNombre').value = esp.nombre;
  document.getElementById('modalEditarEspecialidad').showModal();
}

document.getElementById('formEditarEspecialidad').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editEspId').value;
  const res = await fetch(`${API_URL}/catalogos/especialidades/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: document.getElementById('editEspNombre').value }),
  });
  const data = await res.json();
  if (!res.ok) return mostrarAlerta(data.message, 'error');

  document.getElementById('modalEditarEspecialidad').close();
  await cargarTodoAdmin();
  mostrarAlerta('¡Especialidad actualizada!', 'exito');
});

inicializarAdmin();