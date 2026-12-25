# Usar DeLey en tu proyecto

Hay tres formas, de la más simple a la más comprometida.

| Quieres | Haz esto |
|---|---|
| Facturar desde tu tienda, punto de venta o sistema | Déjalo como un servicio aparte y usa la API |
| Facturar para varios negocios tuyos o de tus clientes | Una sola instalación con un perfil y una llave por negocio |
| Cambiarlo a tu manera | Haz un fork y mantenlo al día |

## 1. Como servicio junto a tu sistema

No copies el código de DeLey dentro del tuyo: córrelo al lado y háblale por HTTP. Así puedes actualizar cada uno por separado, y tu firma electrónica queda fuera de tu aplicación.

Si tu proyecto ya usa Docker Compose, agrega el servicio. Cambia `DUENO` por la cuenta de GitHub donde está el repositorio:

```yaml
services:
  tu-sistema:
    # …
    environment:
      DELEY_URL: http://deley:3000/api/v1
      DELEY_LLAVE: ${DELEY_LLAVE}

  deley:
    image: ghcr.io/DUENO/deley:1
    restart: unless-stopped
    ports:
      - "127.0.0.1:3000:3000"   # para entrar a la pantalla
    environment:
      ADMIN_USER: ${ADMIN_USER}
      ADMIN_PASSWORD: ${ADMIN_PASSWORD}
    volumes:
      - deley:/data             # facturas y firma: respáldalo

volumes:
  deley:
```

La etiqueta `:1` recibe mejoras sin cambios incompatibles. Para fijar una versión exacta, usa por ejemplo `:1.0.0`.

Luego entra a la pantalla, configura el negocio, crea una llave en **Configuración → Perfiles → Integraciones** y guárdala en `DELEY_LLAVE`.

En [`ejemplos/`](../ejemplos) hay un cliente listo en JavaScript y otro en Python, sin dependencias. Los campos están en la [guía de la API](API.md).

### Cuatro reglas para no tener problemas

1. **Envía siempre `referencia`** con el número de tu pedido. Si se corta la conexión, repite la misma petición: nunca factura dos veces.
2. **Factura en segundo plano.** El SRI puede tardar más de un minuto. No dejes al cliente mirando la pantalla de pago.
3. **Mira `estado`, no solo el código HTTP.** Un `201` significa que la factura se emitió, no que el SRI la autorizó.
4. **La llave vive en tu servidor.** Nunca en el navegador ni en una app móvil.

## 2. Varios negocios en una instalación

Cada perfil tiene su RUC, firma, numeración, marca y usuarios. Cada llave de la API ve solo su perfil. Los clientes y productos, en cambio, **se comparten** entre perfiles: si los negocios no deben ver los clientes del otro, usa una instalación para cada uno.

Si guardas la firma de otras personas, respondes por ella. Acuerda por escrito quién la custodia y lee [SECURITY.md](../SECURITY.md).

## 3. Tu propia versión

La licencia MIT te deja cambiarlo todo, también para venderlo. Solo conserva el archivo `LICENSE`.

- **Para poner la marca de tu negocio no necesitas un fork.** Se hace desde la pantalla.
- Si publicas una versión distinta, cambia el nombre y los colores del proyecto en `src/marca.js` y los logos de `public/img/`, para que nadie la confunda con DeLey.
- Trae las mejoras de vez en cuando:

  ```bash
  git remote add original https://github.com/DUENO/deley.git
  git fetch original
  git merge original/main
  npm ci && npm test
  ```

- Si arreglaste algo que le sirve a más gente, [envíalo](../CONTRIBUTING.md). Es también lo que más te conviene: deja de ser un cambio que tienes que cuidar solo.
