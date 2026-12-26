# Guía de instalación

## Qué necesitas

- Un equipo o servidor que pueda quedarse encendido. Un VPS de 1 GB de RAM alcanza, y también una Raspberry Pi de 64 bits.
- RUC activo.
- Firma electrónica en archivo `.p12`, de una entidad acreditada en Ecuador.
- Estar habilitado como emisor en **SRI en línea → Facturación electrónica**. Primero en pruebas y luego en producción.
- Un buzón de correo con acceso SMTP, si quieres enviar las facturas automáticamente.

## En tu computadora

Con `iniciar.bat` (Windows) o `npm start` la app queda en http://localhost:3000. Al crear tu usuario se abre una guía de seis pasos que configura todo, desde tu logo hasta el paso a producción. Mientras la ventana esté cerrada no se reintentan los envíos pendientes al SRI.

## En un servidor, con HTTPS

1. Copia el proyecto al servidor y crea el archivo `.env`:

   ```bash
   cp .env.example .env
   ```

   Define `ADMIN_USER`, `ADMIN_PASSWORD` y `TRUST_PROXY=1`. Así nadie puede adelantarse a crear el administrador.

2. Arranca la app. Queda escuchando solo dentro del servidor:

   ```bash
   docker compose up -d
   ```

   Si el servidor no tiene otra página web, puedes sumar HTTPS en el mismo paso. Apunta tu dominio al servidor, abre los puertos 80 y 443, agrega `DOMINIO=facturas.tunegocio.ec` al `.env` y usa este comando en lugar del anterior. Luego salta al paso 4:

   ```bash
   docker compose -f compose.yaml -f compose.https.yaml up -d
   ```

3. Si ya tienes un proxy, o prefieres instalarlo aparte, apunta tu dominio al servidor y pon [Caddy](https://caddyserver.com) delante. Obtiene el certificado HTTPS por su cuenta:

   ```
   facturas.tunegocio.ec {
       reverse_proxy 127.0.0.1:3000
   }
   ```

4. Entra, cambia la contraseña en **Mi cuenta** y borra `ADMIN_PASSWORD` del `.env`.

`TRUST_PROXY` es la cantidad de proxies delante de la app. Con un valor incorrecto, el límite de intentos de login se aplica a la dirección equivocada.

## Sin descargar el código

Cada versión se publica también como imagen de Docker, para procesadores amd64 y arm64:

```bash
docker run -d --name deley --restart unless-stopped \
  -p 127.0.0.1:3000:3000 -v deley:/data \
  ghcr.io/benjaming-dev-sys/deley:1
```

## En un servicio de hosting

Sirve cualquiera que ejecute un `Dockerfile` y ofrezca **un disco persistente montado en `/data`**. Sin ese disco perderás las facturas y la firma en cada despliegue. Usa una sola instancia y define `ADMIN_USER`, `ADMIN_PASSWORD` y `TRUST_PROXY=1`.

No funciona en hosting compartido de PHP ni en plataformas sin servidor (funciones), porque DeLey guarda archivos y reintenta envíos en segundo plano.

## Respaldos

Todo está en la carpeta de datos: base, firmas y XML. El SRI exige conservar los comprobantes durante 7 años.

```bash
# Con Docker
docker compose cp deley:/data ./respaldo-$(date +%F)

# Sin Docker
cp -r data respaldo-$(date +%F)
```

Guarda la copia **cifrada** y en otro equipo: incluye tu firma y su contraseña. Para restaurar, detén la app, devuelve la carpeta a su lugar y vuelve a arrancarla.

## Actualizar

Haz un respaldo, descarga la versión nueva y luego:

```bash
docker compose up -d --build     # con Docker (con HTTPS, repite los dos -f)
npm ci --omit=dev && npm start   # sin Docker
```

Antes de un cambio de versión mayor, lee el [historial de cambios](../CHANGELOG.md).

## Correo de salida

En **Configuración → Correo de salida** hay valores listos para los proveedores más usados. Para que tus facturas no lleguen a spam, publica en el DNS de tu dominio los registros SPF, DKIM y DMARC que indique tu proveedor.

## Si vienes de otro facturador

En **Perfil → Numeración** escribe el último secuencial que emitiste en esa misma serie. Otra opción es usar un punto de emisión nuevo, por ejemplo `002`, y empezar desde 1.

## Problemas frecuentes

| Qué ves | Qué hacer |
|---|---|
| El SRI no responde | Espera. El comprobante queda pendiente y se reintenta cada 2 minutos |
| 35 · Archivo no cumple estructura XML | Revisa los datos del emisor y del cliente. Si están bien, abre un issue |
| 39 · Firma inválida | El certificado está vencido, revocado o no corresponde al RUC |
| 45 · Secuencial registrado | Ese número ya se usó. Corrige la numeración del perfil |
| 65 · Fecha de emisión extemporánea | La factura llegó tarde al SRI, o el reloj del servidor está mal |
| Olvidé la contraseña del administrador | Otro administrador puede cambiarla en **Usuarios**. Por eso conviene tener dos |

## Límites

Los datos se guardan en un archivo JSON que se carga en memoria. Es simple de respaldar y sobra para un negocio pequeño, pero no está pensado para cientos de miles de facturas ni para correr varias copias de la app sobre la misma carpeta.
