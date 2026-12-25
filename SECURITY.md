# Seguridad

DeLey guarda tu firma electrónica, que tiene validez legal. Trata su servidor como tratarías la firma.

## Reportar una vulnerabilidad

No abras un issue público. Usa **Security → Report a vulnerability** en este repositorio de GitHub.

## Qué hace el proyecto

- Las contraseñas de usuarios se guardan con scrypt y las llaves de la API solo como hash.
- El login se bloquea 15 minutos después de 8 intentos fallidos desde una misma dirección.
- Cada usuario facturador y cada llave de la API ven solo su propio negocio. Lo valida el servidor.
- La interfaz no carga nada de terceros: ni fuentes, ni analítica.

## Qué debes saber

- **La contraseña de tu firma y la de tu correo se guardan sin cifrar en `data/db.json`.** El sistema las necesita para firmar y enviar sin que estés presente. Quien copie la carpeta `data/` puede firmar a tu nombre.
- Por eso, cifra tus respaldos y no dejes `data/` en carpetas compartidas ni sincronizadas.
- La primera persona que abre una instalación nueva crea el administrador. Si el servidor estará en internet, define `ADMIN_USER` y `ADMIN_PASSWORD` antes de arrancarlo.
- Publícalo siempre con HTTPS.
- Si crees que alguien copió tu firma, pide su revocación a la entidad que la emitió.
