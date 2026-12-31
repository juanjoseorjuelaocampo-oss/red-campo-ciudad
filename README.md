<p align="center"><img src="docs/imagenes/portada.png" alt="Red Campo-Ciudad: del campo a tu casa, con quien ya va a bajar" width="100%"></p>

<p align="center">
  <a href="../../releases"><b>Descargar para Android</b></a> ·
  <a href="#cómo-funciona">Cómo funciona</a> ·
  <a href="#las-pantallas">Pantallas</a> ·
  <a href="#probarla-en-tu-pc">Probarla en tu PC</a> ·
  <a href="#súmate"><b>Súmate</b></a>
</p>

<p align="center"><b>Por Colombia, para Colombia.</b></p>

Una app para que las fincas vendan directo a la ciudad, aprovechando el viaje de alguien que ya va a bajar. La finca corta solo lo que ya vendió, el comprador revisa antes de pagar y el envío se reparte entre todos los pedidos.

**Funciona sin señal:** todo se guarda en el celular y se envía cuando vuelve el internet.

> **Es un piloto, para la zona de Buga (Colombia).** Se ha probado en el navegador de un PC, todavía no con gente. Las cifras son supuestas y las personas de las capturas son inventadas.

## Cómo funciona

```mermaid
flowchart LR
  A["🌱 La finca<br/>dice qué tiene y a cómo"] --> B["🧺 El comprador<br/>pide para un día"]
  B --> C{"¿Alcanzan<br/>los pedidos?"}
  C -- Sí --> D["✂️ La finca corta<br/>solo lo vendido"]
  C -- No --> E["El viaje no sale<br/>y nadie paga"]
  D --> F["🚚 El transportador<br/>recoge y entrega"]
  F --> G["✅ El comprador<br/>revisa y paga"]
```

Los pedidos cierran dos días antes, a las 6 p. m. La plata va directo de una persona a otra, en efectivo o por Nequi: la app lleva las cuentas, pero no la recibe. Un pago solo lo da por cerrado quien lo recibió.

<p align="center"><img src="docs/imagenes/envio.png" alt="Envío por pedido en un viaje de $90.000: con 7 pedidos serían $15.800 y no sale; con 14 baja a $7.900 y con 20 a $6.100. El máximo es $12.000." width="80%"></p>

## Las pantallas

| Quien compra | Quien vende | Quien lleva | El líder de la comunidad |
|:---:|:---:|:---:|:---:|
| <img src="docs/imagenes/compra.png" alt="Cosecha para el sábado, por grupos, con la canasta abajo" width="200"> | <img src="docs/imagenes/finca.png" alt="Lo que vendió la finca y tiene que cortar" width="200"> | <img src="docs/imagenes/recoger.png" alt="Qué recoger en cada finca, con el mapa de la ruta" width="200"> | <img src="docs/imagenes/promotor.png" alt="Resumen de los viajes para el líder" width="200"> |
| Ve qué hay para ese día | Sabe cuánto cortar | Sigue la ruta sin internet | Solo ve lo que hay por resolver |

| Pedir | Ver que ya viene | Recibir con un código | Entregar |
|:---:|:---:|:---:|:---:|
| <img src="docs/imagenes/pedido.png" alt="Resumen del pedido antes de confirmar" width="200"> | <img src="docs/imagenes/viene.png" alt="Barra que avisa que el pedido ya viene" width="200"> | <img src="docs/imagenes/mio.png" alt="Código para recibir el pedido" width="200"> | <img src="docs/imagenes/entregar.png" alt="Entrega de un pedido con su código" width="200"> |

| Poner el precio del viaje | La comunidad | Pedido hecho |
|:---:|:---:|:---:|
| <img src="docs/imagenes/precio.png" alt="Barra para escoger cuánto se cobra y desde cuántos pedidos sale" width="200"> | <img src="docs/imagenes/comunidad.png" alt="Líderes, fincas y transportadores de la comunidad en círculo" width="200"> | <img src="docs/imagenes/hecho.png" alt="Pedido guardado, con los pasos que siguen" width="200"> |

## Qué trae

- **Comunidades:** cada quien se une a la de su zona o crea una. Quien la crea queda de líder: ayuda cuando algo sale mal y puede nombrar a otros.
- **Sin internet:** pedir, vender, recoger y entregar. Un vecino puede llevar los datos de otro, cerrados, sin poder leerlos.
- **Mapa guardado en el celular,** con la ruta entre las fincas y Buga.
- **Reclamos con foto:** el comprador paga lo que llegó bien y lo demás se revisa.
- **Privacidad:** la dirección solo la ven quienes participan en ese pedido; el teléfono, ellos y los líderes. El punto exacto de una finca solo lo ve quien va a recoger allá; los demás, la zona. Cada persona puede borrar su cuenta.
- **Un catálogo de 126 productos,** para escoger de una lista en vez de escribir. [Ver el catálogo](CATALOGO.md).

<p align="center"><img src="docs/imagenes/catalogo.png" alt="Productos por grupo: frutas 34, verduras 29, hierbas y flores 15, miel, panela y café 11, plátano, yuca y papa 10, carnes y pescado 10, granos 8, leche y quesos 6, huevos 3" width="80%"></p>

## Descargar

El instalador para Android está en [Releases](../../releases). La versión 1.0.2 conecta los celulares entre sí: te unes a la comunidad de tu zona o creas una.

## Probarla en tu PC

Hace falta [Node.js](https://nodejs.org) 24.

```bash
cd app
npm install
npm run web
```

Así funciona en un solo equipo. Para usar varios celulares a la vez hay que encender también el servidor: los pasos están en [app/README.md](app/README.md).

```bash
npm test        # en app: 46 pruebas; en servidor: 25
npm run tipos   # revisión del código
```

## Súmate

Esto apenas empieza y solo no se hace grande. No hace falta saber programar.

| Si tú… | Puedes ayudar con |
|---|---|
| **Programas** | Probar en celulares, arreglar errores, la versión para iPhone |
| **Sabes de servidores** | Copias de seguridad, seguridad y poco costo |
| **Diseñas** | Que lo use sin ayuda alguien que casi no usa el celular |
| **Tienes una finca o conoces el campo** | Decir qué falta, qué sobra y cómo se vende de verdad |
| **Llevas carga** | Contar cuánto cuesta un viaje y qué cabe en cada carro |
| **Sabes de leyes, alimentos o impuestos** | Revisar qué hay que cumplir antes de usarla con gente |
| **Creas contenido** | Mostrar el proyecto y traer fincas, compradores y manos |
| **Tienes una idea** | Contarla: también sirve |

**[Quiero sumarme](../../issues/new?template=sumarme.yml)** · [Tengo una idea](../../issues/new?template=idea.yml) · [Encontré un error](../../issues/new?template=error.yml) · [Guía para ayudar](CONTRIBUTING.md)

Para escribir hace falta una cuenta gratis de GitHub.

## Cómo está organizado

| Carpeta | Qué hay |
|---|---|
| [`app/`](app) | La app: Expo y React Native, en TypeScript |
| [`app/src/reglas.ts`](app/src/reglas.ts) | Las reglas del negocio, las mismas para la app y el servidor |
| [`servidor/`](servidor) | Junta lo de todos los celulares: Cloudflare Workers y Durable Objects |
| [`diseno/`](diseno) | Los bocetos y la lista de productos |
| [`docs/`](docs) | Las imágenes de esta página |

```mermaid
flowchart LR
  subgraph Celular
    P[Pantallas] --> H[("Hechos guardados<br/>SQLite")]
    R["reglas.ts"] --> P
    H --> R
  end
  H <-- "cuando hay señal" --> S["Servidor<br/>Cloudflare"]
  S --> R2["reglas.ts<br/>(las mismas)"]
  H <-. "sin internet, cerrado" .-> V["Celular de un vecino"]
```

Cada cosa que pasa se guarda como un **hecho** (pidió, recogió, pagó). El estado siempre se calcula a partir de los hechos, así dos celulares que juntan los suyos llegan al mismo resultado.

## Créditos

- Mapa y caminos: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia ODbL.
- Dibujos de alimentos: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji), de Microsoft, licencia MIT.
- Letra: [Archivo](https://fonts.google.com/specimen/Archivo), licencia OFL.
- La app empezó con la plantilla inicial de [Expo](https://expo.dev). Su [aviso de licencia](app/AVISO-PLANTILLA-EXPO.txt) cubre solo esa plantilla, no este proyecto.

## Uso y licencia

© 2026 juanjoseorjuelaocampo-oss y quienes han ayudado.

**Nadie puede ganar dinero a costa de este proyecto.** No se permite venderlo, cobrar por usarlo, ponerle publicidad ni meterlo en un producto o servicio pago.

- **Sí puedes** ver el código, copiarlo y cambiarlo para proponer mejoras aquí.
- **Para cualquier otro uso,** como llevarla a tu región, [pide permiso primero](../../issues/new?template=sumarme.yml) y espera la respuesta.
- **Las fincas y los transportadores sí cobran lo suyo:** la cosecha y el viaje. Para eso es la app.

Por esa regla no es "código abierto" en el sentido formal, aunque el código esté a la vista. Lo hecho por otros (créditos de arriba y dependencias) conserva su propia licencia.
