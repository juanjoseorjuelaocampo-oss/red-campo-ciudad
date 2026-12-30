// Todo lo que pasa se guarda como un hecho. El estado siempre se calcula desde los hechos,
// así dos celulares que juntan sus hechos llegan al mismo resultado.

// Cifras supuestas: se cambian aquí cuando un transportador diga cuánto cobra.
export const CIFRAS = { viaje: 90000, promotor: 20000, entregas: 14, adicional: 2000, envioMaximo: 12000, base: 30000, km: 1500 };

export type Rol = 'comprador' | 'campesino' | 'transportador' | 'promotor';
export const DANINO = 'Puede hacer daño';
export const MOTIVOS = [DANINO, 'Está llegando dañado', 'No es lo que ofreció'];
export type Lugar = { lat: number; lon: number; /** No es el punto exacto, solo la zona. */ aprox?: true };
const RAD = Math.PI / 180;
/** Kilómetros en línea recta. */
export function distancia(a: Lugar, b: Lugar): number {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export type Persona = { id: string; nombre: string; celular: string;
  /** El papel con el que entró. En `yo` es el que está usando ahora; para saber si alguien puede algo se mira `roles`. */
  rol: Rol; roles: Rol[];
  /** Nombre de la finca, si es distinto al de la persona. Se lee con `nombreFinca`. */
  finca?: string;
  /** Dónde queda la finca. A quien no va a recoger ahí le llega aproximado (`aproximar`). */
  lugar?: Lugar;
  /** Días de la semana en que la finca entrega, 0 es domingo. Sin esto, todos. */
  dias?: number[];
  /** Desde cuándo está en la comunidad. */
  desde?: number;
  /** Un líder le ofreció ser líder y todavía no acepta. */
  nombrado?: true;
  /** Un líder lo sacó: termina lo que tiene andando, pero no empieza nada nuevo. */
  fuera?: true;
  /** Pidió borrar sus datos: queda solo para que las cuentas de los demás cuadren. */
  borrada?: true;
};
export type Oferta = {
  id: string; finca: string; producto: string; variedad: string; medida: string; precio: number; cantidad: number;
  dura: string; permiso?: boolean; frio?: string; sacrificio?: string; foto?: string;
  /** Desde y hasta qué día hay cosecha. Sin esto, siempre. */
  desde?: string; hasta?: string;
  /** Por qué se paró la venta. La finca puede pararla; solo el promotor la vuelve a abrir. */
  parada?: string;
};
export type Renglon = { oferta: string; cantidad: number };
export const QUE_PASO = ['Está dañado', 'Falta', 'Pesa menos', 'No es lo que pedí'];
export type Malo = Renglon & { que: string; foto?: string };
/** De quién fue: de la finca, del viaje, o de nadie porque llegó bien y el comprador sí lo paga. */
export type Causa = 'finca' | 'viaje' | 'comprador';
export type Item = Renglon & { finca: string; nombre: string; medida: string; precio: number; estado: 'bien' | 'rechazado' | 'parado';
  /** Lo que el comprador dijo que llegó mal. Sin `causa`, todavía se está revisando. */
  reclamo?: Omit<Malo, 'oferta'> & { causa?: Causa;
    /** Promotores que no pueden decidirlo porque es de su familia. */
    no?: string[] } };
export type Pago = 'falta' | 'dicho' | 'llego' | 'no llego';
export type Pedido = {
  id: string; salida: string; comprador: string; direccion: string; lugar?: Lugar; codigo: string; nuevo: boolean; items: Item[];
  estado: 'pedido' | 'cancelado' | 'entregado' | 'recibido'; envio: Pago; pagos: Record<string, Pago>;
  /** Lo que cada finca confirmó que le llegó. */
  pagado: Record<string, number>;
  /** Lo que el comprador dijo que le pagó a cada finca y ella todavía no confirma. */
  dicho: Record<string, number>;
  /** Cuándo lo revisó: desde ahí tiene un día para contar algo que vio después. */
  revisado?: number;
  /** Quien tiene la plata del envío sin haber llevado el pedido: soltó el viaje después de cobrar. */
  tiene?: string;
};
export type Salida = { id: string; cerrada: boolean; transportador?: string;
  /** Lo que cobra el transportador. Quien ya iba a bajar puede cobrar menos. */
  valor?: number;
  /** Los kilómetros que midió la app al decir que bajaba. Con esto y el valor se aprende cuánto se cobra. */
  km?: number;
  /** Cuántos pedidos le caben. Sin esto, no hay tope. */
  cupo?: number;
  /** Los transportadores que soltaron este viaje. */
  antes?: string[]; recogidas: string[];
  /** Lo que el transportador ya le pagó a cada finca por lo que se dañó en el viaje. */
  repuesto?: Record<string, number> };

export type Datos =
  | { tipo: 'persona'; nombre: string; celular: string; rol: Rol; condiciones: number;
    /** Solo la primera persona: funda la comunidad y queda de líder. */
    comunidad?: { nombre: string } & Lugar }
  /** Un líder ofrece ser líder a otro, que acepta con `papel`. Con `si: false`, quien fundó se lo quita. */
  | { tipo: 'nombrar'; persona: string; si: boolean }
  /** Un líder saca a alguien, o lo deja volver. */
  | { tipo: 'sacar'; persona: string; si: boolean }
  | ({ tipo: 'oferta' } & Omit<Oferta, 'finca' | 'parada'>)
  | { tipo: 'parar'; oferta: string; motivo: string }
  | { tipo: 'seguir'; oferta: string }
  | { tipo: 'pedido'; salida: string; direccion: string; lugar?: Lugar; codigo: string; items: Renglon[] }
  | { tipo: 'cancelar'; pedido: string }
  | { tipo: 'cerrar'; salida: string }
  /** Suma un papel a una cuenta que ya existe. `nombre`: el de la finca, o el de la persona si la cuenta nació como finca. */
  | { tipo: 'papel'; rol: Rol; nombre?: string; condiciones: number }
  /** Cambia los datos de quien lo manda. `finca`: solo si su nombre va aparte del de la persona. */
  | { tipo: 'perfil'; nombre: string; celular: string; finca?: string }
  | ({ tipo: 'ubicar' } & Lugar)
  /** El recorrido que grabó el transportador, para las veredas que no salen en el mapa. */
  | { tipo: 'camino'; salida: string; puntos: string }
  | { tipo: 'dias'; dias: number[] }
  | { tipo: 'tomar'; salida: string; valor?: number; km?: number; cupo?: number }
  | { tipo: 'soltar'; salida: string }
  | { tipo: 'recoger'; salida: string; finca: string; rechazados: string[] }
  | { tipo: 'entregar'; pedido: string; codigo: string }
  | { tipo: 'recibir'; pedido: string; malos: Malo[] }
  /** La finca o el transportador aceptan que fue suyo; si ninguno lo hace, decide el promotor. */
  | { tipo: 'responder'; pedido: string; oferta: string; causa: Causa }
  /** Algo que el comprador vio después de revisar. Tiene un día. */
  | { tipo: 'reclamar'; pedido: string; malo: Malo }
  /** El promotor deja el caso a otro promotor, porque es de su familia. */
  | { tipo: 'pasar'; pedido: string; oferta: string }
  /** El comprador confirma que le devolvieron plata: una finca, o el envío. */
  | { tipo: 'devuelto'; pedido: string; de: string }
  /** La finca confirma lo que le pagó el transportador por lo dañado. */
  | { tipo: 'repuesto'; salida: string; valor: number }
  /** Borra los datos de quien lo manda. Antes hay que mirar `porCerrar`; aquí no, porque los demás solo ven una parte. */
  | { tipo: 'borrar' }
  | { tipo: 'pagar'; pedido: string; a: string }
  | { tipo: 'cobrar'; pedido: string; llego: boolean; de?: 'envio' | 'producto' };
export type Hecho = { id: string; ts: number; autor: string; datos: Datos };

export type Estado = {
  personas: Record<string, Persona>; ofertas: Record<string, Oferta>;
  pedidos: Record<string, Pedido>; salidas: Record<string, Salida>;
  /** Recorridos grabados, uno por salida. Se leen con `descodificar`. */
  caminos: Record<string, string>;
  comunidad?: { nombre: string; fundador?: string };
};

const HORA = 3600000, DIA = 24 * HORA;
// Todo va en hora de Colombia (UTC-5, sin horario de verano), esté donde esté el celular o el servidor.
const medianoche = (salida: string) => Date.parse(`${salida}T00:00:00-05:00`);
const fecha = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** «sábado 9» */
export const elDiaDe = (salida: string) => `${SEMANA[diaSemana(salida)]} ${Number(salida.slice(8))}`;
export const diaSemana = (salida: string) => new Date(`${salida}T00:00:00Z`).getUTCDay();
/** Los pedidos cierran dos días antes a las 6 p. m.: la finca tiene un día entero para cortar lo vendido. */
export const corte = (salida: string) => medianoche(salida) - 2 * DIA + 18 * HORA;
export const estaCerrada = (e: Estado, salida: string, ts: number) => !!e.salidas[salida]?.cerrada || ts >= corte(salida);
/** El viaje de ese día ya no va: faltaron pedidos, o pasó el día y nadie lo llevó. */
export const noVa = (e: Estado, salida: string, ts: number) =>
  estaCerrada(e, salida, ts) && (!cuentas(e, salida).sale || (!e.salidas[salida]?.transportador && ts >= medianoche(salida) + DIA));
/** Los próximos 7 días que todavía alcanzan a recibir pedidos. */
export function proximos(ts: number) {
  const hoy = Date.parse(fecha(ts - 5 * HORA));
  return Array.from({ length: 10 }, (_, i) => fecha(hoy + i * DIA)).filter((d) => corte(d) > ts).slice(0, 7);
}
/** El primer sábado que todavía recibe pedidos. El sábado se abre siempre, aunque nadie haya dicho que baja. */
export function salidaAbierta(e: Estado, ts: number) {
  const hoy = new Date(ts - 5 * HORA);
  let dia = hoy.getTime() + ((6 - hoy.getUTCDay() + 7) % 7) * DIA;
  const id = () => new Date(dia).toISOString().slice(0, 10);
  while (estaCerrada(e, id(), ts)) dia += 7 * DIA;
  return id();
}
/** Los días que un comprador puede escoger: el sábado y los que un transportador dijo que baja. */
export const salidasAbiertas = (e: Estado, ts: number) =>
  [...new Set([salidaAbierta(e, ts), ...proximos(ts).filter((d) => e.salidas[d]?.transportador && !estaCerrada(e, d, ts))])].sort();
export const hoy = (ts: number) => fecha(ts - 5 * HORA);
/** Si ese día ya hay cosecha y todavía no se acaba. */
export const enFecha = (o: Pick<Oferta, 'desde' | 'hasta'>, salida: string) => (!o.desde || salida >= o.desde) && (!o.hasta || salida <= o.hasta);
/** Domingo y sábado de una semana, contando desde esta. */
export const semanaEn = (ts: number, n: number) => { const s = Date.parse(semana(hoy(ts))) + n * 7 * DIA; return { desde: fecha(s - 6 * DIA), hasta: fecha(s) }; };
export const entrega = (e: Estado, finca: string, salida: string) => e.personas[finca]?.dias?.includes(diaSemana(salida)) ?? true;

export const nombreFinca = (e: Estado, id: string) => e.personas[id]?.finca ?? e.personas[id]?.nombre ?? '';
const porKm = (km: number) => CIFRAS.base + CIFRAS.km * km;
/** Los últimos viajes hechos en que el transportador puso su precio. */
export const cobrados = (e: Estado) => Object.values(e.salidas).filter((s) => s.km && s.valor && s.recogidas.length).sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 10);
export const APRENDE = 3;
/**
 * Lo que se le sugiere cobrar al transportador. Empieza con cifras supuestas; con `APRENDE` viajes hechos se corrige con lo que de verdad se cobró.
 * shortcut: un solo transportador puede mover la sugerencia; cuando haya varios, contar uno por persona.
 */
export function sugerido(km: number, e: Estado) {
  const v = cobrados(e).map((s) => s.valor! / porKm(s.km!)).sort((a, b) => a - b), m = v.length >> 1;
  const factor = v.length < APRENDE ? 1 : v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  return Math.min(CIFRAS.viaje, Math.ceil(porKm(km) * factor / 1000) * 1000);
}
export const costo = (n: number, valor = CIFRAS.viaje) => valor + CIFRAS.promotor + CIFRAS.adicional * Math.max(0, n - CIFRAS.entregas);
/** Lo que paga cada pedido, redondeado hacia arriba a la centena. */
export const envio = (n: number, valor?: number) => (n > 0 ? Math.ceil(costo(n, valor) / n / 100) * 100 : Infinity);
export const alcanza = (n: number, valor?: number) => envio(n, valor) <= CIFRAS.envioMaximo;
export const minimo = (valor?: number) => { let n = 1; while (!alcanza(n, valor)) n++; return n; };

/** Lo que se ofrece por un viaje que nadie ha tomado: lo que alcanzan a pagar los pedidos. Sube solo con cada pedido hasta el máximo. */
export const ofrecido = (n: number) => Math.max(CIFRAS.base, Math.min(CIFRAS.viaje, Math.floor((CIFRAS.envioMaximo * n - CIFRAS.promotor) / 1000) * 1000));

export const pedidosDe = (e: Estado, salida: string) => Object.values(e.pedidos).filter((p) => p.salida === salida && p.estado !== 'cancelado');
/** Las cuentas de un día, con lo que cobra su transportador. */
export function cuentas(e: Estado, salida: string) {
  const n = pedidosDe(e, salida).length, s = e.salidas[salida], valor = s?.valor ?? ofrecido(n), minimos = minimo(s?.valor ?? CIFRAS.base);
  return { n, valor, lleno: !!s?.cupo && n >= s.cupo, costo: costo(n, valor), envio: envio(n, valor), sale: alcanza(n, valor), minimo: minimos, faltan: Math.max(0, minimos - n) };
}
/** La cantidad de la finca es para la semana, de domingo a sábado, sin importar qué día se lleve. */
export const semana = (salida: string) => fecha(Date.parse(salida) + (6 - diaSemana(salida)) * DIA);
export const fincasDe = (e: Estado, salida: string) => [...new Set(pedidosDe(e, salida).flatMap((p) => p.items.filter((i) => i.estado !== 'parado').map((i) => i.finca)))];
export const quedan = (e: Estado, oferta: string, salida: string) =>
  e.ofertas[oferta]?.parada ? 0 : (e.ofertas[oferta]?.cantidad ?? 0) - Object.values(e.pedidos).filter((p) => p.estado !== 'cancelado' && semana(p.salida) === semana(salida)).flatMap((p) => p.items).filter((i) => i.oferta === oferta).reduce((s, i) => s + i.cantidad, 0);
/** Lo que el comprador debe leer antes de pedir: permiso, frío o sacrificio. Con esto no se agrega sin abrir el producto. */
export const conAviso = (o: Oferta) => o.permiso !== undefined || !!o.frio || !!o.sacrificio;
/** Si ese comprador puede pedir ese producto para ese día. */
export const sePuede = (e: Estado, o: Oferta, comprador: string, salida: string) => o.finca !== comprador && entrega(e, o.finca, salida) && enFecha(o, salida) && quedan(e, o.id, salida) > 0;
/** Lo de un pedido anterior que se puede volver a pedir para otro día, sin pasar de lo que queda. */
export const repetir = (e: Estado, p: Pedido, salida: string): Renglon[] => p.items.flatMap(({ oferta, cantidad }) => {
  const o = e.ofertas[oferta];
  return o && sePuede(e, o, p.comprador, salida) && !conAviso(o) ? [{ oferta, cantidad: Math.min(cantidad, quedan(e, oferta, salida)) }] : [];
});
const malas = (i: Item) => (i.reclamo && i.reclamo.causa !== 'comprador' ? i.reclamo.cantidad : 0);
export const totalFinca = (p: Pedido, finca: string) => p.items.filter((i) => i.finca === finca && i.estado === 'bien').reduce((s, i) => s + i.precio * (i.cantidad - malas(i)), 0);
/** Lo que le falta recibir a la finca de ese comprador. */
export const debe = (p: Pedido, finca: string) => totalFinca(p, finca) - (p.pagado[finca] ?? 0);
/** Lo que la finca le tiene que devolver al comprador por algo que ya había pagado. Se sabe cuando no queda nada en revisión. */
export const devuelve = (p: Pedido, finca: string) => (p.items.some((i) => i.finca === finca && i.reclamo && !i.reclamo.causa) ? 0 : Math.max(0, -debe(p, finca)));
/** Si todavía puede contar algo que vio después de revisar. */
export const puedeReclamar = (p: Pedido, ts: number) => p.estado === 'recibido' && ts <= (p.revisado ?? 0) + DIA;
export const reclamosDe = (e: Estado) => Object.values(e.pedidos).flatMap((p) => p.items.flatMap((i) => (i.reclamo ? [{ p, i, r: i.reclamo }] : [])));
/** Lo que el transportador le debe a cada finca por lo dañado: máximo la mitad de lo que gana, repartido según lo que perdió cada una. */
export function danos(e: Estado, salida: string) {
  const s = e.salidas[salida], v = cuentas(e, salida), pagado = s?.repuesto ?? {}, pierde: Record<string, number> = {};
  for (const i of pedidosDe(e, salida).flatMap((p) => p.items)) if (i.reclamo?.causa === 'viaje' && i.finca !== s?.transportador) pierde[i.finca] = (pierde[i.finca] ?? 0) + i.precio * i.reclamo.cantidad;
  for (const f in pierde) pierde[f] = Math.max(0, pierde[f] - (pagado[f] ?? 0));
  const total = Object.values(pierde).reduce((a, b) => a + b, 0), queda = Math.max(0, Math.floor((v.costo - CIFRAS.promotor) / 2) - Object.values(pagado).reduce((a, b) => a + b, 0));
  return Object.fromEntries(Object.entries(pierde).map(([f, x]) => [f, total <= queda ? x : Math.floor((x * queda) / total)]).filter(([, x]) => (x as number) > 0)) as Record<string, number>;
}
/** Ya nadie le debe nada a nadie en ese pedido. */
export const terminado = (e: Estado, p: Pedido) => p.estado === 'recibido' && p.envio === 'llego' && Object.keys(p.pagos).every((f) => debe(p, f) === 0)
  && p.items.every((i) => !i.reclamo || i.reclamo.causa) && !(p.items.some((i) => i.reclamo?.causa === 'viaje') && Object.keys(p.pagos).some((f) => danos(e, p.salida)[f]));
/** Pedidos que no dejan borrar una cuenta: alguien todavía cuenta con ella. A los 30 días ya no la amarran, aunque nadie haya confirmado. */
export const porCerrar = (e: Estado, id: string, ts: number) => Object.values(e.pedidos).filter((p) =>
  (p.comprador === id || p.pagos[id] || p.tiene === id || e.salidas[p.salida]?.transportador === id) && p.estado !== 'cancelado' && medianoche(p.salida) + 30 * DIA > ts
  && !(noVa(e, p.salida, ts) && !p.tiene) && !terminado(e, p));
const BORRADA = 'Cuenta borrada';
/** Reescribe los hechos sin los datos de esa persona. Deja lo necesario para que el resto se pueda volver a calcular igual. */
export function tachar(hechos: Hecho[], id: string) {
  const suyos = new Set(hechos.filter((h) => h.autor === id && h.datos.tipo === 'pedido').map((h) => h.id));
  return hechos.flatMap((h): Hecho[] => {
    const d = h.datos;
    if (d.tipo === 'persona') return [h.id === id ? { ...h, datos: { ...d, nombre: BORRADA, celular: '' } } : h];
    // El código lo guardan dos hechos y tienen que seguir iguales.
    if (d.tipo === 'entregar') return [suyos.has(d.pedido) ? { ...h, datos: { ...d, codigo: '' } } : h];
    if (h.autor !== id) return [h];
    switch (d.tipo) {
      case 'ubicar': case 'camino': return [];
      case 'papel': return [d.nombre ? { ...h, datos: { ...d, nombre: BORRADA } } : h];
      case 'perfil': return [{ ...h, datos: { ...d, nombre: BORRADA, celular: '', ...(d.finca && { finca: BORRADA }) } }];
      case 'pedido': { const { lugar, ...r } = d; return [{ ...h, datos: { ...r, direccion: 'Borrada', codigo: '' } }]; }
      case 'oferta': { const { foto, ...r } = d; return [{ ...h, datos: r }]; }
      case 'recibir': return [{ ...h, datos: { ...d, malos: d.malos.map(({ foto, ...m }) => m) } }];
      case 'reclamar': { const { foto, ...m } = d.malo; return [{ ...h, datos: { ...d, malo: m } }]; }
      default: return [h];
    }
  });
}
/** Las fotos que todavía hacen falta: la de cada producto y las de reclamos sin resolver. Las demás se borran. */
export const fotosVivas = (e: Estado) => [...Object.values(e.ofertas).map((o) => ({ foto: o.foto, de: o.finca })), ...reclamosDe(e).filter(({ r }) => !r.causa).map(({ p, r }) => ({ foto: r.foto, de: p.comprador }))]
  .filter((x): x is { foto: string; de: string } => !!x.foto);
export const totalProducto = (p: Pedido) => Object.keys(p.pagos).reduce((s, f) => s + totalFinca(p, f), 0);

/** Lo que un comprador tiene que saber de los productos parados en sus pedidos de las últimas dos semanas. */
export const alertas = (e: Estado, comprador: string, ahora: number) =>
  Object.values(e.pedidos).filter((p) => p.comprador === comprador && medianoche(p.salida) + 14 * DIA > ahora).flatMap((p) => p.items.flatMap((i) => {
    const recibido = p.estado === 'entregado' || p.estado === 'recibido';
    if (i.estado === 'parado') return [{ pedido: p.id, oferta: i.oferta, nombre: i.nombre, danino: e.ofertas[i.oferta].parada === DANINO, recibido: false }];
    return recibido && i.estado !== 'rechazado' && e.ofertas[i.oferta].parada === DANINO ? [{ pedido: p.id, oferta: i.oferta, nombre: i.nombre, danino: true, recibido }] : [];
  }));

function exige(ok: unknown, mensaje: string): asserts ok { if (!ok) throw new Error(mensaje); }
/** Cuadros de unos 2 km. Siempre da el mismo punto: repetirlo no ayuda a adivinar el de verdad. */
export const aproximar = ({ lat, lon }: Lugar): Lugar => ({ lat: Math.round(Math.round(lat / 0.02) * 2) / 100, lon: Math.round(Math.round(lon / 0.02) * 2) / 100, aprox: true });
export const esLider = (p?: Persona) => !!p?.roles.includes('promotor');
/** Quien compró, vendió o llevó no decide ese reclamo aunque sea líder. */
export const interesado = (e: Estado, p: Pedido, i: Item, id: string) => [p.comprador, i.finca, e.salidas[p.salida]?.transportador].includes(id);
/** Sin líder, lo puede ser quien ya lleva un mes: así nadie entra solo a ver los datos de todos. */
export const puedeLiderar = (e: Estado, yo: Persona, ts: number) => !esLider(yo) && !yo.fuera && (!!yo.nombrado || (!Object.values(e.personas).some(esLider) && ts - (yo.desde ?? ts) > 30 * DIA));
function soltarViaje(e: Estado, s: Salida) {
  const pedidos = pedidosDe(e, s.id), quien = s.transportador!;
  delete s.transportador; delete s.cupo;
  if (pedidos.length) (s.antes ??= []).push(quien);
  // Sin pedidos, el que venga pone su precio. Con pedidos se mantiene: la gente ya contó con ese.
  else { delete s.valor; delete s.km; }
  // La plata de los envíos la tiene quien se fue: se la pasa al que lo reemplace, y ese la confirma.
  for (const p of pedidos) if (p.envio === 'llego') { p.envio = 'dicho'; p.tiene ??= quien; }
}
const NUEVO: Datos['tipo'][] = ['oferta', 'pedido', 'tomar', 'papel'];
function enColombia(l: Lugar) { exige(l.lat > -4.5 && l.lat < 13.5 && l.lon > -82 && l.lon < -66.5, 'Ese lugar no queda en Colombia.'); }
const entero = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;

/** Aplica un hecho. Si no se puede, lanza un error escrito para la persona y no cambia nada. */
export function aplicar(e: Estado, { id, ts, autor, datos: d }: Hecho) {
  if (d.tipo === 'persona') {
    exige(!e.personas[id], 'Esa persona ya existe.');
    exige(d.nombre.trim(), 'Escribe el nombre.');
    exige(d.condiciones, 'Falta aceptar las condiciones.');
    if (d.comunidad) {
      exige(d.rol === 'promotor' && !Object.keys(e.personas).length, 'Esa comunidad ya existe.');
      exige(d.comunidad.nombre.trim(), 'Escribe el nombre de la comunidad.');
      enColombia(d.comunidad);
      e.comunidad = { nombre: d.comunidad.nombre.trim(), fundador: id };
    }
    e.personas[id] = { id, nombre: d.nombre.trim(), celular: d.celular, rol: d.rol, roles: [d.rol], desde: ts };
    return;
  }
  const yo = e.personas[autor];
  exige(yo, 'No encontramos a esa persona.');
  exige(!yo.borrada, 'Esa cuenta ya se borró.');
  exige(!yo.fuera || !NUEVO.includes(d.tipo), 'Un líder te sacó de la comunidad. Termina lo que tienes andando y habla con él.');
  const soy = (rol: Rol) => exige(yo.roles.includes(rol), `Esto lo hace el ${rol === 'promotor' ? 'líder' : rol}.`);
  const salidaDe = (s: string) => (e.salidas[s] ??= { id: s, cerrada: false, recogidas: [] });
  const pedidoDe = (p: string) => { const x = e.pedidos[p]; exige(x, 'No encontramos ese pedido.'); return x; };
  const revisar = (p: Pedido, m: Malo) => {
    const i = p.items.find((x) => x.oferta === m.oferta);
    exige(i?.estado === 'bien' && !i.reclamo && entero(m.cantidad) && m.cantidad <= i.cantidad, 'Revisa cuánto llegó mal.');
    exige(QUE_PASO.includes(m.que), 'Escoge qué pasó.');
    return () => { const { oferta, ...r } = m; i.reclamo = r; };
  };
  const manejo = (s: string) => { soy('transportador'); exige(e.salidas[s]?.transportador === autor, 'Este viaje es de otro transportador.'); };

  switch (d.tipo) {
    case 'oferta': {
      soy('campesino');
      exige(!e.ofertas[d.id] || e.ofertas[d.id].finca === autor, 'Ese producto es de otra finca.');
      exige(d.producto && d.medida, 'Falta decir qué es y cómo se vende.');
      exige(entero(d.precio), 'Escribe el precio.');
      exige(d.cantidad === 0 || entero(d.cantidad), 'Escribe cuánto tienes.');
      exige(!d.desde || !d.hasta || d.desde <= d.hasta, 'La cosecha no puede acabarse antes de empezar.');
      const { tipo, ...oferta } = d;
      const parada = e.ofertas[d.id]?.parada;
      e.ofertas[d.id] = { ...oferta, finca: autor, ...(parada && { parada }) };
      return;
    }
    case 'parar': {
      const o = e.ofertas[d.oferta];
      exige(o, 'No encontramos ese producto.');
      exige(yo.roles.includes('promotor') || o.finca === autor, 'Solo la finca o un líder pueden parar este producto.');
      exige(MOTIVOS.includes(d.motivo), 'Escoge por qué se para.');
      // La finca no puede tapar con otro motivo lo que ya paró el promotor.
      exige(!o.parada || yo.roles.includes('promotor'), 'Ese producto ya está parado.');
      o.parada = d.motivo;
      for (const p of Object.values(e.pedidos)) if (p.estado === 'pedido') {
        const suyos = p.items.filter((i) => i.oferta === d.oferta && i.estado === 'bien');
        for (const i of suyos) i.estado = 'parado';
        // Con los pedidos ya cerrados no se cancela: cambiaría el envío de los demás.
        if (suyos.length && !p.items.some((i) => i.estado === 'bien') && !estaCerrada(e, p.salida, ts)) p.estado = 'cancelado';
      }
      return;
    }
    case 'seguir': {
      soy('promotor');
      exige(e.ofertas[d.oferta]?.parada, 'Ese producto no está parado.');
      exige(e.ofertas[d.oferta].finca !== autor, 'Lo tuyo lo vuelve a abrir otro líder.');
      delete e.ofertas[d.oferta].parada;
      return;
    }
    case 'pedido': {
      soy('comprador');
      exige(!e.pedidos[id], 'Ese pedido ya existe.');
      exige(!estaCerrada(e, d.salida, ts), 'Los pedidos de ese día ya cerraron.');
      exige(salidasAbiertas(e, ts).includes(d.salida), 'Todavía no se reciben pedidos para ese día.');
      exige(!cuentas(e, d.salida).lleno, 'Ese viaje ya se llenó. Escoge otro día.');
      exige(d.direccion.trim(), 'Escribe dónde recibes.');
      if (d.lugar) enColombia(d.lugar);
      exige(d.items.length, 'Escoge al menos un producto.');
      exige(new Set(d.items.map((i) => i.oferta)).size === d.items.length, 'Hay un producto repetido.');
      const items = d.items.map(({ oferta, cantidad }): Item => {
        const o = e.ofertas[oferta];
        exige(o && entero(cantidad), 'Un producto ya no está disponible.');
        exige(o.finca !== autor, 'Eso es de tu propia finca.');
        exige(entrega(e, o.finca, d.salida), `${nombreFinca(e, o.finca)} no entrega ese día.`);
        exige(enFecha(o, d.salida), `Ese día no hay cosecha de ${o.producto}.`);
        exige(cantidad <= quedan(e, oferta, d.salida), `Ya no alcanza el producto: ${o.producto}. Quedan ${quedan(e, oferta, d.salida)}.`);
        return { oferta, cantidad, finca: o.finca, nombre: [o.producto, o.variedad].filter(Boolean).join(', '), medida: o.medida, precio: o.precio, estado: 'bien' };
      });
      salidaDe(d.salida);
      e.pedidos[id] = {
        id, salida: d.salida, comprador: autor, direccion: d.direccion.trim(), ...(d.lugar && { lugar: d.lugar }), codigo: d.codigo, items, estado: 'pedido', envio: 'falta', pagado: {}, dicho: {},
        nuevo: !Object.values(e.pedidos).some((p) => p.comprador === autor && (p.estado === 'entregado' || p.estado === 'recibido')),
        pagos: Object.fromEntries(items.map((i) => [i.finca, 'falta' as Pago])),
      };
      return;
    }
    case 'cancelar': {
      const p = pedidoDe(d.pedido);
      exige(p.comprador === autor, 'Ese pedido es de otra persona.');
      exige(p.estado === 'pedido' && !estaCerrada(e, p.salida, ts), 'Ya no se puede cancelar: los pedidos cerraron.');
      p.estado = 'cancelado';
      return;
    }
    case 'cerrar': salidaDe(d.salida).cerrada = true; return;
    case 'tomar': {
      soy('transportador');
      const antes = e.salidas[d.salida], lista = estaCerrada(e, d.salida, ts), v = cuentas(e, d.salida);
      if (antes?.transportador) {
        // Quien ya lo tiene puede cobrar menos para que alcance a salir. Nunca más: a la gente ya se le dijo cuánto.
        exige(antes.transportador === autor, 'Ese viaje ya lo tomó alguien.');
        exige(!lista && entero(d.valor) && d.valor < v.valor, 'Solo puedes bajar lo que cobras, y antes de que cierren los pedidos.');
        antes.valor = d.valor;
        return;
      }
      // Con los pedidos cerrados, o en reemplazo de otro, vale lo que ya se le dijo a la gente.
      const valor = lista || antes?.valor ? v.valor : d.valor ?? v.valor;
      exige(lista ? v.sale && !noVa(e, d.salida, ts) : proximos(ts).includes(d.salida), 'Para ese día ya no se alcanza a recibir pedidos.');
      exige(entero(valor) && valor <= CIFRAS.viaje, `Escribe cuánto cobras, máximo ${CIFRAS.viaje} pesos.`);
      exige(d.km === undefined || entero(d.km), 'Los kilómetros no son válidos.');
      if (d.cupo !== undefined) {
        exige(entero(d.cupo) && d.cupo >= v.n, `Ya hay ${v.n} pedidos para ese día y no te caben.`);
        exige(d.cupo >= minimo(valor), `Con ese precio hacen falta ${minimo(valor)} pedidos y te caben ${d.cupo}. Cobra menos.`);
      }
      const s = salidaDe(d.salida);
      s.transportador = autor; s.valor = valor;
      if (d.cupo) s.cupo = d.cupo;
      // Con los pedidos cerrados el precio no lo puso él: de ese no se aprende.
      if (d.km && !lista) s.km = d.km;
      return;
    }
    case 'soltar': {
      const s = e.salidas[d.salida];
      if (!yo.roles.includes('promotor')) manejo(d.salida);
      exige(s?.transportador, 'Ese viaje no lo tiene nadie.');
      exige(!s.recogidas.length, 'Ya se empezó a recoger. Termina el viaje o llama a un líder.');
      soltarViaje(e, s);
      return;
    }
    case 'dias': {
      soy('campesino');
      exige(d.dias.length && d.dias.every((x) => Number.isInteger(x) && x >= 0 && x <= 6), 'Escoge al menos un día.');
      yo.dias = [...new Set(d.dias)].sort();
      return;
    }
    case 'papel': {
      exige(!yo.roles.includes(d.rol), 'Ya tienes ese papel.');
      exige(d.rol !== 'promotor' || puedeLiderar(e, yo, ts), 'Primero te tiene que nombrar un líder.');
      exige(d.condiciones, 'Falta aceptar las condiciones.');
      if (d.rol === 'promotor') { delete yo.nombrado; if (e.comunidad) e.comunidad.fundador ??= autor; }
      const nombre = d.nombre?.trim();
      if (d.rol === 'campesino') { exige(nombre, 'Escribe el nombre de la finca.'); yo.finca = nombre; }
      else if (nombre && yo.roles.includes('campesino') && !yo.finca) { yo.finca = yo.nombre; yo.nombre = nombre; }
      yo.roles.push(d.rol);
      return;
    }
    case 'nombrar': case 'sacar': {
      soy('promotor');
      const otro = e.personas[d.persona];
      exige(otro && !otro.borrada && d.persona !== autor, 'No encontramos a esa persona.');
      if (d.tipo === 'sacar') {
        exige(!esLider(otro), 'Es líder. Primero hay que quitarle el liderazgo.');
        if (!d.si) { delete otro.fuera; return; }
        otro.fuera = true; delete otro.nombrado;
        for (const o of Object.values(e.ofertas)) if (o.finca === otro.id) o.cantidad = 0;
        for (const s of Object.values(e.salidas)) if (s.transportador === otro.id && !estaCerrada(e, s.id, ts)) soltarViaje(e, s);
        return;
      }
      if (d.si) { exige(!esLider(otro) && !otro.fuera, 'A esa persona no se le puede nombrar.'); otro.nombrado = true; return; }
      exige(e.comunidad?.fundador === autor, 'Eso solo lo hace quien fundó la comunidad.');
      delete otro.nombrado;
      otro.roles = otro.roles.filter((x) => x !== 'promotor');
      if (!otro.roles.length) otro.roles = ['comprador'];
      if (otro.rol === 'promotor') otro.rol = otro.roles[0];
      return;
    }
    case 'perfil': {
      const nombre = d.nombre.trim(), finca = d.finca?.trim();
      exige(nombre, 'Escribe el nombre.');
      exige(yo.finca ? finca : finca === undefined, 'Escribe el nombre de la finca.');
      yo.nombre = nombre; yo.celular = d.celular;
      if (finca) yo.finca = finca;
      return;
    }
    case 'ubicar': {
      soy('campesino');
      enColombia(d);
      yo.lugar = { lat: d.lat, lon: d.lon, ...(d.aprox && { aprox: true }) };
      return;
    }
    case 'camino': {
      manejo(d.salida);
      exige(e.salidas[d.salida].recogidas.length, 'El recorrido se guarda después de recoger.');
      e.caminos[d.salida] = d.puntos;
      return;
    }
    case 'recoger': {
      manejo(d.salida);
      const s = e.salidas[d.salida];
      exige(estaCerrada(e, d.salida, ts), 'Los pedidos todavía están abiertos.');
      exige(cuentas(e, d.salida).sale, 'Este viaje no sale: faltaron pedidos.');
      exige(fincasDe(e, d.salida).includes(d.finca) && !s.recogidas.includes(d.finca), 'Esa finca ya está recogida.');
      s.recogidas.push(d.finca);
      for (const p of pedidosDe(e, d.salida)) for (const i of p.items) if (i.finca === d.finca && i.estado === 'bien' && d.rechazados.includes(i.oferta)) i.estado = 'rechazado';
      return;
    }
    case 'entregar': {
      const p = pedidoDe(d.pedido);
      manejo(p.salida);
      exige(p.estado === 'pedido', 'Ese pedido ya se entregó.');
      exige(p.items.every((i) => i.estado === 'parado' || e.salidas[p.salida].recogidas.includes(i.finca)), 'Falta recoger en una finca.');
      exige(d.codigo === p.codigo, 'Ese no es el código. Pídeselo otra vez al comprador.');
      p.estado = 'entregado';
      return;
    }
    case 'recibir': {
      const p = pedidoDe(d.pedido);
      exige(p.comprador === autor, 'Ese pedido es de otra persona.');
      exige(p.estado === 'entregado', 'Ese pedido todavía no se puede revisar.');
      const anotar = d.malos.map((m) => revisar(p, m));
      p.estado = 'recibido'; p.revisado = ts;
      for (const f of anotar) f();
      return;
    }
    case 'reclamar': {
      const p = pedidoDe(d.pedido);
      exige(p.comprador === autor, 'Ese pedido es de otra persona.');
      exige(puedeReclamar(p, ts), 'Ya pasó el día que había para contarlo. Habla con la finca.');
      revisar(p, d.malo)();
      return;
    }
    case 'pasar': {
      soy('promotor');
      const r = pedidoDe(d.pedido).items.find((x) => x.oferta === d.oferta)?.reclamo;
      exige(r && !r.causa, 'Ese reclamo ya está resuelto.');
      if (!r.no?.includes(autor)) (r.no ??= []).push(autor);
      return;
    }
    case 'devuelto': {
      const p = pedidoDe(d.pedido);
      exige(p.comprador === autor, 'Ese pedido es de otra persona.');
      if (d.de === 'envio') {
        exige(p.tiene && noVa(e, p.salida, ts), 'Ese envío no hay que devolverlo.');
        delete p.tiene; p.envio = 'falta';
      } else {
        exige(devuelve(p, d.de), 'Esa finca no te debe nada.');
        p.pagado[d.de] = totalFinca(p, d.de);
      }
      return;
    }
    case 'responder': {
      const p = pedidoDe(d.pedido), i = p.items.find((x) => x.oferta === d.oferta);
      exige(i?.reclamo, 'No encontramos ese reclamo.');
      exige(!i.reclamo.causa, 'Ese reclamo ya está resuelto.');
      exige(!i.reclamo.no?.includes(autor), 'Dijiste que es de tu familia: lo decide otro líder.');
      // Cada uno solo puede aceptar lo suyo; echarle la culpa a otro lo decide el promotor.
      const suyo = interesado(e, p, i, autor);
      exige((esLider(yo) && !suyo) || (d.causa === 'finca' && i.finca === autor) || (d.causa === 'viaje' && e.salidas[p.salida]?.transportador === autor), suyo && esLider(yo) ? 'Tú estás en ese caso: lo decide otro líder.' : 'Eso lo decide el líder.');
      if (d.causa === 'comprador') {
        exige(p.pagos[i.finca] !== 'dicho', 'Primero la finca tiene que confirmar lo que ya le pagaron.');
      }
      i.reclamo.causa = d.causa;
      if (p.pagos[i.finca] === 'llego' && debe(p, i.finca) > 0) p.pagos[i.finca] = 'falta';
      return;
    }
    case 'repuesto': {
      exige(entero(d.valor) && d.valor <= (danos(e, d.salida)[autor] ?? 0), 'Ese valor ya cambió. Míralo otra vez.');
      const r = (e.salidas[d.salida].repuesto ??= {});
      r[autor] = (r[autor] ?? 0) + d.valor;
      return;
    }
    case 'borrar': {
      e.personas[autor] = { id: autor, nombre: BORRADA, celular: '', rol: yo.rol, roles: [], borrada: true };
      if (e.comunidad?.fundador === autor) { const otro = Object.values(e.personas).find(esLider)?.id; if (otro) e.comunidad.fundador = otro; else delete e.comunidad.fundador; }
      for (const o of Object.values(e.ofertas)) if (o.finca === autor) { o.cantidad = 0; delete o.foto; }
      for (const s of Object.values(e.salidas)) if (s.transportador === autor) {
        delete e.caminos[s.id];
        if (!pedidosDe(e, s.id).length) { delete s.transportador; delete s.valor; delete s.km; delete s.cupo; }
      }
      for (const p of Object.values(e.pedidos)) if (p.comprador === autor) { p.direccion = 'Borrada'; delete p.lugar; p.codigo = ''; for (const i of p.items) delete i.reclamo?.foto; }
      return;
    }
    case 'pagar': {
      const p = pedidoDe(d.pedido);
      exige(p.comprador === autor, 'Ese pedido es de otra persona.');
      if (d.a === 'envio') {
        exige(e.salidas[p.salida]?.transportador && estaCerrada(e, p.salida, ts) && cuentas(e, p.salida).sale, 'El envío se paga cuando el viaje ya es seguro.');
        exige(p.envio !== 'llego', 'Ese pago ya está confirmado.');
        p.envio = 'dicho';
      } else {
        exige(p.estado === 'recibido' && p.pagos[d.a], 'Primero revisa lo que te llegó.');
        exige(p.pagos[d.a] !== 'llego', 'Ese pago ya está confirmado.');
        p.pagos[d.a] = 'dicho'; p.dicho[d.a] = Math.max(0, debe(p, d.a));
      }
      return;
    }
    case 'cobrar': {
      // La deuda solo la cierra quien recibe la plata.
      const p = pedidoDe(d.pedido), pago: Pago = d.llego ? 'llego' : 'no llego';
      // Quien tiene finca y también lleva el viaje cobra las dos cosas por aparte.
      if (d.de ? d.de === 'envio' : yo.roles.includes('transportador') && !p.pagos[autor]) {
        manejo(p.salida);
        exige(estaCerrada(e, p.salida, ts), 'Todavía no se cobra el envío.');
        exige(p.envio !== 'llego', 'Ese pago ya está confirmado.');
        p.envio = pago;
        if (d.llego) delete p.tiene;
      } else {
        exige(p.pagos[autor] && p.estado === 'recibido', 'Ese pago no es tuyo.');
        exige(p.pagos[autor] !== 'llego', 'Ese pago ya está confirmado.');
        p.pagos[autor] = pago;
        // Vale lo que dijo que pagó: después pudo reclamar algo más.
        if (d.llego) p.pagado[autor] = (p.pagado[autor] ?? 0) + (p.dicho[autor] ?? Math.max(0, debe(p, autor)));
        delete p.dicho[autor];
      }
      return;
    }
  }
}

export const vacio = (): Estado => ({ personas: {}, ofertas: {}, pedidos: {}, salidas: {}, caminos: {} });

// shortcut: recalcula todo y ordena por la hora del celular; con servidor, el orden lo pone él.
export function calcular(hechos: Hecho[]) {
  const estado = vacio(), rechazados: { hecho: Hecho; motivo: string }[] = [];
  for (const hecho of [...hechos].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1))) {
    try { aplicar(estado, hecho); } catch (x) { rechazados.push({ hecho, motivo: (x as Error).message }); }
  }
  return { estado, rechazados };
}
