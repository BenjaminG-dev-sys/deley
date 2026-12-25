# Cómo se mantiene DeLey

DeLey no es de una empresa. Es de quienes lo usan y lo cuidan. Este documento dice quién decide, cómo se llega a decidir y qué pasa si alguien deja de estar.

## Quién hace qué

| Rol | Qué hace | Cómo se llega |
|---|---|---|
| **Usa** | Reporta errores y cuenta qué necesita | Instalándolo |
| **Colabora** | Envía código, documentación, pruebas o revisiones | Con su primer pull request aceptado |
| **Mantiene** | Revisa, acepta cambios, publica versiones y cuida las normas | Por invitación de quienes ya mantienen |

Se invita a mantener a quien ya envió varios cambios buenos, revisa los de otros con criterio y trata bien a la gente. Saber de contabilidad o de normas del SRI vale tanto como programar.

El objetivo es que siempre haya **al menos dos personas** con permiso de administrador en el repositorio. Mientras haya una sola, conseguir la segunda es prioridad.

## Cómo se decide

1. **Los cambios pequeños** (errores, textos, documentación) van directo a un pull request.
2. **Los cambios grandes** (otro tipo de comprobante, otra base de datos, una dependencia nueva, un cambio en la API) empiezan en un issue, antes de escribir código.
3. Si nadie se opone con un motivo, se avanza.
4. Si no hay acuerdo, deciden quienes mantienen, por mayoría, y dejan escrito el motivo en el issue.

En temas tributarios no se vota: **manda la ficha técnica o la resolución del SRI**, y se enlaza.

## Qué revisión necesita cada cambio

| Si toca | Además de que pasen las pruebas |
|---|---|
| Textos, documentación, estilos | Una revisión |
| `src/calculos.js`, `src/catalogos.js` | Una prueba con el caso y el enlace a la norma |
| `src/xml.js`, `src/firma.js`, `src/sri.js` | Un comprobante AUTORIZADO en el ambiente de pruebas del SRI, contado en el pull request **sin sus datos** |
| `src/db.js` | Que una instalación anterior siga abriendo sus datos |
| Sesiones, roles, llaves o permisos | Una prueba que demuestre que un negocio no ve los datos de otro |

Nadie acepta su propio cambio en esos archivos si hay otra persona que mantiene disponible.

## Principios que no cambian con una votación simple

- Es gratuito y con licencia MIT, sin una versión de pago que se guarde funciones.
- Los datos y la firma se quedan en el servidor de cada quien. DeLey no envía nada a sus autores, tampoco estadísticas de uso.
- La factura lleva la marca del negocio, nunca la de DeLey.
- Un negocio pequeño tiene que poder instalarlo sin contratar a nadie.

Cambiar uno de estos puntos exige el acuerdo de todas las personas que mantienen el proyecto y un issue abierto para que la comunidad opine.

## Versiones

Se usa `MAYOR.MENOR.PARCHE`:

- **Parche:** corrige errores. Actualizar no exige nada.
- **Menor:** agrega funciones y no rompe lo que ya usabas.
- **Mayor:** obliga a hacer algo al actualizar. El [historial de cambios](CHANGELOG.md) explica qué.

La API pública `/api/v1` no cambia de forma incompatible. Si hiciera falta, nacería `/api/v2` y las dos convivirían un tiempo.

## Si quienes mantienen desaparecen

La licencia MIT permite que cualquiera continúe el proyecto en una copia, sin pedir permiso. Si alguien que mantiene va a dejarlo, lo avisa en un issue y entrega sus permisos. Ninguna instalación depende de este repositorio para seguir facturando.
