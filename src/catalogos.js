const TARIFAS_IVA = [
  { codigo: '4', tarifa: 15, nombre: 'IVA 15%' },
  { codigo: '0', tarifa: 0, nombre: 'IVA 0%' },
  { codigo: '5', tarifa: 5, nombre: 'IVA 5%' },
  { codigo: '8', tarifa: 8, nombre: 'IVA diferenciado 8%' },
  { codigo: '6', tarifa: 0, nombre: 'No objeto de IVA' },
  { codigo: '7', tarifa: 0, nombre: 'Exento de IVA' }
];

const FORMAS_PAGO = [
  { codigo: '01', nombre: 'Sin utilización del sistema financiero (efectivo)' },
  { codigo: '20', nombre: 'Otros con utilización del sistema financiero (transferencia)' },
  { codigo: '19', nombre: 'Tarjeta de crédito' },
  { codigo: '16', nombre: 'Tarjeta de débito' },
  { codigo: '17', nombre: 'Dinero electrónico' },
  { codigo: '18', nombre: 'Tarjeta prepago' },
  { codigo: '15', nombre: 'Compensación de deudas' },
  { codigo: '21', nombre: 'Endoso de títulos' }
];

const TIPOS_ID = [
  { codigo: '04', nombre: 'RUC' },
  { codigo: '05', nombre: 'Cédula' },
  { codigo: '06', nombre: 'Pasaporte' },
  { codigo: '07', nombre: 'Consumidor final' },
  { codigo: '08', nombre: 'Identificación del exterior' }
];

const TIPOS_DOC = {
  '01': 'FACTURA',
  '04': 'NOTA DE CRÉDITO'
};

const RIMPE = [
  '',
  'CONTRIBUYENTE RÉGIMEN RIMPE',
  'CONTRIBUYENTE NEGOCIO POPULAR - RÉGIMEN RIMPE'
];

const LIMITE_CONSUMIDOR_FINAL = 50;

const ENDPOINTS = {
  '1': {
    recepcion: 'https://celcer.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline',
    autorizacion: 'https://celcer.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline'
  },
  '2': {
    recepcion: 'https://cel.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline',
    autorizacion: 'https://cel.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline'
  }
};

function tarifaPorCodigo(codigo) {
  return TARIFAS_IVA.find(t => t.codigo === String(codigo)) || TARIFAS_IVA[0];
}

module.exports = { TARIFAS_IVA, FORMAS_PAGO, TIPOS_ID, TIPOS_DOC, RIMPE, LIMITE_CONSUMIDOR_FINAL, ENDPOINTS, tarifaPorCodigo };
