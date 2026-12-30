# Pasar la app a celulares de verdad

La app está hecha y el instalador se arma, pero solo se ha probado en el navegador de un PC. Esto es lo que sigue, en orden. Los pasos 1 a 3 piden cuentas o claves: los hace quien administra el proyecto.

## 1. Poner el servidor en internet
**Hecho el 29 de diciembre de 2026.** Las comunidades (1.0.1) también están publicadas. Un cambio tarda cerca de un minuto en asentarse. La versión nueva no pide código para entrar: cualquiera se une a una comunidad o crea la suya. Solo la 1.0.0 usa todavía el código del líder, que está en `instalador/codigos-de-invitacion.txt`, en el PC de quien administra. Para publicar un cambio del servidor basta `npx wrangler deploy`, y va **antes** que la app nueva. Para empezar de cero:

Hace falta una cuenta de Cloudflare. En la carpeta `servidor`:

```powershell
npx wrangler login
```
```powershell
npx wrangler deploy
```

**Nunca** poner `PRUEBA` en internet. El último comando muestra la dirección del servidor. Se llama `red-campo-ciudad-piloto`: no toca la página vieja.

## 2. Decirle a la app dónde está
En `app/eas.json`, poner esa dirección en los dos `EXPO_PUBLIC_SERVIDOR`, así: `https://...workers.dev`, sin barra al final. **Si queda vacío, la app instalada funciona sola y no se conecta con nadie.**

## 2b. Entrar con Google (opcional, gratis)
Sin esto la app funciona igual, pero el botón de Google no sale. En [Google Cloud](https://console.cloud.google.com/auth/clients), con la cuenta de quien administra:

1. Crear un proyecto y llenar la pantalla de permiso (nombre de la app y correo).
2. Crear un cliente **Web**. Copiar su número (`...apps.googleusercontent.com`).
3. Crear un cliente **Android**: paquete `co.redcampociudad.app` y la huella SHA-1 de la clave con que se firma el instalador. Si cambia la clave, hace falta otro cliente Android.
4. En `servidor`: `npx wrangler secret put GOOGLE_CLIENTE` y pegar el número **Web**.
5. Al armar el instalador, sumar `EXPO_PUBLIC_GOOGLE=` con ese mismo número, junto a `EXPO_PUBLIC_SERVIDOR`.

## 3. El instalador para Android
El que se conecta es `instalador/red-campo-ciudad.apk`. Los otros van sin servidor y no conectan celulares.

Para armar otro, con la dirección del servidor. En Git Bash, en la carpeta `app`:

```
EXPO_PUBLIC_SERVIDOR=https://... bash herramientas/armar-apk.sh
```

También se puede con Expo (`npx eas-cli build --platform android --profile prueba`), que pide una cuenta.

Va firmado con la clave propia, que está fuera del proyecto: en la carpeta `.red-campo-ciudad` del usuario del PC y en una USB. Son dos archivos, `firma.jks` y `clave.txt`. **Si se pierden no se puede actualizar la app; si alguien los copia, puede hacer una falsa.** Nunca van a GitHub. En un PC sin la clave, el instalador sale con la de prueba y otro nombre: no sirve para repartir.

## 4. Probar con dos celulares Android
- [ ] Crear una finca en uno y un comprador en el otro; hacer un viaje completo.
- [ ] Modo avión: pedir sin señal y ver que se envía al volver.
- [ ] Pasar datos de un celular al otro sin internet.
- [ ] Compartir por dónde voy, apagar la pantalla, caminar 10 minutos y ver que se mueve en el otro.
- [ ] Foto de un producto, llamar, mensaje y recordatorios.
- [ ] Ver cuánta batería y cuántos datos gastó.

## 5. Antes de usarla con gente y plata
- [ ] Escribir quién responde por los datos (nombre y contacto) en `RESPONSABLE`, en `app/src/app/privacidad.tsx`.
- [ ] Que alguien que sepa revise las cláusulas, el permiso de datos, el transporte de alimentos y los impuestos. Un consultorio jurídico universitario puede hacerlo gratis.
- [ ] Dos líderes en cada comunidad, para que uno pueda recuperar la cuenta del otro.
- [ ] Decidir quién borra una comunidad con un nombre ofensivo o falso. Hoy cualquiera crea una y no hay cómo quitarla desde la app.
- [ ] Decidir quién paga el envío si se para un pedido entero después de la hora límite. Hoy la app se lo cobra al comprador.
- [ ] Revisar con transportadores las cifras supuestas: $30.000 más $1.500 por kilómetro, y cuántos pedidos caben en moto, carro y camioneta.
