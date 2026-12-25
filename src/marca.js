// Aquí conviven dos marcas que no se mezclan:
//  1. PROYECTO: la identidad de DeLey. Es fija y se ve en el login y en el menú.
//  2. La marca de cada negocio (nombre, logo y 2 colores). Se configura en la app, vive en
//     data/ y es la única que aparece en las facturas y en los correos.
const PROYECTO = Object.freeze({
  slug: 'deley',
  nombre: 'DeLey',
  producto: 'Facturación electrónica para el SRI',
  colores: {
    tinta: '#0B5D4B',
    copia: '#F4C430',
    sobreCopia: '#1D1A12'
  }
});

// Colores del PDF y del correo cuando el negocio aún no eligió los suyos.
// Son neutros a propósito: una factura nunca lleva los colores de DeLey.
const NEUTRO = { primario: '#334155', acento: '#94A3B8' };

const HEX = /^#[0-9a-f]{6}$/i;
const SUPERFICIE = '#FFFFFF';
const SUPERFICIE_APP = '#E2E9E6'; // --surface-3 de styles.css: el fondo más oscuro con texto encima
const NEGRO = '#000000';

const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
const aHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const mezclar = (a, b, t) => { const x = rgb(a), y = rgb(b); return aHex(x.map((v, i) => v + (y[i] - v) * t)); };

function luminancia(hex) {
  const c = rgb(hex).map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Texto blanco o casi negro, el que mejor se lea sobre el color.
function textoSobre(hex) {
  return contraste('#FFFFFF', hex) >= contraste('#14181E', hex) ? '#FFFFFF' : '#14181E';
}

// Oscurece el color lo justo para alcanzar el contraste pedido sobre el fondo (WCAG).
function asegurarContraste(color, minimo, fondo = SUPERFICIE) {
  for (let t = 0; t <= 1.0001; t += 0.04) {
    const c = mezclar(color, NEGRO, t);
    if (contraste(c, fondo) >= minimo) return c;
  }
  return NEGRO;
}

// --brand es el color tal cual, para rellenos; --primary es el mismo color apto para textos y líneas.
const variables = ({ relleno, texto, acento }) => ({
  '--brand': relleno,
  '--brand-strong': mezclar(relleno, NEGRO, 0.14),
  '--on-brand': textoSobre(relleno),
  '--primary': texto,
  '--accent': acento
});

// De los 2 colores del negocio salen todos los tonos de la app, el PDF y el correo.
// El relleno respeta el color elegido (solo se corrige si es casi blanco); el texto se oscurece si hace falta.
function tonos(color, fondo) {
  return { relleno: asegurarContraste(color, 1.3), texto: asegurarContraste(color, 4.5, fondo) };
}

function derivarPaleta(colores) {
  const valido = c => (HEX.test(c || '') ? c.toUpperCase() : '');
  const propio = valido(colores?.primario);
  const acento = valido(colores?.acento);
  const app = tonos(propio || PROYECTO.colores.tinta, SUPERFICIE_APP);
  const doc = tonos(propio || NEUTRO.primario);
  return {
    ui: variables({ ...app, acento: acento || (propio ? app.relleno : PROYECTO.colores.copia) }),
    documento: { ...doc, sobreRelleno: textoSobre(doc.relleno), acento: acento || (propio ? doc.relleno : NEUTRO.acento) }
  };
}

function temaCss() {
  const c = PROYECTO.colores;
  const v = { ...variables({ relleno: c.tinta, texto: c.tinta, acento: c.copia }), '--copia': c.copia, '--sobre-copia': c.sobreCopia };
  return `:root {\n${Object.entries(v).map(([k, x]) => `  ${k}: ${x};`).join('\n')}\n}\n`;
}

module.exports = { PROYECTO, HEX, derivarPaleta, textoSobre, contraste, temaCss };
