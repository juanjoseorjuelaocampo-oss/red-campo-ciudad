// Lo que decide el servidor, sin nada de Cloudflare: qué acepta y qué le muestra a cada quien.
// Las reglas del viaje son las mismas de la app.
import { aplicar, aproximar, calcular, cuentas, distancia, estaCerrada, fincasDe, hoy, noVa, pedidosDe, porCerrar, tachar, terminado, vacio, type Causa, type Datos, type Hecho, type Lugar, type Pedido } from '../../app/src/reglas.ts';

/** `nueva`: puede crear la cuenta; en un sobre no se puede. `funda`: puede fundar esta comunidad si está vacía. `promotor`: trajo el código del líder del piloto. `google`: la marca de su cuenta de Google. */
export type Llave = { id: string; hash: string; nueva: boolean; funda?: boolean; promotor?: boolean; google?: string };
export type Entrante = { id: string; autor: string; datos: unknown };
export class SinPermiso extends Error {}
/** Por dónde va un viaje. Solo se guarda lo último, y se borra al terminar. */
export type Voy = { lat: number; lon: number; salida: string; ts: number };
/** Lo que se le cuenta a quien espera: el punto o a cuántos kilómetros viene, y cuántas entregas le faltan. */
export type Viene = { ts: number; lugar?: Lugar; km?: number; faltan?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const esId = (x: unknown): x is string => typeof x === 'string' && UUID.test(x);
const id = (x: unknown) => { if (!esId(x)) throw new Error('Dato inválido.'); return x; };
const texto = (x: unknown, max: number) => { if (typeof x !== 'string' || x.length > max) throw new Error('Un texto es muy largo o no es válido.'); return x; };
const numero = (x: unknown) => { if (typeof x !== 'number' || !Number.isSafeInteger(x) || x < 0 || x > 1e8) throw new Error('Una cantidad no es válida.'); return x; };
const malo = (x: unknown) => { const r = x as Record<string, unknown> | null; return { oferta: id(r?.oferta), cantidad: numero(r?.cantidad), que: texto(r?.que, 30), ...(r?.foto !== undefined && { foto: id(r.foto) }) }; };
const lista = <T>(x: unknown, f: (y: unknown) => T) => { if (!Array.isArray(x) || x.length > 60) throw new Error('Dato inválido.'); return x.map(f); };
const si = (x: unknown) => { if (typeof x !== 'boolean') throw new Error('Dato inválido.'); return x; };
const ROLES = ['comprador', 'campesino', 'transportador', 'promotor'] as const;
const rol = (x: unknown) => { const r = ROLES.find((y) => y === x); if (!r) throw new Error('Dato inválido.'); return r; };
/** Cinco decimales es cerca de un metro: más no sirve y sí gasta datos. */
const grados = (x: unknown) => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('Dato inválido.'); return Math.round(x * 1e5) / 1e5; };
const punto = (x: unknown): Lugar => { const l = x as Record<string, unknown> | null; return { lat: grados(l?.lat), lon: grados(l?.lon) }; };
/** El centro sale en una lista que ve cualquiera: con dos decimales, cerca de un kilómetro, nadie da con una casa. */
const comunidad = (x: unknown) => { const c = x as Record<string, unknown> | null, l = punto(x); return { nombre: texto(c?.nombre, 40), lat: Math.round(l.lat * 100) / 100, lon: Math.round(l.lon * 100) / 100 }; };
const fecha = (x: unknown) => {
  const s = texto(x, 10), d = new Date(`${s}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(d.getTime())) throw new Error('Esa fecha no es válida.');
  return s;
};

/** Arma el hecho de nuevo solo con los campos conocidos: lo que llega de internet no es de fiar. */
export function limpiar(x: unknown): Datos {
  if (!x || typeof x !== 'object') throw new Error('Dato inválido.');
  const d = x as Record<string, unknown>;
  switch (d.tipo) {
    case 'persona': return { tipo: 'persona', nombre: texto(d.nombre, 40), celular: texto(d.celular, 15), rol: rol(d.rol), condiciones: numero(d.condiciones), ...(d.comunidad !== undefined && { comunidad: comunidad(d.comunidad) }) };
    case 'nombrar': case 'sacar': return { tipo: d.tipo, persona: id(d.persona), si: si(d.si) };
    case 'papel': return { tipo: 'papel', rol: rol(d.rol), ...(d.nombre !== undefined && { nombre: texto(d.nombre, 40) }), condiciones: numero(d.condiciones) };
    case 'perfil': return { tipo: 'perfil', nombre: texto(d.nombre, 40), celular: texto(d.celular, 15), ...(d.finca !== undefined && { finca: texto(d.finca, 40) }) };
    case 'ubicar': return { tipo: 'ubicar', lat: grados(d.lat), lon: grados(d.lon) };
    case 'camino': return { tipo: 'camino', salida: fecha(d.salida), puntos: texto(d.puntos, 3000) };
    case 'oferta': return {
      tipo: 'oferta', id: id(d.id), producto: texto(d.producto, 60), variedad: texto(d.variedad, 160), medida: texto(d.medida, 40), precio: numero(d.precio), cantidad: numero(d.cantidad), dura: texto(d.dura, 10),
      ...(d.permiso !== undefined && { permiso: si(d.permiso) }), ...(d.frio !== undefined && { frio: texto(d.frio, 20) }),
      ...(d.sacrificio !== undefined && { sacrificio: texto(d.sacrificio, 20) }), ...(d.foto !== undefined && { foto: id(d.foto) }),
      ...(d.desde !== undefined && { desde: fecha(d.desde) }), ...(d.hasta !== undefined && { hasta: fecha(d.hasta) }),
    };
    case 'pedido': {
      const codigo = texto(d.codigo, 4);
      if (!/^\d{4}$/.test(codigo)) throw new Error('Dato inválido.');
      return { tipo: 'pedido', salida: fecha(d.salida), direccion: texto(d.direccion, 120), codigo,
        ...(d.lugar !== undefined && { lugar: punto(d.lugar) }),
        items: lista(d.items, (i) => { const r = i as Record<string, unknown> | null; return { oferta: id(r?.oferta), cantidad: numero(r?.cantidad) }; }) };
    }
    case 'parar': return { tipo: 'parar', oferta: id(d.oferta), motivo: texto(d.motivo, 40) };
    case 'seguir': return { tipo: 'seguir', oferta: id(d.oferta) };
    case 'borrar': return { tipo: 'borrar' };
    case 'cancelar': return { tipo: 'cancelar', pedido: id(d.pedido) };
    case 'cerrar': return { tipo: 'cerrar', salida: fecha(d.salida) };
    case 'tomar': return { tipo: 'tomar', salida: fecha(d.salida), ...(d.valor !== undefined && { valor: numero(d.valor) }), ...(d.km !== undefined && { km: numero(d.km) }), ...(d.cupo !== undefined && { cupo: numero(d.cupo) }) };
    case 'soltar': return { tipo: 'soltar', salida: fecha(d.salida) };
    case 'dias': return { tipo: 'dias', dias: lista(d.dias, numero) };
    case 'recoger': return { tipo: 'recoger', salida: fecha(d.salida), finca: id(d.finca), rechazados: lista(d.rechazados, id) };
    case 'entregar': return { tipo: 'entregar', pedido: id(d.pedido), codigo: texto(d.codigo, 4) };
    case 'recibir': return { tipo: 'recibir', pedido: id(d.pedido), malos: lista(d.malos, malo) };
    case 'reclamar': return { tipo: 'reclamar', pedido: id(d.pedido), malo: malo(d.malo) };
    case 'pasar': return { tipo: 'pasar', pedido: id(d.pedido), oferta: id(d.oferta) };
    case 'devuelto': return { tipo: 'devuelto', pedido: id(d.pedido), de: d.de === 'envio' ? 'envio' : id(d.de) };
    case 'responder': {
      const causa = (['finca', 'viaje', 'comprador'] as Causa[]).find((x) => x === d.causa);
      if (!causa) throw new Error('Dato inválido.');
      return { tipo: 'responder', pedido: id(d.pedido), oferta: id(d.oferta), causa };
    }
    case 'repuesto': return { tipo: 'repuesto', salida: fecha(d.salida), valor: numero(d.valor) };
    case 'pagar': return { tipo: 'pagar', pedido: id(d.pedido), a: d.a === 'envio' ? 'envio' : id(d.a) };
    case 'cobrar': return { tipo: 'cobrar', pedido: id(d.pedido), llego: si(d.llego), ...(d.de !== undefined && { de: d.de === 'envio' ? 'envio' as const : 'producto' as const }) };
    default: throw new Error('Dato inválido.');
  }
}

/** En vez de la llave, para una cuenta borrada: ninguna llave da esto, y el celular se entera aunque pierda la respuesta. */
const BORRADA = 'borrada';
/** Por persona. Un viaje entero no llega ni a cien: esto solo frena a quien quiera llenar la comunidad de basura. */
const AL_DIA = 300, NOES = 300, OFERTAS = 150;

export class Red {
  estado = vacio();
  hechos: Hecho[] = [];
  llaves: Map<string, string>;
  /** Lo que ya se contestó que no, por autor e id: así nadie quema los ids de otro. */
  noes: Map<string, string>;
  constructor(hechos: Hecho[] = [], llaves: [string, string][] = [], noes: { id: string; autor: string; motivo: string }[] = []) {
    this.llaves = new Map(llaves);
    this.noes = new Map(noes.map((x) => [`${x.autor} ${x.id}`, x.motivo]));
    for (const h of hechos) this.sumar(h);
  }
  private sumar(h: Hecho) { aplicar(this.estado, h); this.hechos.push(h); }

  /** Recibe lo que un celular tiene pendiente. Devuelve lo nuevo que hay que guardar y lo que no se pudo. */
  recibir(todas: Llave[], entrantes: Entrante[], ahora: number, prueba = false) {
    if (todas.some((p) => !this.llaves.has(p.id) && !p.nueva)) throw new SinPermiso('Para crear la cuenta hace falta señal.');
    // La cuenta se pasó a otro celular: este deja de verla, pero sus otras cuentas siguen.
    const fuera = todas.filter((p) => (this.llaves.get(p.id) ?? p.hash) !== p.hash).map((p) => p.id), personas = todas.filter((p) => !fuera.includes(p.id));
    const mias = new Map(personas.map((p) => [p.id, p]));
    const nuevos: Hecho[] = [], llaves: [string, string][] = [], rechazados: { id: string; motivo: string }[] = [];
    const noes: { id: string; autor: string; motivo: string }[] = [], borra: string[] = [];
    const cuenta = (lista: Iterable<string>) => { const m = new Map<string, number>(); for (const a of lista) m.set(a, (m.get(a) ?? 0) + 1); return m; };
    const hoyVan = cuenta(this.hechos.filter((h) => h.ts > ahora - 86400000).map((h) => h.autor)), nos = cuenta([...this.noes.keys()].map((k) => k.split(' ')[0]));
    for (const x of entrantes) {
      let guardable: string | undefined;
      try {
        const datos = limpiar(x.datos), autor = datos.tipo === 'persona' ? '' : x.autor, dueno = datos.tipo === 'persona' ? x.id : x.autor;
        if (!mias.has(dueno)) throw new Error('Este celular no puede usar esa cuenta.');
        const ya = this.hechos.find((h) => h.id === x.id);
        // El celular puede reenviar algo que sí llegó, si se cayó la señal antes de la respuesta.
        if (ya) { if (ya.autor !== autor) throw new Error('Dato inválido.'); continue; }
        // Un no es para siempre: un sobre repetido días después no revive lo que ya se dijo que no entró.
        const no = this.noes.get(`${autor} ${x.id}`);
        if (no !== undefined) { rechazados.push({ id: x.id, motivo: no }); continue; }
        if (autor && datos.tipo !== 'borrar' && (hoyVan.get(autor) ?? 0) >= AL_DIA) throw new Error('Hoy ya hiciste muchos cambios. Sigue mañana.');
        if (datos.tipo !== 'persona' && esId(x.id) && (nos.get(autor) ?? 0) < NOES) guardable = x.id;
        if (datos.tipo === 'oferta' && !this.estado.ofertas[datos.id] && Object.values(this.estado.ofertas).filter((o) => o.finca === autor).length >= OFERTAS) throw new Error('Ya tienes muchos productos. Cambia uno de los que tienes.');
        if (datos.tipo === 'persona' && datos.rol === 'promotor' && !mias.get(dueno)!.promotor && !(datos.comunidad && mias.get(dueno)!.funda)) throw new Error('Líder se vuelve quien crea la comunidad, o a quien nombre un líder.');
        if (datos.tipo === 'cerrar' && !prueba) throw new Error('Los pedidos cierran solos dos días antes a las 6 p. m.');
        if (datos.tipo === 'borrar' && porCerrar(this.estado, autor, ahora).length) throw new Error('Tu cuenta no se borró: todavía hay un pedido sin terminar.');
        // Vale la hora en que llega al servidor: nadie pide después del cierre cambiando la hora del celular.
        const h: Hecho = { id: id(x.id), ts: Math.max(ahora, (this.hechos.at(-1)?.ts ?? 0) + 1), autor, datos };
        this.sumar(h); nuevos.push(h); hoyVan.set(autor, (hoyVan.get(autor) ?? 0) + 1);
        if (datos.tipo === 'borrar') { this.llaves.set(autor, BORRADA); borra.push(autor); }
        if (datos.tipo === 'persona') { const hash = mias.get(h.id)!.hash; this.llaves.set(h.id, hash); llaves.push([h.id, hash]); }
      } catch (e) {
        const motivo = (e as Error).message;
        // Solo texto: un id raro no puede tumbar el pedido después de haber aceptado otros.
        rechazados.push({ id: typeof x?.id === 'string' ? x.id : '', motivo });
        // Solo los no de las reglas: ni un dato mal armado ni una falla del programa (TypeError).
        if (guardable && (e as Error).constructor === Error && motivo !== 'Dato inválido.') {
          this.noes.set(`${x.autor} ${guardable}`, motivo); noes.push({ id: guardable, autor: x.autor, motivo }); nos.set(x.autor, (nos.get(x.autor) ?? 0) + 1);
        }
      }
    }
    let tachados: Hecho[] = [], sobran: string[] = [];
    if (borra.length) {
      const antes = this.hechos;
      // Un motivo viejo puede nombrar a la finca que se fue.
      for (const k of this.noes.keys()) this.noes.set(k, 'No entró.');
      this.hechos = borra.reduce(tachar, antes);
      this.estado = calcular(this.hechos).estado;
      const quedan = new Set(this.hechos.map((h) => h.id)), iguales = new Set(antes);
      tachados = this.hechos.filter((h) => !iguales.has(h)); sobran = antes.filter((h) => !quedan.has(h.id)).map((h) => h.id);
    }
    const borradas = todas.map((p) => p.id).filter((p) => this.llaves.get(p) === BORRADA);
    return { nuevos, llaves: llaves.filter(([p]) => !borra.includes(p)), rechazados, noes, fuera: [...new Set([...fuera, ...borradas])], borradas, borra, tachados, sobran };
  }

  /** Si una de esas personas va llevando ese viaje ahora. Solo entonces se guarda por dónde va. */
  va(personas: string[], x: unknown, ahora: number): Voy | undefined {
    try {
      const r = x as Record<string, unknown> | null, salida = fecha(r?.salida), t = this.estado.salidas[salida]?.transportador;
      const v: Voy = { salida, lat: grados(r?.lat), lon: grados(r?.lon), ts: ahora };
      return t && personas.includes(t) && this.enCamino(salida, ahora) ? v : undefined;
    } catch { return; }
  }
  /** El día del viaje o el siguiente, y todavía queda algo por entregar. */
  enCamino(salida: string, ahora: number) {
    return !!this.estado.salidas[salida]?.transportador && (salida === hoy(ahora) || salida === hoy(ahora - 86400000)) && estaCerrada(this.estado, salida, ahora) && !noVa(this.estado, salida, ahora) && cuentas(this.estado, salida).sale && pedidosDe(this.estado, salida).some((p) => p.estado === 'pedido');
  }
  /**
   * El comprador ve el punto solo cuando ya se recogió en todas las fincas, y no mientras el carro está en la casa que marcó otro: el punto diría dónde quedan.
   * La finca sabe a cuántos kilómetros viene. Ve el punto cuando ya está cerca de ella y lejos de las demás, si todas están marcadas: así tampoco dice dónde quedan.
   */
  viene(personas: string[], voy: Voy[], ahora: number): Record<string, Viene> {
    const yo = new Set(personas), e = this.estado, r: Record<string, Viene> = {};
    for (const { salida, ts, lat, lon } of voy) {
      if (!this.enCamino(salida, ahora)) continue;
      const pendientes = pedidosDe(e, salida).filter((p) => p.estado === 'pedido'), faltan = fincasDe(e, salida).filter((f) => !e.salidas[salida].recogidas.includes(f)), aqui = { lat, lon };
      const mio = pendientes.some((p) => yo.has(p.comprador)), finca = faltan.find((f) => yo.has(f) && e.personas[f]?.lugar);
      if (mio && !faltan.length) {
        const ajena = pedidosDe(e, salida).some((p) => !yo.has(p.comprador) && p.lugar && distancia(aqui, p.lugar) < 0.3);
        r[salida] = { ts, faltan: pendientes.length, ...(!ajena && { lugar: aqui }) };
      }
      else if (finca) {
        const km = distancia(aqui, e.personas[finca].lugar!), otra = fincasDe(e, salida).some((f) => { const l = e.personas[f]?.lugar; return f !== finca && (!l || distancia(aqui, l) < 1); });
        r[salida] = { ts, km: Math.round(km), ...(km <= 5 && !otra && { lugar: aqui }) };
      }
      // Seguir el carro de cerca también diría dónde queda cada finca.
      if (personas.some((p) => e.personas[p]?.roles.includes('promotor'))) r[salida] = { lugar: aproximar(aqui), ...(r[salida] ?? { ts }) };
    }
    return r;
  }

  /**
   * Los hechos que puede ver un celular. Los demás compradores salen sin nombre, dirección, código ni pagos.
   * El promotor ve nombres, teléfonos y pagos para poder ayudar, pero no direcciones ni códigos de entrega.
   * shortcut: manda toda la historia cuando algo cambia; al pasar de unos miles de hechos, mandar solo lo nuevo.
   */
  vista(personas: string[], ahora: number): Hecho[] {
    if (!personas.length) return [];
    const promotor = personas.some((p) => this.estado.personas[p]?.roles.includes('promotor')), lleva = promotor || personas.some((p) => { const x = this.estado.personas[p]; return x && !x.fuera && x.roles.includes('transportador'); });
    const yo = new Set(personas), { pedidos, salidas } = this.estado, conocidos = new Set(personas), telefono = new Set(personas), cerca = new Set<string>(), vivos = new Set<string>(), misViajes = new Set<string>(), recojo = new Set<string>();
    // Un viaje que no salió se acaba ahí: nadie sigue viendo direcciones, salvo que falte devolver un envío.
    const vivo = (p: Pedido) => p.estado !== 'cancelado' && !terminado(this.estado, p) && !(noVa(this.estado, p.salida, ahora) && !p.tiene);
    // Antes de cerrar, cualquiera toma un viaje y lo suelta: los datos para recoger y entregar salen cuando ya es seguro.
    const firme = (s: string) => estaCerrada(this.estado, s, ahora) && cuentas(this.estado, s).sale && !noVa(this.estado, s, ahora);
    for (const p of Object.values(pedidos)) {
      const fincas = Object.keys(p.pagos), t = salidas[p.salida]?.transportador;
      const soyC = yo.has(p.comprador), soyT = !!t && yo.has(t), soyF = fincas.some((f) => yo.has(f));
      // Quien soltó el viaje con plata de envíos y el comprador se necesitan hasta que quede devuelta o entregada.
      if (p.tiene && (soyC || yo.has(p.tiene))) for (const x of [p.comprador, p.tiene]) { conocidos.add(x); telefono.add(x); }
      if (t && (soyT || (p.tiene && yo.has(p.tiene)))) for (const x of [t, ...(p.tiene ? [p.tiene] : [])]) telefono.add(x);
      if (!soyC && !soyT && !soyF) continue;
      cerca.add(p.id);
      const lleva = soyT && firme(p.salida);
      if (lleva && p.estado === 'pedido') for (const f of fincas) recojo.add(f);
      if (soyF || soyT) misViajes.add(p.salida);
      const ve = [...(soyC || soyF || lleva ? [p.comprador] : []), t, ...(soyC || lleva ? fincas : [])].filter((x) => x !== undefined);
      for (const x of ve) { conocidos.add(x); if (vivo(p)) telefono.add(x); }
      if (soyC || (lleva && vivo(p))) vivos.add(p.id);
    }
    // El tope del transportador se reparte entre las fincas del viaje: cada una necesita saber cuánto se dañó en todo el viaje, sin fotos ni nombres.
    // Quien soltó un viaje sigue viendo los pagos de esos envíos: así sabe cuándo ya no debe nada.
    const deEnvio = (p: string) => salidas[pedidos[p].salida]?.antes?.some((x) => yo.has(x));
    const delViaje = (p: string) => misViajes.has(pedidos[p].salida);
    const conoce = (x: string) => promotor || conocidos.has(x) || !!this.estado.personas[x]?.roles.includes('promotor'), veNombre = (x: string) => conoce(x) || this.estado.personas[x].roles.some((r) => r !== 'comprador'), veCelular = (x: string) => promotor || telefono.has(x);
    // Fincas que dijeron su propio nombre solo para comprar: el de la finca es público, el suyo no.
    const reservados = new Set(this.hechos.flatMap(({ autor, datos: d }) => (d.tipo === 'papel' && d.rol === 'comprador' && d.nombre ? [autor] : [])));
    return this.hechos.flatMap((h): Hecho[] => {
      const d = h.datos;
      switch (d.tipo) {
        case 'persona': return [{ ...h, datos: { ...d, nombre: veNombre(h.id) ? d.nombre : 'Comprador', celular: veCelular(h.id) ? d.celular : '' } }];
        // Con `finca`, el nombre pudo decirse en `papel` y sigue la regla de allá; sin ella, es el mismo de `persona`.
        case 'perfil': return [{ ...h, datos: { ...d, nombre: (d.finca !== undefined && reservados.has(h.autor) ? conoce : veNombre)(h.autor) ? d.nombre : 'Comprador', celular: veCelular(h.autor) ? d.celular : '' } }];
        // El nombre de una persona que nació como finca tampoco se le muestra a cualquiera.
        case 'papel': return [d.rol !== 'comprador' || conoce(h.autor) || !d.nombre ? h : { ...h, datos: { ...d, nombre: 'Comprador' } }];
        // Cualquiera puede entrar y decir que lleva carga: el punto exacto, solo a quien ya va a recoger ahí.
        case 'ubicar': return yo.has(h.autor) || recojo.has(h.autor) ? [h] : lleva ? [{ ...h, datos: { tipo: 'ubicar', ...aproximar(d) } }] : [];
        // El recorrido pasa por las puertas de las fincas: solo le sirve a quien lo grabó.
        case 'camino': return yo.has(h.autor) ? [h] : [];
        // Los kilómetros dirían qué tan lejos queda la finca.
        case 'tomar': { const { km, ...resto } = d; return [lleva || km === undefined ? h : { ...h, datos: resto }]; }
        case 'pedido': { const { lugar, ...resto } = d; return [vivos.has(h.id) ? h : { ...h, datos: { ...resto, direccion: 'Reservada', codigo: '' } }]; }
        case 'entregar': return promotor || cerca.has(d.pedido) || delViaje(d.pedido) ? [vivos.has(d.pedido) ? h : { ...h, datos: { ...d, codigo: '' } }] : [];
        case 'recibir': return promotor || cerca.has(d.pedido) ? [h] : delViaje(d.pedido) ? [{ ...h, datos: { ...d, malos: d.malos.map(({ foto, ...m }) => m) } }] : [];
        case 'reclamar': { const { foto, ...m } = d.malo; return promotor || cerca.has(d.pedido) ? [h] : delViaje(d.pedido) ? [{ ...h, datos: { ...d, malo: m } }] : []; }
        case 'pasar': return promotor ? [h] : [];
        case 'responder': return promotor || cerca.has(d.pedido) || delViaje(d.pedido) ? [h] : [];
        case 'repuesto': return promotor || misViajes.has(d.salida) ? [h] : [];
        case 'pagar': return promotor || cerca.has(d.pedido) || (d.a === 'envio' && deEnvio(d.pedido)) ? [h] : [];
        case 'cobrar': return promotor || cerca.has(d.pedido) || (d.de === 'envio' && deEnvio(d.pedido)) ? [h] : [];
        case 'devuelto': return promotor || cerca.has(d.pedido) || (d.de === 'envio' && deEnvio(d.pedido)) ? [h] : [];
        default: return [h];
      }
    });
  }
}
