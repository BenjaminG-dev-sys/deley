# Normas de la comunidad

DeLey es un proyecto público. Lo que escribes en un issue, un pull request, una discusión o un commit lo puede leer cualquiera y queda en el historial. Estas normas valen en todos esos espacios.

## Cómo participamos

- **Critica el código, no a la persona.** Explica qué falla y qué propones.
- **Cuenta tu caso.** Un problema concreto ("el SRI devolvió el error 35 con un cliente con pasaporte") ayuda más que una opinión.
- **Pregunta sin miedo.** Aquí hay contadores que no programan y programadores que no saben de impuestos. Los dos hacen falta.
- **Recuerda que quien responde lo hace en su tiempo libre.**

## Nunca publiques datos de una factura real

Es la norma más importante, porque borrar algo de internet no siempre funciona.

- Archivos `.p12` o `.pfx`, contraseñas, llaves de la API (`fct_…`) o tu carpeta `data/`.
- XML, PDF o claves de acceso de comprobantes reales. La clave de acceso lleva dentro el RUC del emisor.
- RUC, cédulas, nombres completos, teléfonos, correos, direcciones o placas de otras personas. Tampoco los tuyos.
- Capturas de pantalla donde se lea cualquiera de esos datos.

Para reproducir un error usa `npm run demo`, que trae un negocio ficticio.

**Si ya lo publicaste:** bórralo y avisa. Si era tu firma o su contraseña, pide de inmediato la revocación a la entidad que la emitió: borrar el mensaje no basta.

## Qué no se permite

- Datos personales de alguien sin su consentimiento, o cualquier dato que permita identificar a un menor de edad.
- Datos sensibles de una persona: salud, origen étnico, religión, política, orientación sexual, situación migratoria o antecedentes.
- Acusaciones contra personas o negocios concretos. Si conoces un delito, denúncialo ante la autoridad.
- Insultos, amenazas, acoso o discriminación.
- Publicidad, spam o mensajes que no tengan relación con el proyecto.
- Pedir o dar ayuda para evadir impuestos, emitir facturas falsas o usar la firma de otra persona.
- Contenido ilegal o que infrinja derechos de autor.

Los nombres de ramas, las etiquetas y los mensajes de commit también cuentan.

## Cómo reportar

- **Datos expuestos o un problema con otra persona:** escribe en privado desde **Security → Report a vulnerability** en este repositorio. Solo lo leen quienes lo mantienen. No lo comentes en un issue, porque llamarías la atención sobre el dato.
- **Spam o abuso evidente:** usa también **Report content**, en el menú `…` de cada mensaje de GitHub.

## Qué pasa después

Quienes mantienen el proyecto pueden editar u ocultar un mensaje, cerrar una conversación o bloquear a una persona, según la gravedad y si se repite. Los datos personales y las firmas expuestas se ocultan primero y se conversan después. Si quien debe decidir es parte del problema, decide otra persona del equipo.

Si crees que nos equivocamos, responde por el mismo canal privado y lo revisamos.

---

Adaptadas de las normas para publicar de Problem Repository, de [Red Planet Tribe](https://soluciones.redplanettribe.org). Pueden cambiar mediante un pull request, como el resto del proyecto.
