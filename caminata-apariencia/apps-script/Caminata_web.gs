/**
 * ═══════════════════════════════════════════════════════════════════════
 *  CAMINATA WEB · Política de Apariencia 2027
 *  Código de la hoja "Caminatas Apariencia 2027". Hace de puente:
 *   - Recibe cada caminata que se envía desde la página web y la escribe en "Respuestas"
 *     (la página no puede escribir en Google Sheets por sí sola).
 *   - Le entrega al dashboard las respuestas y las metas de 2027 para que las muestre.
 *  La hoja OFICIAL 2026 no se toca: sigue con su Google Form y su propio Apps Script.
 * ═══════════════════════════════════════════════════════════════════════
 *
 *  INSTALACIÓN (una sola vez)
 *   1. Abre la hoja "Caminatas Apariencia 2027" › Extensiones › Apps Script.
 *   2. Borra lo que trae el archivo Código.gs y pega TODO este archivo. Guarda (Ctrl + S).
 *   3. En el desplegable de funciones elige  probarCaminataWeb  › ▷ Ejecutar y autoriza
 *      (pide permiso para la hoja y para Drive, por las fotos de reposición de uniforme).
 *      En "Registro de ejecución" debe decir qué columna usará para cada dato y las metas.
 *   4. Implementar › Nueva implementación › tipo "Aplicación web":
 *        Ejecutar como: Yo   ·   Quién tiene acceso: Cualquier usuario
 *      › Implementar › copia la URL que termina en /exec.
 *      Esa URL va en GUARDAR_URL de caminata-apariencia/config.js (y después en el dashboard).
 *   Si más adelante cambias este código: Implementar › Administrar implementaciones › lápiz ›
 *   Versión: "Nueva versión" › Implementar (así la URL no cambia).
 *
 *  EMBAJADORES
 *   Los nombres NO están en este código: viven en la pestaña "Embajadores" de la hoja, con una
 *   columna por sucursal (en la fila 1: Naciones Unidas · Gourmetería · Valle Real · Center, en
 *   cualquier orden) y un nombre por renglón. Para agregar o quitar a alguien, edita esa pestaña:
 *   el formulario la lee cada vez que se abre (no hay que cambiar código ni volver a publicar).
 *
 *  Qué hace
 *   - POST {accion:'guardarCaminata', …}  → agrega una fila al final de "Respuestas".
 *   - GET  ?accion=leer                   → { anio, table:{cols, rows}, metasRol } para el dashboard.
 *   - GET  ?accion=embajadores            → { embajadores: { sucursal: [nombres] } } para el formulario.
 *   - Encuentra cada columna por su encabezado (no por posición).
 *   - No duplica un envío si el teléfono reintenta (columna "ID envío web").
 *   - Si mandan la foto de reposición de uniforme, la guarda en la carpeta de Drive
 *     "Caminatas web · Fotos" y pone el enlace en la columna "Agregar fotografía".
 */

const CAMINATA_WEB = {
  ANIO: 2027,
  SPREADSHEET_ID: '14GDxTsAssyzDn1oJOZFxFLl5kiflApPXlWiaajfT3FA',
  hoja: 'Respuestas',
  HOJA_METAS: 'Plantilla y Meta',
  HOJA_EMBAJADORES: 'Embajadores',
  CARPETA_FOTOS: 'Caminatas web · Fotos',
  ZONA_HORARIA: 'America/Mexico_City',
  COL_ORIGEN: 'Origen',
  COL_ID: 'ID envío web',
  ORIGEN: 'Formulario web',
  SUCURSALES: ['Naciones Unidas', 'Gourmetería', 'Valle Real', 'Center'],
  FILAS_A_REVISAR: 400,     // respuestas recientes que revisa si una pregunta tuviera dos columnas
  FOTO_MAX_BYTES: 8 * 1024 * 1024,
  // Encabezados de "Respuestas" (los mismos de la plantilla). Los busca el dashboard por nombre.
  ENCABEZADOS: [
    'Marca temporal', 'Puntuación', 'Selecciona Sucursal', 'Selecciona tu nombre', 'Nombre del Evaluado',
    'Turno', 'Rol', 'Higiene de manos', 'Peinado', 'Peinado recogido (Estiramiento)', 'Accesorios',
    'Limpieza y estado del uniforme', 'Uniforme', 'Calzado', 'Gafete', 'Motivo de inasistencia del gafete',
    'Tipo de reporte que le quieras comentar al equipo de Capital Humano', 'Explica incidencia, motivo',
    'Ya lo había reportado antes', 'Tipo Solicitada', 'Cantidad solicitada', 'Agregar fotografía',
    'MES', 'Origen', 'ID envío web',
  ],
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  let bloqueado = false;
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.accion === 'leer') return jsonWeb_(leerParaDashboard_());
    if (d.accion && d.accion !== 'guardarCaminata') throw new Error('Acción no reconocida.');
    const r = validarCaminata_(d);
    lock.waitLock(20000);
    bloqueado = true;
    const { ss, hoja } = prepararArchivo_();
    const col = columnasCaminata_(hoja);
    if (r.id && yaGuardada_(hoja, col, r.id)) return jsonWeb_({ ok: true, repetido: true });
    if (r.foto) r.fotoUrl = guardarFoto_(r.foto, r);
    const fila = siguienteFila_(hoja, col);
    escribirFila_(hoja, col, fila, r, ss);
    return jsonWeb_({ ok: true, fila: fila });
  } catch (err) {
    console.error(err);
    return jsonWeb_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    if (bloqueado) try { lock.releaseLock(); } catch (x) { /* nada */ }
  }
}

function doGet(e) {
  try {
    const accion = (e && e.parameter && e.parameter.accion) || '';
    if (accion === 'leer') return jsonWeb_(leerParaDashboard_());
    if (accion === 'embajadores') {
      const lista = leerEmbajadores_(SpreadsheetApp.openById(CAMINATA_WEB.SPREADSHEET_ID));
      return jsonWeb_(lista ? { ok: true, embajadores: lista }
                            : { ok: false, error: 'Falta la pestaña "' + CAMINATA_WEB.HOJA_EMBAJADORES + '".' });
    }
    return jsonWeb_({ ok: true, servicio: 'Caminatas Apariencia ' + CAMINATA_WEB.ANIO });
  } catch (err) {
    return jsonWeb_({ ok: false, error: String((err && err.message) || err) });
  }
}

/** Para probar desde el editor: qué columna usará para cada dato y qué metas lee (no escribe nada). */
function probarCaminataWeb() {
  const ss = SpreadsheetApp.openById(CAMINATA_WEB.SPREADSHEET_ID);
  const hoja = buscarHoja_(ss, CAMINATA_WEB.hoja);
  const salida = ['Archivo: ' + ss.getName()];
  if (!hoja) {
    salida.push('Falta la pestaña "' + CAMINATA_WEB.hoja + '": importa la plantilla o se creará al guardar la primera caminata.');
  } else {
    const col = columnasCaminata_(hoja, true);
    const enc = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
    const letra = n => n ? columnaLetra_(n) + ' "' + String(enc[n - 1]).trim() + '"' : '— (no encontrada)';
    Object.keys(col).filter(k => k !== 'embajador').forEach(k => salida.push('  ' + k + ': ' + letra(col[k])));
    Object.keys(col.embajador).forEach(s => salida.push('  embajador ' + s + ': ' + letra(col.embajador[s])));
    salida.push('Siguiente fila libre: ' + siguienteFila_(hoja, col));
  }
  salida.push('Metas: ' + JSON.stringify(leerMetasAnio_(ss)));
  const emb = leerEmbajadores_(ss);
  salida.push(emb ? 'Embajadores: ' + Object.keys(emb).map(s => s + ' ' + emb[s].length).join(' · ')
                  : 'Embajadores: falta la pestaña "' + CAMINATA_WEB.HOJA_EMBAJADORES + '".');
  console.log(salida.join('\n'));
  return salida.join('\n');
}

// ─────────────────────────────── HOJA Y METAS ───────────────────────────────
/** Abre el archivo; si faltan "Respuestas" o sus encabezados, los crea. No borra nada. */
function prepararArchivo_() {
  const ss = SpreadsheetApp.openById(CAMINATA_WEB.SPREADSHEET_ID);
  let hoja = buscarHoja_(ss, CAMINATA_WEB.hoja);
  if (!hoja) hoja = ss.insertSheet(CAMINATA_WEB.hoja);
  const ultimaCol = hoja.getLastColumn();
  const enc = ultimaCol ? hoja.getRange(1, 1, 1, ultimaCol).getValues()[0].map(claveWeb_) : [];
  const faltan = CAMINATA_WEB.ENCABEZADOS.filter(h => enc.indexOf(claveWeb_(h)) < 0);
  if (faltan.length) {
    const desde = enc.some(Boolean) ? ultimaCol + 1 : 1;
    const lista = desde === 1 ? CAMINATA_WEB.ENCABEZADOS : faltan;
    hoja.getRange(1, desde, 1, lista.length).setValues([lista]).setFontWeight('bold');
    hoja.setFrozenRows(1);
  }
  return { ss: ss, hoja: hoja };
}

/** { "Naciones Unidas": { "Coach deportivo": 8, … }, … } desde "Plantilla y Meta". */
function leerMetasAnio_(ss) {
  const res = {};
  CAMINATA_WEB.SUCURSALES.forEach(s => { res[s] = {}; });
  const h = buscarHoja_(ss, CAMINATA_WEB.HOJA_METAS);
  if (!h || h.getLastRow() < 2) return res;
  const v = h.getDataRange().getValues();
  const iEnc = v.findIndex(f => claveWeb_(f[0]) === 'rol');
  if (iEnc < 0) return res;
  const colSuc = {};
  v[iEnc].forEach((x, c) => {
    const s = CAMINATA_WEB.SUCURSALES.find(n => claveWeb_(n) === claveWeb_(x));
    if (s) colSuc[s] = c;
  });
  for (let r = iEnc + 1; r < v.length; r++) {
    const rol = String(v[r][0] == null ? '' : v[r][0]).trim();
    if (!rol || claveWeb_(rol).indexOf('total') === 0) break;   // la lista termina en la primera fila vacía
    Object.keys(colSuc).forEach(s => {
      const n = Number(v[r][colSuc[s]]);
      if (v[r][colSuc[s]] !== '' && isFinite(n)) res[s][rol] = n;
    });
  }
  return res;
}

/** Para el dashboard: respuestas (misma forma {cols, rows} que formResponses de 2026) y metas. */
function leerParaDashboard_() {
  const ss = SpreadsheetApp.openById(CAMINATA_WEB.SPREADSHEET_ID);
  const hoja = buscarHoja_(ss, CAMINATA_WEB.hoja);
  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    anio: CAMINATA_WEB.ANIO,
    table: hoja ? tablaGviz_(hoja, ss.getSpreadsheetTimeZone() || CAMINATA_WEB.ZONA_HORARIA) : { cols: [], rows: [] },
    metasRol: leerMetasAnio_(ss),
  };
}

function tablaGviz_(hoja, tz) {
  const values = hoja.getDataRange().getValues();
  if (!values.length) return { cols: [], rows: [] };
  const cols = values[0].map(h => ({ label: h == null ? '' : String(h) }));
  const rows = [];
  for (let r = 1; r < values.length; r++) {
    if (values[r].every(x => x === '' || x == null)) continue;
    rows.push({ c: values[r].map(cell => {
      if (cell === '' || cell == null) return { v: null };
      if (Object.prototype.toString.call(cell) === '[object Date]') {
        const f = k => Utilities.formatDate(cell, tz, k);
        return { v: 'Date(' + f('yyyy') + ',' + (Number(f('M')) - 1) + ',' + f('d') + ',' + f('H') + ',' + f('m') + ',' + f('s') + ')',
                 f: f('dd/MM/yyyy HH:mm:ss') };
      }
      return { v: cell };
    }) });
  }
  return { cols: cols, rows: rows };
}

// ─────────────────────────────── VALIDACIÓN ───────────────────────────────
function validarCaminata_(d) {
  const t = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const r = {
    id: t(d.id).slice(0, 80),
    sucursal: CAMINATA_WEB.SUCURSALES.find(s => claveWeb_(s) === claveWeb_(d.sucursal)) || '',
    embajador: t(d.embajador), evaluado: t(d.evaluado), turno: t(d.turno), rol: t(d.rol),
    higiene: t(d.higiene), peinado: t(d.peinado), peinadoRecogido: t(d.peinadoRecogido),
    accesorios: t(d.accesorios), limpiezaUniforme: t(d.limpiezaUniforme), uniforme: t(d.uniforme),
    calzado: t(d.calzado), gafete: t(d.gafete), motivoGafete: t(d.motivoGafete),
    tipoReporte: t(d.tipoReporte), explica: String(d.explica == null ? '' : d.explica).trim().slice(0, 2000),
    yaReportado: t(d.yaReportado), prenda: t(d.prenda),
    cantidad: /^\d+$/.test(t(d.cantidad)) ? Number(t(d.cantidad)) : t(d.cantidad),   // número, para que sumen las fórmulas
    puntuacion: Number(d.puntuacion), foto: d.foto || null,
  };
  if (!r.sucursal) throw new Error('Sucursal no reconocida.');
  if (!r.embajador) throw new Error('Falta el nombre del embajador.');
  if (!r.evaluado) throw new Error('Falta el nombre del colaborador evaluado.');
  if (!r.turno) throw new Error('Falta el turno.');
  if (!r.rol) throw new Error('Falta el rol.');
  ['higiene', 'accesorios', 'limpiezaUniforme', 'uniforme', 'calzado', 'gafete'].forEach(k => {
    if (!r[k]) throw new Error('Falta evaluar: ' + k + '.');
  });
  if (!r.peinado && !r.peinadoRecogido) throw new Error('Falta evaluar: peinado.');
  return r;
}

// ─────────────────────────────── COLUMNAS ───────────────────────────────
/**
 * Número de columna (1 = A) de cada dato. Las preguntas repetidas se resuelven con las
 * respuestas recientes: la columna "viva" es la que tiene datos en las últimas filas.
 */
function columnasCaminata_(hoja, soloLeer) {
  const ultimaCol = hoja.getLastColumn();
  const enc = hoja.getRange(1, 1, 1, ultimaCol).getValues()[0].map(claveWeb_);
  const ultima = hoja.getLastRow();
  const desde = Math.max(2, ultima - CAMINATA_WEB.FILAS_A_REVISAR + 1);
  const datos = ultima >= 2 ? hoja.getRange(desde, 1, ultima - desde + 1, ultimaCol).getDisplayValues() : [];

  const todas = pred => enc.map((h, i) => pred(h) ? i + 1 : 0).filter(Boolean);
  const una = pred => todas(pred)[0] || 0;
  const usos = c => datos.filter(f => String(f[c - 1]).trim() !== '').length;
  // De varias candidatas: la que tenga dato en la fila más reciente; si ninguna, la última.
  const viva = cands => {
    if (cands.length < 2) return cands[0] || 0;
    for (let i = datos.length - 1; i >= 0; i--) {
      const c = cands.find(x => String(datos[i][x - 1]).trim() !== '');
      if (c) return c;
    }
    return cands[cands.length - 1];
  };

  const col = {
    marca: una(h => h === 'marca temporal') || 1,
    puntuacion: una(h => h === 'puntuacion'),
    sucursal: una(h => h.indexOf('sucursal') >= 0),
    evaluado: viva(todas(h => h.indexOf('nombre del evaluado') >= 0)),
    turno: viva(todas(h => h.indexOf('turno') >= 0)),
    rol: viva(todas(h => h === 'rol' || h.indexOf('rol ') === 0 || h.indexOf('selecciona el rol') === 0)),
    higiene: una(h => h.indexOf('higiene de manos') >= 0),
    accesorios: una(h => h === 'accesorios'),
    limpiezaUniforme: una(h => h.indexOf('limpieza y estado del uniforme') >= 0),
    uniforme: una(h => h === 'uniforme'),
    calzado: una(h => h === 'calzado'),
    gafete: una(h => h === 'gafete'),
    motivoGafete: una(h => h.indexOf('motivo de inasistencia') >= 0),
    tipoReporte: una(h => h.indexOf('tipo de reporte') >= 0),
    explica: una(h => h.indexOf('explica incidencia') >= 0),
    yaReportado: una(h => h.indexOf('ya lo habia reportado') >= 0),
    prenda: una(h => h.indexOf('tipo solicitad') >= 0),
    cantidad: una(h => h.indexOf('cantidad solicitada') >= 0),
    foto: una(h => h.indexOf('fotograf') >= 0),
    mes: una(h => h === 'mes'),
    origen: una(h => h === claveWeb_(CAMINATA_WEB.COL_ORIGEN)),
    id: una(h => h === claveWeb_(CAMINATA_WEB.COL_ID)),
  };

  // Peinado: en la OFICIAL son dos preguntas con el mismo título; la de Estiramiento es la que
  // trae "recogido". En los archivos por año tiene su propio encabezado.
  const peinados = todas(h => h === 'peinado');
  const recogido = una(h => h.indexOf('peinado recogido') === 0) ||
    peinados.find(c => datos.some(f => claveWeb_(f[c - 1]).indexOf('recogido') >= 0));
  col.peinadoRecogido = recogido || (peinados.length > 1 ? peinados[1] : 0);
  col.peinado = peinados.find(c => c !== col.peinadoRecogido) || 0;

  // Embajador: una pregunta "Selecciona tu nombre" por sucursal. Se asigna cada columna a la
  // sucursal con la que más se ha usado.
  col.embajador = {};
  const colsEmb = todas(h => h.indexOf('selecciona tu nombre') >= 0);
  colsEmb.forEach(c => {
    const cuenta = {};
    datos.forEach(f => {
      if (String(f[c - 1]).trim() === '') return;
      const s = CAMINATA_WEB.SUCURSALES.find(x => claveWeb_(x) === claveWeb_(f[col.sucursal - 1]));
      if (s) cuenta[s] = (cuenta[s] || 0) + 1;
    });
    const s = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0];
    if (s && (!col.embajador[s] || usos(c) > usos(col.embajador[s]))) col.embajador[s] = c;
  });
  // Una sola columna (archivos por año): es la de todas las sucursales.
  if (colsEmb.length === 1) CAMINATA_WEB.SUCURSALES.forEach(s => { col.embajador[s] = colsEmb[0]; });

  // Columnas propias al final (se crean una sola vez)
  let siguiente = ultimaCol + 1;
  if (soloLeer) { /* probarCaminataWeb: no crea columnas */ }
  else if (!col.origen) { hoja.getRange(1, siguiente).setValue(CAMINATA_WEB.COL_ORIGEN); col.origen = siguiente++; }
  if (!soloLeer && !col.id) { hoja.getRange(1, siguiente).setValue(CAMINATA_WEB.COL_ID); col.id = siguiente++; }

  ['sucursal', 'evaluado', 'turno', 'rol', 'higiene', 'gafete'].forEach(k => {
    if (!col[k]) throw new Error('No encontré la columna de "' + k + '" en "' + hoja.getName() + '".');
  });
  return col;
}

// ─────────────────────────────── ESCRITURA ───────────────────────────────
/** Primera fila vacía después de la última que tenga marca temporal o sucursal. */
function siguienteFila_(hoja, col) {
  const ultima = hoja.getLastRow();
  if (ultima < 2) return 2;
  const n = ultima - 1;
  const a = hoja.getRange(2, col.marca, n, 1).getValues();
  const s = hoja.getRange(2, col.sucursal, n, 1).getValues();
  const ev = hoja.getRange(2, col.evaluado, n, 1).getValues();
  for (let i = n - 1; i >= 0; i--) {
    if (a[i][0] !== '' || s[i][0] !== '' || ev[i][0] !== '') return i + 3;
  }
  return 2;
}

function escribirFila_(hoja, col, fila, r, ss) {
  const ahora = new Date();
  const valores = {};
  const poner = (c, v) => { if (c && v !== '' && v !== null && v !== undefined) valores[c] = v; };
  poner(col.marca, ahora);
  if (isFinite(r.puntuacion)) poner(col.puntuacion, r.puntuacion);
  poner(col.sucursal, r.sucursal);
  poner(col.embajador[r.sucursal], r.embajador);
  poner(col.evaluado, r.evaluado);
  poner(col.turno, r.turno);
  poner(col.rol, r.rol);
  poner(col.higiene, r.higiene);
  poner(col.peinado, r.peinado);
  poner(col.peinadoRecogido, r.peinadoRecogido);
  poner(col.accesorios, r.accesorios);
  poner(col.limpiezaUniforme, r.limpiezaUniforme);
  poner(col.uniforme, r.uniforme);
  poner(col.calzado, r.calzado);
  poner(col.gafete, r.gafete);
  poner(col.motivoGafete, r.motivoGafete);
  poner(col.tipoReporte, r.tipoReporte);
  poner(col.explica, r.explica);
  poner(col.yaReportado, r.yaReportado);
  poner(col.prenda, r.prenda);
  poner(col.cantidad, r.cantidad);
  poner(col.foto, r.fotoUrl);
  poner(col.origen, CAMINATA_WEB.ORIGEN);
  poner(col.id, r.id);

  // Evita que un texto que empiece con = + - @ se interprete como fórmula
  Object.keys(valores).forEach(c => {
    const v = valores[c];
    if (typeof v === 'string' && /^[=+\-@]/.test(v)) valores[c] = "'" + v;
  });

  const ancho = Math.max.apply(null, Object.keys(valores).map(Number).concat([col.mes || 0]));
  const filaValores = [];
  for (let c = 1; c <= ancho; c++) filaValores.push(valores[c] === undefined ? '' : valores[c]);

  // MES: si la columna es una fórmula que se llena sola (ARRAYFORMULA en el encabezado) no se toca;
  // si cada fila tiene su fórmula, se copia la de la fila de arriba; si es un número, se escribe.
  let mesFormula = '';
  if (col.mes) {
    const encMes = hoja.getRange(1, col.mes).getFormula();
    // Se imita la fila más reciente que tenga MES: si ahí es fórmula se copia, si es número se escribe.
    let arriba = '';
    if (fila > 2) {
      const desde = Math.max(2, fila - 50);
      const rg = hoja.getRange(desde, col.mes, fila - desde, 1);
      const fs = rg.getFormulasR1C1(), vs = rg.getValues();
      for (let i = fs.length - 1; i >= 0; i--) {
        if (fs[i][0]) { arriba = fs[i][0]; break; }
        if (vs[i][0] !== '') break;
      }
    }
    if (encMes) filaValores[col.mes - 1] = undefined;
    else if (arriba) { mesFormula = arriba; filaValores[col.mes - 1] = undefined; }
    else filaValores[col.mes - 1] = Number(Utilities.formatDate(ahora, ss.getSpreadsheetTimeZone() || CAMINATA_WEB.ZONA_HORARIA, 'M'));
  }

  // Se escribe por tramos para no pisar la celda de MES cuando es fórmula
  let inicio = 0;
  while (inicio < filaValores.length) {
    if (filaValores[inicio] === undefined) { inicio++; continue; }
    let fin = inicio;
    while (fin + 1 < filaValores.length && filaValores[fin + 1] !== undefined) fin++;
    const tramo = filaValores.slice(inicio, fin + 1);
    if (tramo.some(v => v !== '')) hoja.getRange(fila, inicio + 1, 1, tramo.length).setValues([tramo]);
    inicio = fin + 1;
  }
  if (mesFormula) hoja.getRange(fila, col.mes).setFormulaR1C1(mesFormula);
  if (valores[col.origen] && col.origen > ancho) hoja.getRange(fila, col.origen).setValue(valores[col.origen]);
  if (valores[col.id] && col.id > ancho) hoja.getRange(fila, col.id).setValue(valores[col.id]);
  // Misma presentación de fecha que el Form
  hoja.getRange(fila, col.marca).setNumberFormat('dd/MM/yyyy HH:mm:ss');
}

/** ¿Ya se guardó este envío? (el teléfono puede reintentar si la red falla) */
function yaGuardada_(hoja, col, id) {
  const ultima = hoja.getLastRow();
  if (ultima < 2 || !col.id) return false;
  const desde = Math.max(2, ultima - 499);
  return hoja.getRange(desde, col.id, ultima - desde + 1, 1).getDisplayValues().some(f => f[0] === id);
}

function guardarFoto_(foto, r) {
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(String(foto.datos || ''));
  if (!m) return '';
  const bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > CAMINATA_WEB.FOTO_MAX_BYTES) throw new Error('La foto es demasiado grande.');
  const carpetas = DriveApp.getFoldersByName(CAMINATA_WEB.CARPETA_FOTOS);
  const carpeta = carpetas.hasNext() ? carpetas.next() : DriveApp.createFolder(CAMINATA_WEB.CARPETA_FOTOS);
  const fecha = Utilities.formatDate(new Date(), CAMINATA_WEB.ZONA_HORARIA, 'yyyy-MM-dd HHmm');
  const ext = m[1].split('/')[1].replace('jpeg', 'jpg');
  const nombre = fecha + ' · ' + r.sucursal + ' · ' + r.evaluado + '.' + ext;
  const archivo = carpeta.createFile(Utilities.newBlob(bytes, m[1], nombre));
  return 'https://drive.google.com/open?id=' + archivo.getId();
}

// ─────────────────────────────── EMBAJADORES ───────────────────────────────
/** { "Naciones Unidas": [nombres…], … } desde la pestaña "Embajadores"; null si no existe. */
function leerEmbajadores_(ss) {
  const h = buscarHoja_(ss, CAMINATA_WEB.HOJA_EMBAJADORES);
  if (!h || h.getLastRow() < 1 || h.getLastColumn() < 1) return null;
  const datos = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getDisplayValues();
  const res = {};
  CAMINATA_WEB.SUCURSALES.forEach(s => { res[s] = []; });
  datos[0].forEach((enc, c) => {
    const s = CAMINATA_WEB.SUCURSALES.find(x => claveWeb_(x) === claveWeb_(enc));
    if (!s) return;
    const vistos = {};
    res[s].forEach(n => { vistos[claveWeb_(n)] = true; });
    for (let f = 1; f < datos.length; f++) {
      const n = String(datos[f][c] || '').replace(/\s+/g, ' ').trim();
      if (!n || vistos[claveWeb_(n)]) continue;
      vistos[claveWeb_(n)] = true;
      res[s].push(n);
    }
  });
  Object.keys(res).forEach(s => res[s].sort((a, b) => a.localeCompare(b, 'es')));
  return res;
}

// ─────────────────────────────── UTILIDADES ───────────────────────────────
function buscarHoja_(ss, nombre) {
  const objetivo = claveWeb_(nombre);
  return ss.getSheets().find(h => claveWeb_(h.getName()) === objetivo) || null;
}
function claveWeb_(v) {
  return String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}
function columnaLetra_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
function jsonWeb_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
