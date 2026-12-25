# Seguimiento de la auditoría 001 de DeLey

Fecha: 2026-12-25. Aprobado: los 24 puntos. Resultado: 24 corregidos.

**Lectura del diseño:** herramienta de facturación para negocios pequeños de Ecuador, lenguaje de talonario de papel, dial ENERGY 1 / RHYTHM 1 / MOTION 1.

## Cómo se comprobó

- App en marcha con el SRI simulado de `npm run demo`, y otra instalación vacía para el primer uso.
- Las 16 pantallas medidas a 1280 y 375 px: contraste, tamaño táctil, nombres, etiquetas, cursores, títulos, desborde y rayas largas. Sin hallazgos en la última pasada.
- 7 pantallas con 4 colores difíciles (#FFD23F, #7C3AED, #111827, #FFFFFF) en los dos anchos. Sin hallazgos.
- 9 pantallas a 768 px y con la base vacía: sin desborde.
- 21 de 21 pruebas automáticas pasan.

## Los 24 puntos

| # | Qué cambió | Evidencia |
|---|---|---|
| 1 | El correo en pruebas lleva `[PRUEBA]` en el asunto y dice "sin validez tributaria" | Visto en "Ver correo"; prueba automática para pruebas y producción |
| 2 | Remitente muestra el buzón configurado | Muestra `caja@ejemplo.com`; prueba automática |
| 3 | Sin vistos, pesos ni límites inventados. SPF, DKIM y DMARC son una guía | Visto en Correo de salida |
| 4 | Con el servidor caído dice "No se pudo cargar" y ofrece Reintentar | Conexión cortada en 8 pantallas; Reintentar recuperó la lista de usuarios |
| 5 | "Nada coincide con tu búsqueda" y Quitar filtros | Búsqueda "zzzz"; al quitar filtros vuelven los 3 comprobantes |
| 6 | El número del comprobante es un botón | Recibe el foco y abre el detalle |
| 7 | El menú del celular cierra con su botón, Escape o tocando afuera | Las tres formas probadas; cerrado, sus enlaces no reciben foco |
| 8 | El foco entra al diálogo, se queda dentro y vuelve a la fila | Probado en detalle, nota de crédito y resultado |
| 9 | Cada línea de la factura ocupa dos filas con sus etiquetas | Visto a 1280, 768 y 375 px |
| 10 | "Nueva factura" conserva su nombre en celular | Medición sin controles sin nombre |
| 11 | Todos los campos tienen etiqueta | Medición de pantallas y de 6 diálogos |
| 12 | Controles de 44 px o más hasta 900 px de ancho | Medición a 375 y 768 px. Se exceptúan los enlaces dentro de una frase |
| 13 | El color del negocio se ajusta hasta llegar a 4.5 | #FFD23F pasa a #7A651E en textos; prueba automática |
| 14 | Una respuesta tardía ya no pinta sobre otra pantalla | 88 cambios rápidos seguidos, 0 errores |
| 15 | Sin rayas largas, títulos en orden, cursores correctos | Medición y búsqueda en el código |
| 16 | Avisos informativos en gris neutro | Visto con la marca roja |
| 17 | Rótulos en mayúsculas eliminados | Visto en todas las pantallas |
| 18 | Estado con icono y palabra, sin cápsula. El rol es texto simple | Visto en Comprobantes y Usuarios |
| 19 | Una sola acción principal por pantalla | Visto en Clientes, Productos y Perfiles. En Configuración, cada formulario tiene su Guardar |
| 20 | Iconos propios relacionados con su contenido; correo sin emoji | Visto |
| 21 | El panel empieza por "Por resolver" y "Te falta configurar". El gráfico aparece con 2 meses de datos o más | Visto vacío, con correo fallido y con factura devuelta (simulada) |
| 22 | El talonario aparece en el panel, el total de la factura y el logo | Visto con 4 marcas |
| 23 | Filtros en una rejilla, número en una línea, tabla como fichas en celular | Visto a 1280 y 375 px |
| 24 | La guía de la API se abre desde Integraciones en `/ayuda/api` | Responde 200; prueba automática |

## Salió al medir y también se corrigió

- Una venta a consumidor final sin correo aparecía como correo fallido en "Por resolver". Ya no se intenta el envío. Tiene su prueba.
- Los errores del servidor de correo salían en inglés ("connect ECONNREFUSED"). Ahora dicen qué revisar.
- La clave de 49 dígitos desbordaba el historial en celular.
- El aviso al borrar una llave no decía cuál.

## Recorrido clic a clic

| Elemento | Qué hizo |
|---|---|
| Entrar, Cerrar sesión | Entra al panel y vuelve al inicio de sesión |
| Menú lateral y pestañas | Cada enlace abre su pantalla |
| Firmar y enviar vacío | Aviso "La cédula no es válida" |
| Firmar y enviar completo | Factura autorizada en el SRI simulado |
| Buscar producto con teclado | Flecha y Enter llenan la línea y pasan a Cantidad |
| Agregar y quitar línea, Vista previa | 2 líneas, luego 1; pide abrir el PDF |
| PDF, XML, Ver correo | Piden abrir el documento correcto; el PDF y el correo responden |
| Enviar correo, Probar envío | Con un servidor inexistente explican el fallo |
| Nota de crédito | Sin motivo avisa; con motivo queda autorizada |
| Producto nuevo con Enter | Se crea y no deja datos en la dirección |
| Cliente: editar, eliminar | Guarda; pide confirmar con el nombre y lo quita |
| Llave: crear, eliminar | Se muestra una vez; pide confirmar y la elimina |
| Guardar identidad, emisor, numeración, remitente y correo | Cada uno confirma que guardó |
| Subir logo y firma sin archivo | Piden el archivo |
| Usuario facturador | Solo ve "Mi cuenta" en lugar de Configuración |

La consola no mostró errores de código. Solo respuestas 401 de sesiones caducadas al reiniciar la demo y 400 de los avisos provocados.

## Por qué así (R-31)

- **Color:** amarillo copia y verde tinta para DeLey, por el papel del talonario. Dentro de la app manda el color del negocio.
- **Layout:** el panel responde primero "qué tengo que arreglar" y después "cuánto vendí".
- **Tipografía:** la del sistema, porque se lee bien y no descarga nada. Monoespaciada solo en números y claves.
- **Espacio:** una escala única; las tarjetas separan tareas distintas.
- **Iconos:** trazo recto propio, siempre con texto o nombre accesible.
- **Talonario:** una vez por pantalla, donde está el dinero.

## Delivery Gate

**Bloque 1, reglas absolutas**

- R-02 PASS: sin rayas largas en interfaz, correo, PDF ni documentación.
- R-03 PASS: sin desborde a 375 y 768 px; controles de 44 px.
- R-17, R-18, R-36, R-38 PASS: cifras de la base; sin testimonios ni promesas sin prueba.
- R-23 **PENDIENTE DEL DUEÑO**: el logo y los colores de DeLey son una propuesta sin confirmar.
- R-24, R-26 PASS: todos los enlaces y botones del recorrido hacen algo.
- R-25 PASS: contraste medido con 5 colores de negocio.
- R-27 PASS: vacío, cargando, sin coincidencias y error en las listas.
- R-28, R-34 no aplican: no hay preguntas frecuentes ni cambio de tema.
- R-32 PASS: menú, tablas, diálogos y buscador con teclado.
- R-33 PASS: los cambios están en el código fuente; la app no lleva scripts que la modifiquen.
- R-35 PASS: recorrido de arriba, con los límites de la sección siguiente.
- R-37 PASS: dirección tomada del talonario, dial declarado.
- R-39 PASS: nombres, etiquetas, cursores y títulos medidos.
- R-40 PASS: imágenes con medidas, sin scripts de terceros. Core Web Vitals: no medido.

**Bloque 2, técnica con propósito:** PASS. Sin degradados, brillos, vidrio ni ilustraciones. Las etiquetas marcan un estado real.

**Bloque 3, vida:** PASS. Un punto focal por pantalla (el talón o la tarea), un acento (el color del negocio) y un motivo propio (el talonario).

**Bloque 4, oficio:** PASS. Sin plantilla de tarjetas con cifras y con botones que nombran su acción.

## Lo que no se probó

- SRI real, servidor de correo real y Docker.
- Subir un logo o una firma .p12 desde el navegador.
- Un lector de pantalla y un celular físicos, ni otros navegadores.
- El gráfico de meses con datos reales de varios meses.
