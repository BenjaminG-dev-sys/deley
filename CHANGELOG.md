# Historial de cambios

Aquí se anota lo que nota quien usa DeLey, no cada commit. Las versiones siguen lo descrito en [GOVERNANCE.md](GOVERNANCE.md#versiones).

## Sin publicar

Primera versión pública (1.0.0).

- Corregido: una nota de crédito ya no puede acreditar otra vez ítems que otra nota anterior acreditó (antes solo se controlaba el total de la factura).

- Facturas y notas de crédito electrónicas, firmadas y enviadas al SRI, con reintentos.
- Marca propia de cada negocio en la app, el PDF y el correo.
- Varios negocios y usuarios en una instalación.
- API `/api/v1` para facturar desde otros sistemas.
- Guía de inicio de seis pasos, desde la marca del negocio hasta el paso a producción, con una factura de prueba de un clic.
- Al pasar a producción, las facturas de prueba dejan de sumar en el panel y no admiten notas de crédito.
- Demo con un negocio ficticio y un SRI simulado.
