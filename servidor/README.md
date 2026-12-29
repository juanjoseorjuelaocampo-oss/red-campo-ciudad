# El servidor

Junta lo de todos los celulares y le muestra a cada persona solo lo que le toca. **No está en internet**: subirlo lo aprueba quien administra el proyecto.

- `npm run dev`: lo enciende en este PC. `npm test` y `npm run tipos`: pruebas y revisión.
- `src/red.ts`: qué acepta y quién ve qué. Usa las reglas de `../app/src/reglas.ts`.
- `src/index.ts`: recibe, guarda y entrega fotos.
- `src/sobre.ts`: abre y cierra los sobres que llevan los vecinos (`POST /sobres`).

## Reglas que cuida
- Vale la hora en que llega el pedido, no la del celular.
- Un no es para siempre: lo rechazado por las reglas queda anotado y al reenviarlo se contesta lo mismo.
- Un celular sin señal manda lo suyo cerrado con un vecino. El vecino no lo puede leer ni cambiar, y adentro no se crean cuentas.
- Lo último se lo lleva el primero que llega.
- Teléfono, dirección y código solo los ven quienes participan en ese pedido, y se ocultan cuando todo quedó pagado.
- Se entra con código de invitación (`INVITACION`); el promotor, con otro (`INVITACION_PROMOTOR`). En internet los dos tienen que ser largos y distintos, y `PRUEBA` no se pone.
- El promotor ve nombres, teléfonos y pagos, no direcciones ni códigos de entrega.
- Una cuenta se pasa a otro celular con un código que saca el promotor: dura una hora, sirve una vez y queda anotado quién lo sacó. El celular viejo pierde el acceso y se le borra lo guardado cuando tenga señal.
- Por dónde va el transportador solo se guarda lo último y se borra al terminar. El comprador lo ve cuando ya se recogió todo; la finca, solo los kilómetros.
- Veinte códigos malos en diez minutos frenan a esa dirección.

## Lo que falta antes de usarlo con gente
- Tener dos promotores: si uno pierde el celular, el otro le recupera la cuenta. Con uno solo no se puede.
- Copias: Cloudflare guarda 30 días hacia atrás; no hay otra copia por fuera.
- Lo demás está en [INSTALAR.md](../INSTALAR.md).
