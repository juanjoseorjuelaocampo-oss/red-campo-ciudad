# Pasar la app a celulares de verdad

La app está hecha y el instalador se arma, pero solo se ha probado en el navegador de un PC. Esto es lo que sigue, en orden. Los pasos 1 a 3 piden cuentas o claves: los hace quien administra el proyecto.

## 1. Poner el servidor en internet
Hace falta una cuenta de Cloudflare. En la carpeta `servidor`:

```powershell
npx wrangler login
```
```powershell
npx wrangler secret put INVITACION
```
```powershell
npx wrangler secret put INVITACION_PROMOTOR
```
```powershell
npx wrangler deploy
```

Los dos códigos: largos (20 letras o más), distintos y que nadie adivine. **Nunca** poner `PRUEBA` en internet. El último comando muestra la dirección del servidor. Se llama `red-campo-ciudad-piloto`: no toca la página vieja.

## 2. Decirle a la app dónde está
En `app/eas.json`, poner esa dirección en los dos `EXPO_PUBLIC_SERVIDOR`, así: `https://...workers.dev`, sin barra al final. **Si queda vacío, la app instalada funciona sola y no se conecta con nadie.**

## 3. El instalador para Android
Ya hay uno: `instalador/red-campo-ciudad-prueba.apk` (28 de diciembre). **Va sin servidor:** sirve para probar en un celular, no conecta varios.

Cuando el servidor esté en internet hay que armar otro con su dirección. En Git Bash, en la carpeta `app`:

```
EXPO_PUBLIC_SERVIDOR=https://... bash herramientas/armar-apk.sh
```

También se puede con Expo (`npx eas-cli build --platform android --profile prueba`), que pide una cuenta.

Está firmado con una clave de prueba que conoce todo el mundo: sirve para probar, no para repartirlo ni para la tienda. Antes de darlo a la gente hay que crear una clave propia y guardarla bien.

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
- [ ] Dos promotores, para que uno pueda recuperar la cuenta del otro.
- [ ] Decidir quién paga el envío si se para un pedido entero después de la hora límite. Hoy la app se lo cobra al comprador.
- [ ] Revisar con transportadores las cifras supuestas: $30.000 más $1.500 por kilómetro, y cuántos pedidos caben en moto, carro y camioneta.
