/**
 * Maquinaria CECASA — Backend Web App en Google Apps Script
 * Conectividad con Google Sheets 1:1 compatible con AppSheet y Ecosistema CECASA v1.3.0.
 *
 * Propiedades del Script requeridas:
 *   - API_TOKEN: Token secreto compartido con el frontend (VITE_API_TOKEN)
 */

var PROTECTED_SHEETS = [
  'Registros',
  'Dashboard',
  'Reportes',
  'Reportes_Epeciales',
];

var SHEET_CONFIG = {
  Unidades: {
    key: 'unidades',
    idCol: 'ID_Unidad',
    dateCols: ['Fecha'],
    boolCols: ['Activo'],
    numCols: ['Valor_Adquisicion', 'Km_Inicial', 'Km_Actual', 'Valor_Mercado', 'Presupuesto'],
  },
  Choferes: {
    key: 'choferes',
    idCol: 'ID_Chofer',
    dateCols: ['Fecha_Nacimiento', 'Fecha_Licencia'],
    boolCols: [],
    numCols: [],
  },
  Bidones: {
    key: 'bidones',
    idCol: 'ID_Bidon',
    dateCols: [],
    boolCols: [],
    numCols: [],
  },
  Seguros: {
    key: 'seguros',
    idCol: 'ID_Seguro',
    dateCols: ['Fecha_Pago', 'Vigencia'],
    boolCols: [],
    numCols: ['Costo'],
  },
  Registros_Combustible: {
    key: 'registrosCombustible',
    idCol: 'ID_Registro',
    dateCols: ['Fecha'],
    boolCols: [],
    numCols: ['Litros', 'Precio', 'Km_Actual', 'Km_Anterior'],
  },
  Registros_Bidones: {
    key: 'registrosBidones',
    idCol: 'ID_Registro',
    dateCols: ['Fecha'],
    boolCols: [],
    numCols: ['Litros', 'Precio'],
  },
  Registros_Gastos: {
    key: 'registrosGastos',
    idCol: 'ID_Registro',
    dateCols: ['Fecha'],
    boolCols: [],
    numCols: ['Importe'],
  },
  Registros_Mantenimiento: {
    key: 'registrosMantenimiento',
    idCol: 'ID_Registro',
    dateCols: ['Fecha'],
    boolCols: [],
    numCols: ['Km_Actual'],
  },
  CAT_USUARIOS: {
    key: 'usuarios',
    idCol: 'ID_USUARIO',
    dateCols: [],
    boolCols: ['ACTIVO', 'ES_JEFE_AREA'],
    numCols: [],
  },
};

var CAT_USUARIOS_HEADERS = [
  'ID_USUARIO',
  'NOMBRE_COMPLETO',
  'EMAIL',
  'ROL',
  'ACTIVO',
  'PIN_ACCESO',
  'AREA',
  'ES_JEFE_AREA',
];

var SEED_USERS = [
  {
    ID_USUARIO: 'USR-001',
    NOMBRE_COMPLETO: 'Ing. Felipe Rivera',
    EMAIL: 'frivera@equipocecasa.com',
    ROL: 'Dirección de Proyectos',
    ACTIVO: true,
    PIN_ACCESO: '1234',
    AREA: 'Proyectos',
    ES_JEFE_AREA: true,
  },
  {
    ID_USUARIO: 'USR-002',
    NOMBRE_COMPLETO: 'C.P. Julio Ceballos',
    EMAIL: 'jceballos@equipocecasa.com',
    ROL: 'Dirección General',
    ACTIVO: true,
    PIN_ACCESO: '2026',
    AREA: 'Administración',
    ES_JEFE_AREA: true,
  },
  {
    ID_USUARIO: 'USR-003',
    NOMBRE_COMPLETO: 'Flavio',
    EMAIL: 'flavio@equipocecasa.com',
    ROL: 'Jefe Administrativo',
    ACTIVO: true,
    PIN_ACCESO: '3333',
    AREA: 'Administración',
    ES_JEFE_AREA: true,
  },
  {
    ID_USUARIO: 'USR-004',
    NOMBRE_COMPLETO: 'Diego',
    EMAIL: 'diego@equipocecasa.com',
    ROL: 'Encargado de Flotilla',
    ACTIVO: true,
    PIN_ACCESO: '4321',
    AREA: 'Maquinaria',
    ES_JEFE_AREA: false,
  },
];

var DRIVE_ROOT_FOLDER_NAME = 'Maquinaria_CECASA_Archivos';

var ALLOWED_UPLOAD_CATEGORIES = [
  'Facturas_Unidades',
  'Polizas',
  'Licencias',
  'Comprobantes_Gastos',
  'Facturas_Mantenimiento',
];

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var token = params.token || '';
    if (!validateToken_(token)) {
      return jsonResponse_({ ok: false, error: 'No autorizado: API_TOKEN inválido o no configurado.' });
    }

    var action = String(params.action || 'getAll').trim();
    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        status: 'ready',
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'getAll') {
      var data = readAllSheets_();
      return jsonResponse_({
        ok: true,
        data: data,
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse_({ ok: false, error: 'Acción GET no soportada: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  try {
    var payload = parseJsonBody_(e);
    var queryToken = (e && e.parameter && e.parameter.token) ? String(e.parameter.token) : '';
    var token = payload.token ? String(payload.token) : queryToken;

    if (!validateToken_(token)) {
      return jsonResponse_({ ok: false, error: 'No autorizado: API_TOKEN inválido o no configurado.' });
    }

    var action = String(payload.action || '').trim();
    if (action === 'getAll') {
      return jsonResponse_({
        ok: true,
        data: readAllSheets_(),
        timestamp: new Date().toISOString(),
      });
    }

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonResponse_({ ok: false, error: 'Servidor ocupado procesando otro cambio. Intenta de nuevo.' });
    }

    try {
      if (action === 'ensureUsersSheet') {
        var ensureResult = ensureUsersSheet_();
        return jsonResponse_(ensureResult);
      }

      if (action === 'uploadFile') {
        var uploadResult = uploadFileToDrive_(payload);
        return jsonResponse_(uploadResult);
      }

      var sheetName = String(payload.sheet || '').trim();
      assertWritableSheet_(sheetName);

      if (action === 'create') {
        var created = createRecord_(sheetName, payload.record || {});
        return jsonResponse_({ ok: true, record: created });
      }

      if (action === 'update') {
        var updated = updateRecord_(sheetName, payload.record || {});
        return jsonResponse_({ ok: true, record: updated });
      }

      if (action === 'delete') {
        var deleted = deleteRecord_(sheetName, payload.id);
        return jsonResponse_(deleted);
      }

      return jsonResponse_({ ok: false, error: 'Acción POST no soportada: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function validateToken_(providedToken) {
  var expectedToken = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!expectedToken || String(expectedToken).trim() === '') {
    return false;
  }
  return String(providedToken || '').trim() === String(expectedToken).trim();
}

function parseJsonBody_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return {};
  }
  var parsed = JSON.parse(e.postData.contents);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('El cuerpo JSON debe ser un objeto válido.');
  }
  return parsed;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function assertWritableSheet_(sheetName) {
  if (!sheetName) {
    throw new Error('Se requiere el nombre de la pestaña (sheet).');
  }
  if (PROTECTED_SHEETS.indexOf(sheetName) !== -1) {
    throw new Error('Acceso denegado: la pestaña "' + sheetName + '" contiene fórmulas protegidas y es intocable.');
  }
  if (!Object.prototype.hasOwnProperty.call(SHEET_CONFIG, sheetName)) {
    throw new Error('Pestaña no autorizada en el esquema productivo: "' + sheetName + '".');
  }
}

function readAllSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var result = {};
  var sheetNames = Object.keys(SHEET_CONFIG);

  for (var i = 0; i < sheetNames.length; i++) {
    var sheetName = sheetNames[i];
    if (PROTECTED_SHEETS.indexOf(sheetName) !== -1) {
      continue;
    }
    var config = SHEET_CONFIG[sheetName];
    var sheet = ss.getSheetByName(sheetName);

    if (sheetName === 'CAT_USUARIOS') {
      if (!sheet) {
        result[config.key] = cloneSeedUsers_();
        continue;
      }
      var userRows = readSheetRows_(sheet, config);
      result[config.key] = userRows.length > 0 ? userRows : cloneSeedUsers_();
      continue;
    }

    if (!sheet) {
      throw new Error('No se encontró la pestaña requerida "' + sheetName + '" en el libro.');
    }
    result[config.key] = readSheetRows_(sheet, config);
  }

  return result;
}

function readSheetRows_(sheet, config) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) {
    return [];
  }

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function (h) {
    return String(h || '').trim();
  });

  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var rowValues = values[r];
    if (isEmptyRow_(rowValues)) {
      continue;
    }

    var record = {};
    for (var c = 0; c < headers.length; c++) {
      var header = headers[c];
      if (!header) {
        continue;
      }
      record[header] = normalizeCellReadValue_(header, rowValues[c], config);
    }

    var idVal = String(record[config.idCol] || '').trim();
    if (!idVal) {
      continue;
    }
    record[config.idCol] = idVal;
    rows.push(record);
  }

  return rows;
}

function createRecord_(sheetName, rawRecord) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('No existe la pestaña "' + sheetName + '".');
  }

  var config = SHEET_CONFIG[sheetName];
  var headers = getSheetHeaders_(sheet);
  var record = copyObject_(rawRecord);

  var currentId = String(record[config.idCol] || '').trim();
  record[config.idCol] = currentId || generateHexId_();

  if (sheetName === 'Registros_Combustible') {
    applyFuelOdometerParity_(ss, record);
  }

  var rowToAppend = [];
  for (var c = 0; c < headers.length; c++) {
    var header = headers[c];
    if (!header) {
      rowToAppend.push('');
      continue;
    }
    var hasVal = Object.prototype.hasOwnProperty.call(record, header);
    rowToAppend.push(hasVal ? formatCellWriteValue_(header, record[header], config) : '');
  }

  sheet.appendRow(rowToAppend);

  var normalized = {};
  for (var i = 0; i < headers.length; i++) {
    var h = headers[i];
    if (!h) {
      continue;
    }
    normalized[h] = normalizeCellReadValue_(h, Object.prototype.hasOwnProperty.call(record, h) ? record[h] : '', config);
  }
  return normalized;
}

function updateRecord_(sheetName, rawRecord) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('No existe la pestaña "' + sheetName + '".');
  }

  var config = SHEET_CONFIG[sheetName];
  var targetId = String(rawRecord[config.idCol] || '').trim();
  if (!targetId) {
    throw new Error('Falta el identificador "' + config.idCol + '" para actualizar.');
  }

  var headers = getSheetHeaders_(sheet);
  var idColIndex = headers.indexOf(config.idCol);
  if (idColIndex === -1) {
    throw new Error('No se encontró la columna "' + config.idCol + '" en "' + sheetName + '".');
  }

  var rowNumber = findRowById_(sheet, idColIndex + 1, targetId);
  if (rowNumber === -1) {
    throw new Error('No se encontró el registro "' + targetId + '" en "' + sheetName + '".');
  }

  var existingValues = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  var formulas = sheet.getRange(rowNumber, 1, 1, headers.length).getFormulas()[0];

  for (var c = 0; c < headers.length; c++) {
    var header = headers[c];
    if (!header || header === config.idCol) {
      continue;
    }
    // PROTECCIÓN CRÍTICA DE FÓRMULAS: jamás sobrescribir celdas con fórmula.
    if (formulas[c] && String(formulas[c]).trim() !== '') {
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(rawRecord, header)) {
      continue;
    }
    var writeVal = formatCellWriteValue_(header, rawRecord[header], config);
    sheet.getRange(rowNumber, c + 1).setValue(writeVal);
    existingValues[c] = writeVal;
  }

  if (sheetName === 'Registros_Combustible') {
    var unitId = String(rawRecord.ID_Unidad || existingValues[headers.indexOf('ID_Unidad')] || '').trim();
    var kmActual = parseNumber_(rawRecord.Km_Actual !== undefined ? rawRecord.Km_Actual : existingValues[headers.indexOf('Km_Actual')]);
    if (unitId && kmActual > 0) {
      advanceUnitKmActual_(ss, unitId, kmActual);
    }
  }

  var updatedValues = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  var normalized = {};
  for (var i = 0; i < headers.length; i++) {
    var h = headers[i];
    if (!h) {
      continue;
    }
    normalized[h] = normalizeCellReadValue_(h, updatedValues[i], config);
  }
  return normalized;
}

function deleteRecord_(sheetName, idValue) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('No existe la pestaña "' + sheetName + '".');
  }

  var config = SHEET_CONFIG[sheetName];
  var targetId = String(idValue || '').trim();
  if (!targetId) {
    throw new Error('Se requiere un ID válido para eliminar.');
  }

  var headers = getSheetHeaders_(sheet);
  var idColIndex = headers.indexOf(config.idCol);
  if (idColIndex === -1) {
    throw new Error('No se encontró la columna "' + config.idCol + '" en "' + sheetName + '".');
  }

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { ok: true, found: false, deletedCount: 0 };
  }

  var idColumnValues = sheet.getRange(2, idColIndex + 1, lastRow - 1, 1).getValues();
  var rowsToDelete = [];
  for (var i = 0; i < idColumnValues.length; i++) {
    if (String(idColumnValues[i][0] || '').trim() === targetId) {
      rowsToDelete.push(i + 2);
    }
  }

  for (var j = rowsToDelete.length - 1; j >= 0; j--) {
    sheet.deleteRow(rowsToDelete[j]);
  }

  return {
    ok: true,
    found: rowsToDelete.length > 0,
    deletedCount: rowsToDelete.length,
  };
}

function ensureUsersSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('CAT_USUARIOS');
  if (sheet) {
    return { ok: true, created: false, message: 'CAT_USUARIOS ya existe en el libro.' };
  }

  sheet = ss.insertSheet('CAT_USUARIOS');
  sheet.appendRow(CAT_USUARIOS_HEADERS);
  for (var i = 0; i < SEED_USERS.length; i++) {
    var usr = SEED_USERS[i];
    sheet.appendRow([
      usr.ID_USUARIO,
      usr.NOMBRE_COMPLETO,
      usr.EMAIL,
      usr.ROL,
      usr.ACTIVO,
      usr.PIN_ACCESO,
      usr.AREA,
      usr.ES_JEFE_AREA,
    ]);
  }
  sheet.getRange(1, 1, 1, CAT_USUARIOS_HEADERS.length).setFontWeight('bold');
  return { ok: true, created: true, message: 'CAT_USUARIOS creada con los 4 perfiles base.' };
}

function getOrCreateFolder_(parentFolder, folderName) {
  var existing = parentFolder.getFoldersByName(folderName);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(folderName);
}

function uploadFileToDrive_(payload) {
  var rawFileName = String(payload.fileName || '').trim();
  var mimeType = String(payload.mimeType || '').trim();
  var base64Data = String(payload.base64Data || '').trim();
  var category = String(payload.category || '').trim();

  if (!rawFileName) {
    throw new Error('Falta el nombre del archivo (fileName).');
  }
  if (!mimeType) {
    throw new Error('Falta el tipo MIME del archivo (mimeType).');
  }
  if (!base64Data) {
    throw new Error('Falta el contenido base64 del archivo (base64Data).');
  }
  if (ALLOWED_UPLOAD_CATEGORIES.indexOf(category) === -1) {
    throw new Error('Categoría de archivo no permitida: "' + category + '".');
  }

  var cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/i, '');
  var decodedBytes = Utilities.base64Decode(cleanBase64);
  var safeName = rawFileName.replace(/[\\/:*?"<>|]/g, '_');
  var blob = Utilities.newBlob(decodedBytes, mimeType, safeName);

  var rootDriveFolder = getOrCreateFolder_(DriveApp.getRootFolder(), DRIVE_ROOT_FOLDER_NAME);
  var categoryFolder = getOrCreateFolder_(rootDriveFolder, category);
  var file = categoryFolder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (_) {}
  }

  return {
    ok: true,
    fileUrl: file.getUrl(),
    fileId: file.getId(),
    fileName: file.getName(),
  };
}

function applyFuelOdometerParity_(ss, record) {
  var unitId = String(record.ID_Unidad || '').trim();
  if (!unitId) {
    return;
  }

  var unitsSheet = ss.getSheetByName('Unidades');
  if (!unitsSheet) {
    return;
  }

  var headers = getSheetHeaders_(unitsSheet);
  var idIdx = headers.indexOf('ID_Unidad');
  var kmIdx = headers.indexOf('Km_Actual');
  if (idIdx === -1 || kmIdx === -1) {
    return;
  }

  var rowNumber = findRowById_(unitsSheet, idIdx + 1, unitId);
  if (rowNumber === -1) {
    return;
  }

  var currentUnitKm = parseNumber_(unitsSheet.getRange(rowNumber, kmIdx + 1).getValue());
  var incomingKmAnterior = parseNumber_(record.Km_Anterior);
  if (incomingKmAnterior <= 0) {
    record.Km_Anterior = currentUnitKm;
  }

  var incomingKmActual = parseNumber_(record.Km_Actual);
  if (incomingKmActual > currentUnitKm) {
    var formula = unitsSheet.getRange(rowNumber, kmIdx + 1).getFormula();
    if (!formula || String(formula).trim() === '') {
      unitsSheet.getRange(rowNumber, kmIdx + 1).setValue(incomingKmActual);
    }
  }
}

function advanceUnitKmActual_(ss, unitId, newKmActual) {
  var unitsSheet = ss.getSheetByName('Unidades');
  if (!unitsSheet) {
    return;
  }
  var headers = getSheetHeaders_(unitsSheet);
  var idIdx = headers.indexOf('ID_Unidad');
  var kmIdx = headers.indexOf('Km_Actual');
  if (idIdx === -1 || kmIdx === -1) {
    return;
  }
  var rowNumber = findRowById_(unitsSheet, idIdx + 1, unitId);
  if (rowNumber === -1) {
    return;
  }
  var currentUnitKm = parseNumber_(unitsSheet.getRange(rowNumber, kmIdx + 1).getValue());
  if (newKmActual > currentUnitKm) {
    var formula = unitsSheet.getRange(rowNumber, kmIdx + 1).getFormula();
    if (!formula || String(formula).trim() === '') {
      unitsSheet.getRange(rowNumber, kmIdx + 1).setValue(newKmActual);
    }
  }
}

function getSheetHeaders_(sheet) {
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) {
    throw new Error('La pestaña "' + sheet.getName() + '" no tiene encabezados en la fila 1.');
  }
  var row = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  return row.map(function (cell) {
    return String(cell || '').trim();
  });
}

function findRowById_(sheet, idColOneBased, targetId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return -1;
  }
  var values = sheet.getRange(2, idColOneBased, lastRow - 1, 1).getValues();
  var cleanTarget = String(targetId).trim();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === cleanTarget) {
      return i + 2;
    }
  }
  return -1;
}

function isEmptyRow_(rowValues) {
  for (var i = 0; i < rowValues.length; i++) {
    if (String(rowValues[i] || '').trim() !== '') {
      return false;
    }
  }
  return true;
}

function normalizeCellReadValue_(header, value, config) {
  if (config.dateCols.indexOf(header) !== -1) {
    return parseDateToIso_(value);
  }
  if (config.boolCols.indexOf(header) !== -1) {
    return parseBoolean_(value);
  }
  if (config.numCols.indexOf(header) !== -1) {
    return parseNumber_(value);
  }
  if (value === null || value === undefined) {
    return '';
  }
  if (value instanceof Date) {
    return parseDateToIso_(value);
  }
  return String(value).trim();
}

function formatCellWriteValue_(header, value, config) {
  if (config.dateCols.indexOf(header) !== -1) {
    return formatDateForSheet_(value);
  }
  if (config.boolCols.indexOf(header) !== -1) {
    return parseBoolean_(value);
  }
  if (config.numCols.indexOf(header) !== -1) {
    return parseNumber_(value);
  }
  if (value === null || value === undefined) {
    return '';
  }
  return String(value);
}

function generateHexId_() {
  var chars = '0123456789abcdef';
  var out = '';
  for (var i = 0; i < 8; i++) {
    out += chars.charAt(Math.floor(Math.random() * 16));
  }
  return out;
}

function parseDateToIso_(value) {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  if (value instanceof Date && !isNaN(value.getTime())) {
    var tz = Session.getScriptTimeZone() || 'America/Mexico_City';
    return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  }
  var str = String(value).trim();
  if (!str) {
    return '';
  }
  // YYYY-MM-DD o YYYY-MM-DDTHH:mm:ss...
  var isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (isoMatch) {
    return isoMatch[1] + '-' + isoMatch[2] + '-' + isoMatch[3];
  }
  // DD/MM/YYYY o D/M/YYYY
  var dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
  if (dmyMatch) {
    var day = pad2_(Number(dmyMatch[1]));
    var month = pad2_(Number(dmyMatch[2]));
    var year = dmyMatch[3];
    return year + '-' + month + '-' + day;
  }
  var parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    var fallbackTz = Session.getScriptTimeZone() || 'America/Mexico_City';
    return Utilities.formatDate(parsed, fallbackTz, 'yyyy-MM-dd');
  }
  return '';
}

function formatDateForSheet_(value) {
  var iso = parseDateToIso_(value);
  if (!iso) {
    return '';
  }
  var parts = iso.split('-');
  if (parts.length !== 3) {
    return String(value || '');
  }
  return parts[2] + '/' + parts[1] + '/' + parts[0];
}

function parseBoolean_(value) {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  var s = String(value || '').trim().toLowerCase();
  if (s === 'true' || s === 'sí' || s === 'si' || s === '1' || s === 'activo' || s === 'yes') {
    return true;
  }
  if (s === 'false' || s === 'no' || s === '0' || s === '' || s === 'inactivo') {
    return false;
  }
  return Boolean(value);
}

function parseNumber_(value) {
  if (typeof value === 'number') {
    return isFinite(value) ? value : 0;
  }
  var cleaned = String(value || '').replace(/[$,\s]/g, '');
  if (!cleaned) {
    return 0;
  }
  var num = Number(cleaned);
  return isFinite(num) ? num : 0;
}

function pad2_(num) {
  return num < 10 ? '0' + num : String(num);
}

function copyObject_(obj) {
  var copy = {};
  if (!obj || typeof obj !== 'object') {
    return copy;
  }
  var keys = Object.keys(obj);
  for (var i = 0; i < keys.length; i++) {
    copy[keys[i]] = obj[keys[i]];
  }
  return copy;
}

function cloneSeedUsers_() {
  var list = [];
  for (var i = 0; i < SEED_USERS.length; i++) {
    list.push(copyObject_(SEED_USERS[i]));
  }
  return list;
}
