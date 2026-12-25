# Guía para quien mantiene el repositorio

## La primera vez en GitHub

En **Settings** del repositorio:

1. **General → Features:** activa Issues. Activa Discussions solo si alguien va a responder ahí.
2. **Security → Private vulnerability reporting:** actívalo. `SECURITY.md` y las normas de la comunidad dependen de ese botón.
3. **Security → Secret scanning y push protection:** actívalos. Detienen a quien esté por subir una clave.
4. **Rules → Rulesets:** protege `main`. Exige pull request, que pasen los trabajos de **Pruebas** y bloquea el force push.
5. **Actions → General:** deja la aprobación manual para quien colabora por primera vez.

Crea las etiquetas que usan las plantillas:

```bash
gh label create error --color C22F36 --description "Algo no funciona"
gh label create mejora --color 0B5D4B --description "Función nueva o cambio"
gh label create pregunta --color 5F6E69 --description "Ayuda para instalar o usar"
gh label create "para empezar" --color F4C430 --description "Bueno como primera colaboración"
```

Luego cambia `DUENO` por tu cuenta en `docs/INTEGRAR.md` y `docs/INSTALACION.md`, y abre un issue por cada punto de la [hoja de ruta](HOJA-DE-RUTA.md) que quieras ofrecer.

## Cada semana

- Responde los issues nuevos, aunque sea para pedir un dato. Un issue sin respuesta es alguien que no vuelve.
- Si un mensaje trae datos reales, **ocúltalo primero**. Editarlo no basta: GitHub guarda las versiones anteriores, así que borra también la revisión.
- Revisa los pull requests de Dependabot. Si toca `ec-sri-invoice-signer`, `node-forge` o `fast-xml-parser`, prueba contra el ambiente de pruebas del SRI.

## Revisar un pull request

La tabla de [GOVERNANCE.md](../GOVERNANCE.md#qué-revisión-necesita-cada-cambio) dice qué exige cada archivo. Mira además que no entren datos reales, dependencias sin motivo ni la marca de DeLey en una factura.

## Publicar una versión

1. En `CHANGELOG.md`, cambia "Sin publicar" por el número y la fecha, y haz el commit.
2. Sube el número y crea la etiqueta. `npm version` hace el commit y el tag:

   ```bash
   npm version minor -m "Versión %s"
   git push --follow-tags
   ```

   Para la primera, que ya es 1.0.0, basta con `git tag v1.0.0` y `git push origin v1.0.0`.

3. El trabajo **Publicar** corre las pruebas, sube la imagen a `ghcr.io` y crea la versión en GitHub.
4. Solo la primera vez: en **Packages → deley → Package settings**, cambia la visibilidad a **Public**. Sin eso nadie más puede descargar la imagen.

## Si se filtra una firma o un dato

1. Oculta o borra el contenido.
2. Avisa a la persona afectada. Si es una firma, tiene que revocarla con su entidad.
3. Si entró en un commit, no basta con borrarlo en otro commit: hay que reescribir el historial y pedir a GitHub que limpie las copias.
