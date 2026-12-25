const crypto = require('crypto');

const ZONA = 'America/Guayaquil';

function r2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function r6(n) {
  return Math.round((Number(n) + Number.EPSILON) * 1e6) / 1e6;
}

function f2(n) {
  return r2(n).toFixed(2);
}

function f6(n) {
  return r6(n).toFixed(6);
}

function fq(n) {
  const v = r6(n);
  const s = v.toFixed(6).replace(/0+$/, '');
  const dec = s.split('.')[1] || '';
  return dec.length <= 2 ? v.toFixed(2) : s;
}

function pad(n, len) {
  return String(n).padStart(len, '0');
}

function limpiar(texto, max) {
  let t = String(texto ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (max && t.length > max) t = t.slice(0, max);
  return t;
}

function esc(texto, max) {
  return limpiar(texto, max)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function partesFecha(fecha = new Date()) {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(fecha).reduce((a, x) => (a[x.type] = x.value, a), {});
  return { d: p.day, m: p.month, a: p.year, h: p.hour === '24' ? '00' : p.hour, min: p.minute, s: p.second };
}

function fechaSRI(fecha) {
  const p = partesFecha(fecha);
  return `${p.d}/${p.m}/${p.a}`;
}

function fechaClave(fecha) {
  const p = partesFecha(fecha);
  return `${p.d}${p.m}${p.a}`;
}

function fechaISOlocal(fecha) {
  const p = partesFecha(fecha);
  return `${p.a}-${p.m}-${p.d}`;
}

function fechaHora(fecha) {
  if (!fecha) return '';
  const p = partesFecha(new Date(fecha));
  return `${p.d}/${p.m}/${p.a} ${p.h}:${p.min}:${p.s}`;
}

function validarCedula(ced) {
  if (!/^\d{10}$/.test(ced)) return false;
  const prov = Number(ced.slice(0, 2));
  if (!((prov >= 1 && prov <= 24) || prov === 30)) return false;
  if (Number(ced[2]) > 5) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let v = Number(ced[i]) * (i % 2 === 0 ? 2 : 1);
    if (v > 9) v -= 9;
    suma += v;
  }
  return (10 - (suma % 10)) % 10 === Number(ced[9]);
}

function validarRuc(ruc) {
  if (!/^\d{13}$/.test(ruc)) return false;
  const prov = Number(ruc.slice(0, 2));
  if (!((prov >= 1 && prov <= 24) || prov === 30)) return false;
  return Number(ruc.slice(10)) > 0;
}

function validarIdentificacion(tipo, id) {
  id = String(id || '').trim();
  if (!id) return 'Ingresa la identificación.';
  if (tipo === '04') return validarRuc(id) ? null : 'El RUC debe tener 13 dígitos y terminar en 001 (o el número de establecimiento).';
  if (tipo === '05') return validarCedula(id) ? null : 'La cédula no es válida.';
  if (tipo === '07') return id === '9999999999999' ? null : 'Consumidor final usa 9999999999999.';
  if (tipo === '06' || tipo === '08') return id.length >= 3 && id.length <= 20 ? null : 'Identificación entre 3 y 20 caracteres.';
  return 'Tipo de identificación no válido.';
}

// Error que señala qué dato corregir: la pantalla lo muestra junto a ese campo.
function errorCampo(campo, mensaje) {
  return Object.assign(new Error(mensaje), { campo });
}

function uid() {
  return Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
}

module.exports = {
  r2, r6, f2, f6, fq, pad, limpiar, esc, fechaSRI, fechaClave,
  fechaISOLocal: fechaISOlocal, fechaHora, partesFecha, validarCedula, validarRuc, validarIdentificacion, errorCampo, uid
};
