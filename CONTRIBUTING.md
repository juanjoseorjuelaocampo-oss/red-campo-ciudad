# Cómo ayudar

Gracias por querer sumarte. Hay lugar para quien programa y para quien no.

## Sin programar
Cuéntanos en [Quiero sumarme](../../issues/new?template=sumarme.yml) qué sabes hacer, o deja [una idea](../../issues/new?template=idea.yml).

**Lo que escribas aquí es público.** No pongas teléfonos, direcciones ni datos de otras personas.

## Programando
1. Mira si ya hay alguien en eso en [Issues](../../issues). Si el cambio es grande, cuéntalo ahí antes de empezar.
2. Haz un *fork* y una rama.
3. Enciende la app como dice el [README](README.md#probarla-en-tu-pc).
4. Antes de enviar, en `app` y en `servidor`:
   ```bash
   npm test
   npm run tipos
   ```
5. Abre un *pull request* que diga qué cambia y cómo lo probaste. Si cambia una pantalla, pon una captura.

### Lo que cuidamos
- **Tiene que servir sin señal.** Si algo necesita internet, la app lo dice y no se daña.
- **Las reglas viven en `app/src/reglas.ts`** y las usan la app y el servidor. Un cambio ahí lleva su prueba.
- **Palabras sencillas y pocos pasos.** Pensamos en alguien con un celular barato, al sol y con las manos ocupadas.
- **Datos personales: los mínimos.** Si guardas algo nuevo de una persona, súmalo a `tachar`, que es lo que borra una cuenta.
- **Nada de claves ni datos reales** en el código, las pruebas o las capturas.

## Por dónde empezar
- Instalar el APK de [Releases](../../releases) en un celular Android y contar qué pasó: marca, versión de Android y qué falló.
- Pasar datos de cerca entre dos celulares, que falta probar.
- Lo pendiente está en [INSTALAR.md](INSTALAR.md).

## El trato
Con respeto y sin campaña política. Al enviar un cambio aceptas que haga parte de este proyecto. Es trabajo voluntario y sin ánimo de lucro: [nadie puede ganar dinero a costa de esto](README.md#uso-y-licencia).
