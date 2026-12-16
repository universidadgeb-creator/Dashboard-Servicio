/* Caminata · Política de Apariencia (demo)
   Mismas preguntas que el Google Form de Política de Apariencia, en 4 pasos:
   1. Embajador (sucursal + nombre) → 2. Colaborador evaluado (de la Base de Empoderamientos; su rol
   también viene de la base, solo se pregunta si no lo tiene)
   → 3. Evaluación de los 7 criterios → 4. Reporte a Capital Humano.
   El embajador queda recordado en el teléfono; lo que lleva capturado también (si cierra, sigue donde iba). */
(function () {
  'use strict';

  const CFG = window.CAMINATA_CONFIG || {};
  const URL_COLABORADORES = (CFG.COLABORADORES_URL || '').trim();
  const URL_GUARDAR = (CFG.GUARDAR_URL || '').trim();
  const DEMO = !URL_GUARDAR;
  // Embajadores: se leen de la pestaña "Embajadores" de la hoja 2027 (GUARDAR_URL ?accion=embajadores).
  // embajadores.js es solo el respaldo por si esa lectura falla.
  let EMBAJADORES = window.EMBAJADORES || {};
  const SUCURSALES = ['Naciones Unidas', 'Gourmetería', 'Valle Real', 'Center'];
  const PANTALLAS = ['cargando', 'error-carga', 'asistente', 'gracias'];
  const CLAVE_BORRADOR = 'caminata_apariencia_borrador_v1';
  const CLAVE_EMBAJADOR = 'caminata_apariencia_embajador_v1';
  const TITULOS = ['Embajador', 'Colaborador evaluado', 'Evaluación', 'Reporte a Capital Humano'];
  const $ = id => document.getElementById(id);

  // ───────────── Preguntas (texto idéntico al Google Form) ─────────────
  const ROLES = [
    'Caja', 'Caja estacionamiento', 'Coach deportivo', 'Concierge vestidores', 'Ejecutivo', 'Estiramiento',
    'Instructor Acuática', 'Kids', 'Lider', 'Mobility', 'Nutrición', 'Recepción', 'Recepción Acuática',
    'Relaciones Públicas', 'Técnico en Mantenimiento', 'Vestidores / técnico de Orden y Limpieza',
  ];
  // Rol de la base (columna F) → rol del Google Form. Lo que no esté aquí se pregunta.
  const ROL_FORM = {
    'instructor acuatica': 'Instructor Acuática', 'lider acuatica': 'Instructor Acuática',
    'administracion acuatica': 'Recepción Acuática',
    'caja': 'Caja', 'caja estacionamiento': 'Caja estacionamiento',
    'ejecutiva': 'Ejecutivo', 'ejecutivo': 'Ejecutivo', 'recepcion': 'Recepción',
    'gerente de sucursal': 'Lider', 'gerente de sucusal': 'Lider', 'gerente deportivo': 'Lider',
    'lider deportivo': 'Lider', 'lider de turno': 'Lider',
    'rp´s': 'Relaciones Públicas', "rp's": 'Relaciones Públicas', 'rps': 'Relaciones Públicas', 'relaciones publicas': 'Relaciones Públicas',
    'coach estiramiento': 'Estiramiento', 'coach fuerza': 'Coach deportivo', 'coach de fuerza': 'Coach deportivo',
    'tutorial': 'Coach deportivo', 'mobility': 'Mobility', 'nutricion': 'Nutrición', 'nutriologo': 'Nutrición',
    'maestra kids': 'Kids', 'concierge': 'Concierge vestidores',
    'capitan de orden y limpieza': 'Vestidores / técnico de Orden y Limpieza',
  };
  function rolFormDe(rolBase, area) {
    const r = clave(rolBase);
    if (!r) return '';
    if (r === 'tecnico') {
      if (clave(area) === 'mantenimiento') return 'Técnico en Mantenimiento';
      if (clave(area) === 'orden y limpieza') return 'Vestidores / técnico de Orden y Limpieza';
      return '';
    }
    return ROL_FORM[r] || '';
  }
  // Rol (columna "Rol" de la base) y departamento: ambos vienen en vivo de la aplicación de empoderamientos.
  function rolBaseDe(sucursal, nombre) {
    return ((base && base.roles) || {})['Vivo 47|' + sucursal + '|' + nombre] || '';
  }
  function deptoDe(sucursal, nombre, area) {
    return area || ((base && base.departamentos) || {})['Vivo 47|' + sucursal + '|' + nombre] || '';
  }

  // Turno: viene de la columna F ("Turno") de cada pestaña de sucursal en la base. Si está vacío, se pregunta.
  const TURNOS = ['Matutino', 'Vespertino', 'Mixto'];
  function turnoBaseDe(sucursal, nombre) {
    return ((base && base.turnos) || {})['Vivo 47|' + sucursal + '|' + nombre] || '';
  }

  // Roles que se evalúan con el peinado "recogido" (segunda versión de la pregunta Peinado del Form)
  const ROLES_PEINADO_RECOGIDO = ['Estiramiento'];

  // ok: la primera opción es la que cumple. na: "No Aplica" no cuenta ni a favor ni en contra.
  const CRITERIOS = [
    { clave: 'higiene', titulo: 'Higiene de manos', foto: 'assets/higiene-manos.webp', opciones: [
      'Las manos están limpias y bien cuidadas, las uñas están cortas, limpias y recortadas de manera moderada.',
      'Las manos están limpias, pero algunas uñas están pintadas y otras no, o las uñas tienen suciedad visible o más largas de lo recomendable.',
      'Las manos están sucias, uñas largas o mal cuidadas.'] },
    { clave: 'peinado', titulo: 'Peinado', foto: 'assets/peinado.webp', opciones: [
      'El cabello está limpio, peinado/estilizado.',
      'El cabello está desordenado o sucio'] },
    { clave: 'accesorios', titulo: 'Accesorios', opciones: [
      'Los accesorios son discretos y apropiados, como aretes pequeños y discretos o cadenas no visibles.',
      'Los accesorios son grandes, llamativos o inapropiados.',
      'No Aplica'], na: 'No Aplica' },
    { clave: 'limpiezaUniforme', titulo: 'Limpieza y estado del uniforme', opciones: [
      'El uniforme está completamente limpio, sin manchas, arrugas ni daños visibles.',
      'El uniforme tiene algunas arrugas o pequeñas manchas, pero en general está en buen estado.',
      'El uniforme está sucio, arrugado o tiene daños visibles (por ejemplo, manchas o desgastes evidentes).'] },
    { clave: 'uniforme', titulo: 'Uniforme', opciones: [
      'El uniforme está completamente ajustado y colocado correctamente',
      'El uniforme está desajustado o mal colocado'] },
    { clave: 'calzado', titulo: 'Calzado', opciones: [
      'El calzado es el color adecuado, está completamente limpio y en buen estado.',
      'El calzado es adecuado, pero se encuentra sucio.',
      'El calzado no corresponde al uniforme'] },
    { clave: 'gafete', titulo: 'Gafete', foto: 'assets/gafete.webp', opciones: [
      'El gafete está colocado en el lado derecho a la altura del logo y es completamente visible.',
      'El gafete está colocado, pero no es completamente visible o no está a la altura del logo.',
      'No se encuentra portando el gafete o está utilizando uno "provicional"'] },
  ];
  const PEINADO_RECOGIDO = [
    'Cabello perfectamente peinado y recogido, mantiene el rostro despejado y sin accesorios adicionales (moños, diademas, bandas o pasadores llamativos).',
    'Cabello ligeramente despeinado, parcialmente suelto, recogido de manera incompleta o con accesorios.',
    'Cabello suelto o cubre parte del rostro',
  ];
  const SIN_GAFETE = CRITERIOS.find(c => c.clave === 'gafete').opciones[2];
  const MOTIVOS_GAFETE = ['Olvidó portarlo', 'Capital Humano no se lo ha entregado', 'Lo extravió', 'Tienen permitido no portarlo'];
  const TIPOS_REPORTE = [
    'Reposición uniforme', 'Gafete', 'Duda en uniforme', 'Alineación al colaborador',
    'Felicitación al colaborador', 'Reconocimiento al colaborador', 'Ninguno', 'Otro'];
  const PRENDAS = ['Camisa', 'Sudadera / Chamarra', 'Pants', 'Shorts', 'Gafete'];
  const OTRO_TEXTO = '__otro__';

  let base = null;          // catálogo de la Base de Empoderamientos
  let fotoArchivo = null;   // foto de reposición (no se guarda en el borrador: si recarga, hay que volver a elegirla)
  let estado = nuevoEstado();

  function nuevoEstado(embajador) {
    return {
      paso: embajador ? 1 : 0,
      embajador: embajador || null,          // { sucursal, nombre }
      colaborador: null,                     // { nombre, area, enBase }
      rol: '', rolBase: '', turno: '', turnoBase: false,
      criterios: {}, motivoGafete: '', motivoGafeteOtro: '',
      reportes: [], explica: '', yaReportado: '', prenda: '', cantidad: '', foto: '',
    };
  }

  // ───────────── Arranque ─────────────
  function iniciar() {
    if (DEMO) $('aviso-demo').hidden = false;
    $('reintentar').addEventListener('click', cargar);
    $('evaluar-otro').addEventListener('click', () => {
      estado = nuevoEstado(estado.embajador);
      guardarBorrador(); mostrar('asistente'); pintar(true);
    });
    $('otro-embajador').addEventListener('click', () => {
      borrarLocal(CLAVE_EMBAJADOR);
      estado = nuevoEstado();
      guardarBorrador(); mostrar('asistente'); pintar(true);
    });
    $('paso').addEventListener('submit', e => { e.preventDefault(); avanzar(); });
    cargar();
  }

  async function cargar() {
    mostrar('cargando');
    try {
      const [datos, emb] = await Promise.all([
        pedir(URL_COLABORADORES),
        URL_GUARDAR ? pedir(URL_GUARDAR + '?accion=embajadores').catch(() => null) : null,
      ]);
      if (!datos || !datos.ok) throw new Error((datos && datos.error) || 'Respuesta inválida del servidor.');
      base = datos;
      const lista = emb && emb.ok && emb.embajadores;
      if (lista && SUCURSALES.some(s => (lista[s] || []).length)) EMBAJADORES = lista;
      restaurarBorrador();
      mostrar('asistente');
      pintar(false);
    } catch (err) {
      $('error-carga-detalle').textContent = err.message || String(err);
      mostrar('error-carga');
    }
  }

  async function pedir(url, opciones) {
    const resp = await fetch(url, Object.assign({ redirect: 'follow' }, opciones || {}));
    if (!resp.ok) throw new Error('El servidor respondió ' + resp.status + '.');
    const texto = await resp.text();
    try { return JSON.parse(texto); }
    catch (e) {
      const m = /(?:Script function not found|No se encontr[oó] la funci[oó]n de la secuencia de comandos):\s*(\w+)/.exec(texto);
      throw new Error(m ? 'La aplicación de Apps Script todavía no tiene la función ' + m[1] + ' (falta publicar la nueva versión).'
                        : 'El servidor no respondió como se esperaba.');
    }
  }

  // Áreas y personas de una sucursal de Vivo 47 en la Base de Empoderamientos
  function areasDe(sucursal) {
    const vivo = (base.unidades || []).find(u => clave(u.nombre) === 'vivo 47');
    const s = vivo && vivo.sucursales.find(x => clave(x.nombre) === clave(sucursal));
    return s ? s.areas : [];
  }
  function personasDe(sucursal) {
    const r = [];
    areasDe(sucursal).forEach(a => a.personas.forEach(n => r.push({ nombre: n, area: a.nombre })));
    return r.sort((a, b) => clave(a.nombre).localeCompare(clave(b.nombre)));
  }

  // ───────────── Pintar ─────────────
  function pintar(moverFoco) {
    const form = $('paso');
    form.innerHTML = '';
    $('tarjeta-titulo').textContent = TITULOS[estado.paso];
    $('pasos').textContent = 'Paso ' + (estado.paso + 1) + ' de ' + TITULOS.length;
    [pasoEmbajador, pasoColaborador, pasoEvaluacion, pasoReporte][estado.paso](form);
    if (moverFoco) window.scrollTo({ top: Math.max(0, $('asistente').offsetTop - 12), behavior: 'smooth' });
  }

  // 1 · Sucursal + embajador
  function pasoEmbajador(form) {
    const e = estado.embajador || { sucursal: '', nombre: '' };
    form.appendChild(segmentado('Selecciona Sucursal', SUCURSALES, e.sucursal, v => {
      estado.embajador = { sucursal: v, nombre: '' };
      guardarBorrador(); pintar(false);
    }));
    if (e.sucursal) {
      const nombres = EMBAJADORES[e.sucursal] || [];
      const s = selectCon('sel-embajador', nombres, e.nombre, 'Elige tu nombre…');
      s.addEventListener('change', () => { estado.embajador.nombre = s.value; quitarError(form); guardarBorrador(); });
      form.appendChild(campo('Selecciona tu nombre', 'sel-embajador', s, 'embajador'));
    }
    form.appendChild(navegacion(null, 'Siguiente'));
  }

  // 2 · Colaborador (de la base). Rol y turno vienen con su nombre; solo se preguntan si la base no los tiene.
  function pasoColaborador(form) {
    form.appendChild(resumen());
    form.appendChild(selectorColaborador(form));
    const c = estado.colaborador;
    if (c && !estado.turnoBase) {
      form.appendChild(segmentado('Selecciona el turno', TURNOS, estado.turno, v => {
        estado.turno = v; guardarBorrador(); pintar(false);
      }, 'turno'));
    }
    if (!c || (c.enBase && rolFormDe(estado.rolBase, c.area))) {
      form.appendChild(navegacion('Atrás', 'Siguiente'));
      return;
    }
    const r = selectCon('sel-rol', ROLES, estado.rol, 'Elige el rol…');
    r.addEventListener('change', () => { estado.rol = r.value; quitarError(form); guardarBorrador(); });
    form.appendChild(campo('Rol', 'sel-rol', r, 'rol', c.enBase
      ? 'La base no tiene un rol reconocible para esta persona' + (estado.rolBase ? ' (dice “' + estado.rolBase + '”)' : '') + '. Elígelo.'
      : 'Como no está en la base, elige su rol.'));
    form.appendChild(navegacion('Atrás', 'Siguiente'));
  }

  function selectorColaborador(form) {
    const caja = h('div', { class: 'campo', 'data-campo': 'colaborador' },
      h('span', { class: 'etiqueta' }, 'Nombre del Evaluado', h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')));
    const c = estado.colaborador;
    if (c) {
      const cambiar = h('button', { type: 'button', class: 'enlace' }, 'Cambiar');
      cambiar.addEventListener('click', () => { estado.colaborador = null; estado.rol = ''; estado.rolBase = ''; estado.turno = ''; estado.turnoBase = false; guardarBorrador(); pintar(false); });
      caja.appendChild(h('div', { class: 'elegida' },
        h('div', {}, h('p', { class: 'elegida__nombre' }, c.nombre),
          h('p', { class: 'elegida__ruta' }, c.enBase ? [estado.rolBase || 'Sin rol en la base', c.area, estado.turnoBase ? 'Turno ' + estado.turno.toLowerCase() : ''].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ') : 'Escrito a mano · no está en la base')),
        cambiar));
      return caja;
    }
    const elegir = p => {
      estado.colaborador = p;
      if (p.enBase) p.area = deptoDe(estado.embajador.sucursal, p.nombre, p.area);
      estado.rolBase = p.enBase ? rolBaseDe(estado.embajador.sucursal, p.nombre) : '';
      estado.rol = rolFormDe(estado.rolBase, p.area);
      estado.turno = p.enBase ? turnoBaseDe(estado.embajador.sucursal, p.nombre) : '';
      estado.turnoBase = !!estado.turno;
      quitarError(form); guardarBorrador(); pintar(false);
    };
    const sucursal = estado.embajador.sucursal;
    const areas = areasDe(sucursal);
    const personas = personasDe(sucursal);

    // Búsqueda (lo más rápido para el embajador)
    const buscar = h('input', { type: 'search', placeholder: 'Escribe nombre o apellido del colaborador', autocomplete: 'off', 'aria-label': 'Buscar colaborador' });
    const resultados = h('ul', { class: 'resultados', 'aria-live': 'polite' });
    buscar.addEventListener('input', () => {
      resultados.innerHTML = '';
      const q = clave(buscar.value);
      if (q.length < 2) return;
      const partes = q.split(' ');
      const hallados = personas.filter(p => partes.every(x => clave(p.nombre).includes(x))).slice(0, 8);
      if (!hallados.length) resultados.appendChild(h('li', { class: 'vacio' }, 'No aparece en ' + sucursal + '. Revisa la ortografía o usa “No está en la lista”.'));
      hallados.forEach(p => {
        const b = h('button', { type: 'button' }, p.nombre, h('small', {}, p.area || sucursal));
        b.addEventListener('click', () => elegir({ nombre: p.nombre, area: p.area, enBase: true }));
        resultados.appendChild(h('li', {}, b));
      });
    });
    caja.append(buscar, resultados);

    // O por departamento
    const conArea = areas.some(a => a.nombre);
    caja.appendChild(h('div', { class: 'separador' }, conArea ? 'o elígelo por departamento' : 'o elígelo de la lista'));
    const fila = h('div', { class: 'fila-selects' });
    let area = '';
    const sNombre = selectCon('sel-colaborador', [], '', 'Nombre…');
    const llenarNombres = () => {
      const lista = conArea ? ((areas.find(a => a.nombre === area) || {}).personas || []) : personas.map(p => p.nombre);
      sNombre.innerHTML = '';
      sNombre.appendChild(h('option', { value: '' }, conArea && !area ? 'Primero el departamento' : 'Nombre…'));
      lista.slice().sort((a, b) => clave(a).localeCompare(clave(b))).forEach(n => sNombre.appendChild(h('option', { value: n }, n)));
      sNombre.disabled = conArea && !area;
    };
    if (conArea) {
      const sArea = selectCon('sel-area', areas.map(a => a.nombre).filter(Boolean), '', 'Departamento…');
      sArea.setAttribute('aria-label', 'Departamento');
      sArea.addEventListener('change', () => { area = sArea.value; llenarNombres(); });
      fila.appendChild(sArea);
    }
    sNombre.setAttribute('aria-label', 'Nombre del colaborador');
    sNombre.addEventListener('change', () => {
      if (!sNombre.value) return;
      const p = personas.find(x => x.nombre === sNombre.value && (!conArea || x.area === area));
      elegir({ nombre: sNombre.value, area: p ? p.area : area, enBase: true });
    });
    llenarNombres();
    fila.appendChild(sNombre);
    caja.appendChild(fila);

    // Último recurso: escribirlo
    const otro = h('button', { type: 'button', class: 'enlace enlace--chico' }, 'No está en la lista (colaborador nuevo)');
    otro.addEventListener('click', () => {
      const t = h('input', { type: 'text', maxlength: 120, placeholder: 'Nombre y apellido', autocomplete: 'off', 'aria-label': 'Nombre del colaborador nuevo' });
      const ok = h('button', { type: 'button', class: 'boton boton--secundario boton--chico' }, 'Usar este nombre');
      ok.addEventListener('click', () => { if (t.value.trim()) elegir({ nombre: t.value.trim(), area: '', enBase: false }); else t.focus(); });
      otro.replaceWith(h('div', { class: 'fila-selects' }, t, ok));
      t.focus();
    });
    caja.appendChild(otro);
    if (!personas.length) caja.insertBefore(h('p', { class: 'ayuda' }, 'No encontramos colaboradores de ' + sucursal + ' en la base.'), buscar);
    return caja;
  }

  // 3 · Evaluación
  function pasoEvaluacion(form) {
    form.appendChild(resumen(true));
    const marcador = h('div', { class: 'marcador' });
    form.appendChild(marcador);
    const actualizar = () => {
      const p = puntaje();
      marcador.innerHTML = '';
      marcador.append(
        h('span', {}, 'Cumplimiento'),
        h('div', { class: 'marcador__barra' }, h('i', { style: 'width:' + (p.evaluados ? Math.round(p.cumplidos / p.evaluados * 100) : 0) + '%' })),
        h('b', {}, p.evaluados ? p.cumplidos + ' de ' + p.evaluados : '—'));
    };
    criteriosPara(estado.rol).forEach(cr => {
      const grupo = radios(cr.clave, cr.titulo, cr.opciones, estado.criterios[cr.clave], v => {
        estado.criterios[cr.clave] = v;
        quitarError(form); guardarBorrador(); actualizar();
        if (cr.clave === 'gafete') pintarMotivo();
      }, cr);
      form.appendChild(grupo);
    });
    const motivo = h('div');
    form.appendChild(motivo);
    function pintarMotivo() {
      motivo.innerHTML = '';
      if (estado.criterios.gafete !== SIN_GAFETE) { estado.motivoGafete = ''; return; }
      motivo.appendChild(radios('motivoGafete', 'Motivo de inasistencia del gafete', MOTIVOS_GAFETE.concat(OTRO_TEXTO), estado.motivoGafete, v => {
        estado.motivoGafete = v; quitarError(form); guardarBorrador(); pintarMotivo();
      }));
      if (estado.motivoGafete === OTRO_TEXTO) {
        const t = h('input', { type: 'text', maxlength: 200, placeholder: 'Escribe el motivo', id: 'motivo-otro' });
        t.value = estado.motivoGafeteOtro;
        t.addEventListener('input', () => { estado.motivoGafeteOtro = t.value; guardarBorrador(); });
        motivo.lastChild.appendChild(t);
      }
    }
    pintarMotivo();
    actualizar();
    form.appendChild(navegacion('Atrás', 'Siguiente'));
  }

  // 4 · Reporte a Capital Humano
  function pasoReporte(form) {
    form.appendChild(resumen(true));
    const caja = h('div', { class: 'campo', 'data-campo': 'reportes' },
      h('span', { class: 'etiqueta' }, 'Tipo de reporte que le quieras comentar al equipo de Capital Humano', h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')),
      h('p', { class: 'ayuda' }, 'Puedes marcar varios.'));
    const lista = h('div', { class: 'opciones' });
    TIPOS_REPORTE.forEach((t, i) => {
      const input = h('input', { type: 'checkbox', id: 'rep' + i, value: t });
      input.checked = estado.reportes.includes(t);
      input.addEventListener('change', () => {
        if (input.checked) estado.reportes = t === 'Ninguno' ? ['Ninguno'] : estado.reportes.filter(x => x !== 'Ninguno').concat(t);
        else estado.reportes = estado.reportes.filter(x => x !== t);
        quitarError(form); guardarBorrador(); pintar(false);
      });
      lista.appendChild(h('label', { class: 'opcion', for: 'rep' + i }, input, h('span', {}, t)));
    });
    caja.appendChild(lista);
    form.appendChild(caja);

    const hayReporte = estado.reportes.some(x => x !== 'Ninguno');
    if (hayReporte) {
      form.appendChild(textoLargo('explica', 'Explica incidencia, motivo'));
      form.appendChild(radios('yaReportado', 'Ya lo había reportado antes', ['Sí', 'No'], estado.yaReportado, v => {
        estado.yaReportado = v; quitarError(form); guardarBorrador();
      }));
    }
    if (estado.reportes.includes('Reposición uniforme')) {
      form.appendChild(radios('prenda', 'Tipo Solicitada', PRENDAS, estado.prenda, v => { estado.prenda = v; quitarError(form); guardarBorrador(); }));
      const cant = h('input', { type: 'number', id: 'campo-cantidad', min: 1, max: 20, inputmode: 'numeric', placeholder: '1' });
      cant.value = estado.cantidad;
      cant.addEventListener('input', () => { estado.cantidad = cant.value; guardarBorrador(); });
      form.appendChild(campo('Cantidad solicitada', 'campo-cantidad', cant, 'cantidad'));
      const foto = h('input', { type: 'file', id: 'campo-foto', accept: 'image/*', capture: 'environment' });
      const nombreFoto = h('p', { class: 'ayuda' }, fotoArchivo ? 'Foto elegida: ' + fotoArchivo.name
        : 'Opcional.' + (DEMO ? ' En el demo la foto no se sube.' : ' Se guarda en Drive junto con la caminata.'));
      foto.addEventListener('change', () => {
        fotoArchivo = foto.files[0] || null;
        estado.foto = fotoArchivo ? fotoArchivo.name : '';
        nombreFoto.textContent = fotoArchivo ? 'Foto elegida: ' + fotoArchivo.name : 'Opcional.';
        guardarBorrador();
      });
      const c = campo('Agregar fotografía', 'campo-foto', foto, 'foto');
      c.querySelector('.obligatorio').remove();
      c.appendChild(nombreFoto);
      form.appendChild(c);
    }
    form.appendChild(navegacion('Atrás', 'Enviar caminata'));
  }

  // ───────────── Navegación y validación ─────────────
  function avanzar() {
    const form = $('paso');
    if (estado.paso === 0) {
      if (!estado.embajador || !estado.embajador.sucursal) return ponerError(form, 'Elige la sucursal.');
      if (!estado.embajador.nombre) return ponerError(form, 'Elige tu nombre.', 'embajador');
      guardarLocal(CLAVE_EMBAJADOR, JSON.stringify(estado.embajador));
      return irA(1);
    }
    if (estado.paso === 1) {
      if (!estado.colaborador) return ponerError(form, 'Selecciona al colaborador que evaluaste.', 'colaborador');
      if (!estado.turno) return ponerError(form, 'Elige el turno.', 'turno');
      if (!estado.rol) return ponerError(form, 'Elige el rol.', 'rol');
      return irA(2);
    }
    if (estado.paso === 2) {
      const falta = criteriosPara(estado.rol).find(c => !c.opciones.includes(estado.criterios[c.clave]));
      if (falta) return ponerError(form, 'Falta evaluar: ' + falta.titulo + '.', falta.clave);
      if (estado.criterios.gafete === SIN_GAFETE) {
        if (!estado.motivoGafete) return ponerError(form, 'Elige el motivo por el que no porta el gafete.', 'motivoGafete');
        if (estado.motivoGafete === OTRO_TEXTO && !estado.motivoGafeteOtro.trim()) return ponerError(form, 'Escribe el motivo.', 'motivoGafete');
      }
      return irA(3);
    }
    if (!estado.reportes.length) return ponerError(form, 'Marca al menos una opción (o “Ninguno”).', 'reportes');
    if (estado.reportes.some(x => x !== 'Ninguno')) {
      if (!estado.explica.trim()) return ponerError(form, 'Explica la incidencia o el motivo.', 'explica');
      if (!estado.yaReportado) return ponerError(form, 'Indica si ya lo habías reportado.', 'yaReportado');
    }
    if (estado.reportes.includes('Reposición uniforme')) {
      if (!estado.prenda) return ponerError(form, 'Elige la prenda solicitada.', 'prenda');
      if (!(Number(estado.cantidad) > 0)) return ponerError(form, 'Escribe la cantidad.', 'cantidad');
    }
    enviar();
  }

  function irA(paso) {
    if (paso < 0) return;
    if (paso >= 1 && !(estado.embajador && estado.embajador.nombre)) paso = 0;
    estado.paso = paso;
    guardarBorrador();
    pintar(true);
  }

  async function enviar() {
    const boton = $('paso').querySelector('.boton[type=submit]');
    boton.disabled = true;
    boton.textContent = 'Enviando…';
    if (!estado.id) { estado.id = nuevoId(); guardarBorrador(); }
    const p = puntaje();
    const peinadoRecogido = ROLES_PEINADO_RECOGIDO.includes(estado.rol);
    const cr = estado.criterios;
    // Lo que se escribe en "Respuestas de formulario 1" (mismos textos que el Google Form).
    // Puntuación: igual que el dashboard, "No Aplica" en accesorios cuenta como cumplido.
    const registro = {
      accion: 'guardarCaminata',
      id: estado.id,
      puntuacion: p.cumplidos + (cr.accesorios === 'No Aplica' ? 1 : 0),
      sucursal: estado.embajador.sucursal,
      embajador: estado.embajador.nombre,
      evaluado: estado.colaborador.nombre,
      turno: estado.turno,
      rol: estado.rol,
      higiene: cr.higiene,
      peinado: peinadoRecogido ? '' : cr.peinado,
      peinadoRecogido: peinadoRecogido ? cr.peinado : '',
      accesorios: cr.accesorios,
      limpiezaUniforme: cr.limpiezaUniforme,
      uniforme: cr.uniforme,
      calzado: cr.calzado,
      gafete: cr.gafete,
      motivoGafete: cr.gafete === SIN_GAFETE ? (estado.motivoGafete === OTRO_TEXTO ? estado.motivoGafeteOtro.trim() : estado.motivoGafete) : '',
      tipoReporte: estado.reportes.join(', '),
      explica: estado.reportes.some(x => x !== 'Ninguno') ? estado.explica.trim() : '',
      yaReportado: estado.reportes.some(x => x !== 'Ninguno') ? estado.yaReportado : '',
      prenda: estado.reportes.includes('Reposición uniforme') ? estado.prenda : '',
      cantidad: estado.reportes.includes('Reposición uniforme') ? estado.cantidad : '',
    };
    if (fotoArchivo && estado.reportes.includes('Reposición uniforme')) {
      try { registro.foto = { nombre: fotoArchivo.name, datos: await fotoReducida(fotoArchivo) }; }
      catch (e) { console.warn('No se pudo preparar la foto:', e); }
    }
    try {
      if (DEMO) {
        await new Promise(r => setTimeout(r, 700));
        console.info('[Demo] Caminata que se enviaría:', Object.assign({}, registro, { foto: registro.foto ? '(foto)' : '' }));
      } else {
        const r = await pedir(URL_GUARDAR, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(registro) });
        if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo guardar.');
      }
      $('gracias-texto').textContent = 'Gracias, ' + primerNombre(estado.embajador.nombre) + '. ' + (DEMO ? '(Demo: no se guardó.)' : '');
      const d = $('gracias-detalle');
      d.innerHTML = '';
      d.append(
        h('p', { class: 'gracias__nombre' }, estado.colaborador.nombre),
        h('p', {}, [estado.rol, estado.turno, estado.embajador.sucursal].join(' · ')),
        h('p', { class: 'gracias__puntaje' }, 'Cumple ' + p.cumplidos + ' de ' + p.evaluados + ' criterios'),
        p.fallas.length ? h('p', { class: 'gracias__fallas' }, 'Por mejorar: ' + p.fallas.join(', ')) : h('p', { class: 'gracias__ok' }, 'Imagen impecable ✨'));
      estado = nuevoEstado(estado.embajador);
      fotoArchivo = null;
      guardarBorrador();
      mostrar('gracias');
      $('gracias').focus();
    } catch (err) {
      boton.disabled = false;
      boton.textContent = 'Enviar caminata';
      const motivo = /failed to fetch|networkerror|load failed/i.test(String(err.message || err))
        ? 'no hubo conexión con el servidor (revisa tu internet).' : (err.message || err);
      ponerError($('paso'), 'No se pudo enviar: ' + motivo + ' Lo que llevas sigue guardado; inténtalo de nuevo.');
    }
  }

  function criteriosPara(rol) {
    return CRITERIOS.map(c => c.clave === 'peinado' && ROLES_PEINADO_RECOGIDO.includes(rol)
      ? Object.assign({}, c, { opciones: PEINADO_RECOGIDO, foto: 'assets/peinado-recogido.webp' }) : c);
  }
  function puntaje() {
    let evaluados = 0, cumplidos = 0;
    const fallas = [];
    criteriosPara(estado.rol).forEach(c => {
      const v = estado.criterios[c.clave];
      if (!v || v === c.na) return;
      evaluados++;
      if (v === c.opciones[0]) cumplidos++; else fallas.push(c.titulo);
    });
    return { evaluados, cumplidos, fallas };
  }

  // ───────────── Piezas de formulario ─────────────
  function resumen(conColaborador) {
    const e = estado.embajador;
    const cambiar = (texto, paso) => { const b = h('button', { type: 'button', class: 'enlace' }, texto); b.addEventListener('click', () => irA(paso)); return b; };
    const p = h('p', { class: 'resumen' }, 'Embajador ', h('b', {}, e.nombre), ' · ' + e.sucursal, cambiar('Cambiar', 0));
    if (conColaborador && estado.colaborador) {
      p.append(h('span', { class: 'resumen__salto' }), 'Evalúas a ', h('b', {}, estado.colaborador.nombre), ' · ' + [estado.rol, estado.turno].join(' · '), cambiar('Cambiar', 1));
    }
    return p;
  }

  function segmentado(etiqueta, valores, actual, alElegir, claveCampo) {
    const id = 'et-' + clave(etiqueta).replace(/\s+/g, '-');
    const grupo = h('div', { class: 'unidades' + (valores.length === 4 ? ' unidades--4' : ''), role: 'radiogroup', 'aria-labelledby': id });
    valores.forEach(v => {
      const b = h('button', { type: 'button', class: 'unidad', role: 'radio', 'aria-checked': String(actual === v) }, v);
      b.addEventListener('click', () => alElegir(v));
      grupo.appendChild(b);
    });
    return h('div', { class: 'campo', 'data-campo': claveCampo || null },
      h('span', { class: 'etiqueta', id: id }, etiqueta, h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')), grupo);
  }

  function radios(nombre, etiqueta, opciones, actual, alCambiar, criterio) {
    const id = 'pregunta-' + nombre;
    const c = h('div', { class: 'campo', role: 'radiogroup', 'aria-labelledby': id, 'data-campo': nombre },
      h('span', { class: 'etiqueta', id: id }, etiqueta, h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')));
    if (criterio && criterio.foto) {
      c.appendChild(h('figure', { class: 'ejemplo' },
        h('img', { src: criterio.foto, alt: 'Ejemplo de ' + criterio.titulo.toLowerCase() + ' correcto', loading: 'lazy' }),
        h('figcaption', {}, 'Así se ve cuando cumple')));
    }
    const lista = h('div', { class: 'opciones' });
    opciones.forEach((texto, i) => {
      const input = h('input', { type: 'radio', name: nombre, value: texto, id: nombre + i });
      input.checked = actual === texto;
      input.addEventListener('change', () => alCambiar(texto));
      let tono = '';
      if (criterio) tono = texto === criterio.na ? ' opcion--na' : i === 0 ? ' opcion--cumple' : ' opcion--falla';
      lista.appendChild(h('label', { class: 'opcion' + tono, for: nombre + i }, input, h('span', {}, texto === OTRO_TEXTO ? 'Otro' : texto)));
    });
    c.appendChild(lista);
    return c;
  }

  function textoLargo(claveEstado, etiqueta) {
    const id = 'campo-' + claveEstado;
    const t = h('textarea', { id: id, maxlength: 2000, placeholder: 'Tu respuesta' });
    t.value = estado[claveEstado] || '';
    t.addEventListener('input', () => { estado[claveEstado] = t.value; guardarBorrador(); });
    return campo(etiqueta, id, t, claveEstado);
  }

  function selectCon(id, valores, actual, vacio) {
    const s = h('select', { id: id }, h('option', { value: '' }, vacio || 'Elige…'));
    valores.forEach(v => s.appendChild(h('option', { value: v }, v)));
    s.value = actual || '';
    return s;
  }

  function campo(etiqueta, id, control, claveCampo, ayuda) {
    return h('div', { class: 'campo', 'data-campo': claveCampo || null },
      h('label', { for: id }, etiqueta, h('span', { class: 'obligatorio', 'aria-hidden': 'true' }, '*')),
      ayuda ? h('p', { class: 'ayuda' }, ayuda) : null,
      control);
  }

  function navegacion(textoAtras, textoAdelante) {
    const nav = h('div', { class: 'navegacion' });
    if (textoAtras) {
      const atras = h('button', { type: 'button', class: 'enlace' }, '← ' + textoAtras);
      atras.addEventListener('click', () => irA(estado.paso - 1));
      nav.appendChild(atras);
    } else nav.appendChild(h('span'));
    nav.appendChild(h('button', { type: 'submit', class: 'boton' }, textoAdelante));
    return nav;
  }

  // ───────────── Borrador ─────────────
  function guardarBorrador() {
    guardarLocal(CLAVE_BORRADOR, JSON.stringify(estado));
    $('guardado').textContent = 'Tu avance se guarda automáticamente en este dispositivo.';
  }
  function restaurarBorrador() {
    let b = null, e = null;
    try { b = JSON.parse(leerLocal(CLAVE_BORRADOR) || 'null'); } catch (x) { b = null; }
    try { e = JSON.parse(leerLocal(CLAVE_EMBAJADOR) || 'null'); } catch (x) { e = null; }
    const valido = x => x && SUCURSALES.includes(x.sucursal) && (EMBAJADORES[x.sucursal] || []).includes(x.nombre);
    if (b && typeof b === 'object') {
      estado = Object.assign(nuevoEstado(), b);
      if (!valido(estado.embajador)) { estado.paso = 0; if (estado.embajador && !SUCURSALES.includes(estado.embajador.sucursal)) estado.embajador = null; }
      if (estado.paso >= 2 && !estado.colaborador) estado.paso = 1;
    } else if (valido(e)) {
      estado = nuevoEstado(e);
    }
  }

  // ───────────── Utilidades ─────────────
  function h(etiqueta, props, ...hijos) {
    const el = document.createElement(etiqueta);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (v === true) el.setAttribute(k, ''); else el.setAttribute(k, v);
    });
    hijos.flat().forEach(c => { if (c !== null && c !== undefined) el.append(c); });
    return el;
  }
  function mostrar(id) { PANTALLAS.forEach(p => { $(p).hidden = p !== id; }); }
  function ponerError(form, mensaje, campoClave) {
    quitarError(form);
    const destino = campoClave && form.querySelector('[data-campo="' + campoClave + '"]');
    const msg = h('p', { class: 'error-campo', role: 'alert' }, mensaje);
    if (destino) {
      destino.classList.add('con-error');
      destino.appendChild(msg);
      destino.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const foco = destino.querySelector('input,select,textarea,button');
      if (foco) foco.focus({ preventScroll: true });
    } else form.insertBefore(msg, form.querySelector('.navegacion'));
  }
  function quitarError(form) {
    form.querySelectorAll('.error-campo').forEach(e => e.remove());
    form.querySelectorAll('.con-error').forEach(e => e.classList.remove('con-error'));
  }
  // Foto más ligera para mandarla: máximo 1600 px de lado, JPEG.
  function fotoReducida(archivo) {
    return new Promise((ok, falla) => {
      const img = new Image();
      const url = URL.createObjectURL(archivo);
      img.onload = () => {
        const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); falla(new Error('No se pudo leer la foto.')); };
      img.src = url;
    });
  }
  function primerNombre(n) { const x = String(n || '').split(' ')[0].toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); }
  function nuevoId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* nada */ }
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  function clave(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').toLowerCase().trim(); }
  function leerLocal(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardarLocal(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navegación privada */ } }
  function borrarLocal(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }

  iniciar();
})();
