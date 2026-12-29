# Red Campo-Ciudad, la app

Un viaje completo entre campesino, comprador y transportador. Sin servidor funciona en **un solo celular**; con servidor, cada persona usa el suyo.

- `npm start`: abre la app; el código QR se lee con Expo Go en un celular Android con el mismo wifi.
- `npm run web`: la abre en el navegador (sin cámara obligatoria).
- `npm test` y `npm run tipos`: pruebas de las reglas y revisión del código.

## Con varios celulares
1. En `../servidor`: copiar `.dev.vars.example` como `.dev.vars` (una vez) y `npm run dev`.
2. Aquí, crear `.env.local` con `EXPO_PUBLIC_SERVIDOR=http://LA-IP-DEL-PC:8787` (se ve con `ipconfig`) y correr `npm start`.
3. Celulares y PC en el mismo wifi. El código de invitación de prueba está en `.dev.vars`.

## Cómo está hecha
- `src/reglas.ts`: las reglas y las cifras (`CIFRAS`). Cada cosa que pasa es un **hecho**; el estado se calcula desde los hechos.
- `src/datos.tsx`: guarda los hechos en el celular. Los que tienen `enviado = 0` esperan al servidor. Lo que el servidor rechaza sale como aviso.
- `src/red.ts`: habla con el servidor. La llave de cada cuenta vive solo en su celular.
- `src/paquete.ts`, `src/sobre.ts`: lo que un celular lleva de otro sin internet. Va cerrado: solo lo abren el servidor y su dueño.
- `src/cerca.ts`, `src/archivo.ts`: cómo se pasa. De cerca necesita una versión instalable (no sirve en Expo Go) y no se ha probado en celulares; en archivo sirve en todas partes.
- `src/caminos.ts`: distancias con el mapa de la zona de Buga guardado en el celular (© OpenStreetMap, licencia ODbL). El mapa se rehace con `node herramientas/caminos.mjs`.
- `src/recorrido.ts`: graba el camino y comparte por dónde va, también con la pantalla apagada (en la versión instalada). Del camino guardado se quitan los primeros 300 m y la llegada.
- `src/mapa.tsx`: el mapa que se ve, dibujado con esos mismos caminos; no pide nada a internet.
- `src/recordatorios.ts`, `src/avisar.ts`: qué recordar y cuándo; suenan en el celular, sin servidor.
- `src/reclamo.tsx`: lo que llegó mal, como lo cuenta el comprador y como lo ven los demás.
- Borrar una cuenta: `tachar` en `src/reglas.ts` reescribe los hechos sin los datos de la persona. Si un hecho nuevo guarda algo personal, hay que sumarlo ahí.
- `src/fotos.ts`: achica la foto y le quita la ubicación antes de guardarla.
- `src/catalogo.json`: sale de `../diseno/catalogo.mjs`; no se edita a mano.
- `src/app/`: una pantalla por archivo.

Para instalarla en un celular: [INSTALAR.md](../INSTALAR.md).

El cuadro "Para probar" solo aparece mientras se desarrolla.
