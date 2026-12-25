const { r2, r6, limpiar } = require('./util');
const { tarifaPorCodigo } = require('./catalogos');

function calcular(itemsEntrada) {
  const items = (itemsEntrada || [])
    .filter(i => limpiar(i.descripcion) && Number(i.cantidad) > 0)
    .map(i => {
      const t = tarifaPorCodigo(i.iva ?? '4');
      const cantidad = r6(i.cantidad);
      const precio = r6(i.precio);
      const bruto = r2(cantidad * precio);
      const descuento = Math.min(r2(i.descuento || 0), bruto);
      const base = r2(bruto - descuento);
      const ivaValor = r2(base * t.tarifa / 100);
      return {
        codigo: limpiar(i.codigo, 25) || 'S/C',
        codigoAux: limpiar(i.codigoAux, 25),
        descripcion: limpiar(i.descripcion, 300),
        unidad: limpiar(i.unidad, 50),
        detalle: limpiar(i.detalle, 300),
        cantidad, precio, descuento, base,
        iva: t.codigo, tarifa: t.tarifa, ivaNombre: t.nombre, ivaValor
      };
    });

  const grupos = {};
  for (const it of items) {
    const g = grupos[it.iva] || (grupos[it.iva] = { codigo: '2', codigoPorcentaje: it.iva, tarifa: it.tarifa, base: 0, valor: 0 });
    g.base = r2(g.base + it.base);
  }
  const impuestos = Object.values(grupos).map(g => ({ ...g, valor: r2(g.base * g.tarifa / 100) }));

  const baseDe = c => r2(items.filter(i => i.iva === c).reduce((s, i) => s + i.base, 0));
  const subtotal = r2(items.reduce((s, i) => s + i.base, 0));
  const descuento = r2(items.reduce((s, i) => s + i.descuento, 0));
  const iva = r2(impuestos.reduce((s, g) => s + g.valor, 0));

  return {
    items,
    impuestos,
    totales: {
      subtotal15: baseDe('4'),
      subtotal5: baseDe('5'),
      subtotal8: baseDe('8'),
      subtotal0: baseDe('0'),
      noObjeto: baseDe('6'),
      exento: baseDe('7'),
      subtotal,
      descuento,
      iva15: r2(impuestos.filter(g => g.codigoPorcentaje === '4').reduce((s, g) => s + g.valor, 0)),
      iva5: r2(impuestos.filter(g => g.codigoPorcentaje === '5').reduce((s, g) => s + g.valor, 0)),
      iva8: r2(impuestos.filter(g => g.codigoPorcentaje === '8').reduce((s, g) => s + g.valor, 0)),
      iva,
      total: r2(subtotal + iva)
    }
  };
}

module.exports = { calcular };
