import { DurableObject } from 'cloudflare:workers';
import { MAX_LLEVO, MAX_PAQUETE, esIda, sello, textoClave } from '../../app/src/paquete.ts';
import { esLider, fotosVivas, type Hecho } from '../../app/src/reglas.ts';
import { quienEs } from './google.ts';
import { Red, SinPermiso, esId, type Entrante, type Llave, type Voy } from './red.ts';
import { abrir, cerrar } from './sobre.ts';

type Env = { RED: DurableObjectNamespace<RedCorredor>; DIRECTORIO: DurableObjectNamespace<Directorio>; INVITACION_PROMOTOR?: string; GOOGLE_CLIENTE?: string; PRUEBA?: string };
type Cuerpo = { personas?: { id?: unknown; llave?: unknown; invitacion?: unknown; google?: unknown }[]; hechos?: Entrante[]; version?: unknown; voy?: unknown };

const MAX_CUERPO = 200_000, MAX_FOTO = 400_000;
// Una ida lleva adentro un /sync: cabe aun con tildes. El cuerpo entero, lo que cabe en un paquete más los "tiene".
const MAX_CAJA = 800_000, MAX_SOBRES = MAX_PAQUETE + 10_000;
// Las llaves viajan en el pedido y no hay cookies, así que cualquier página puede llamar sin ganar nada.
const LIBRE = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-persona, x-llave', 'access-control-allow-methods': 'GET, POST, PUT', 'access-control-max-age': '86400', 'cross-origin-resource-policy': 'cross-origin' };
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { ...LIBRE, 'cache-control': 'no-store' } });
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (t: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const aleatorio = () => [...crypto.getRandomValues(new Uint8Array(8))].map((x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
const UNA_HORA = 3600_000, INTENTOS = 20, CUENTAS = 30, COMUNIDADES = 3;
/** `/c/<comunidad>/sync`. Sin eso es la red del piloto, la de la versión 1.0.0. */
const RUTA = /^\/c\/([^/]+)(\/.+)$/;
/** En IPv6 una sola casa tiene muchísimas direcciones: cuenta la primera mitad. */
const quienLlama = (r: Request) => { const ip = r.headers.get('cf-connecting-ip') ?? ''; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
const esLlave = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);

/** Deja de leer apenas se pasa del tope: no se confía en lo que el cuerpo dice que pesa. */
class Grande extends Error {}
async function leerHasta(r: Request, max: number) {
  const partes: Uint8Array[] = [];
  let n = 0;
  for await (const p of r.body ?? []) { if ((n += p.byteLength) > max) throw new Grande(); partes.push(p); }
  return new Blob(partes);
}

// shortcut: se olvida cuando el servidor se duerme; solo frena a quien prueba muchos seguidos.
class Freno {
  private cuentas = new Map<string, { n: number; hasta: number }>();
  /** Suma `n` a lo que lleva en diez minutos y dice si se pasa de `max`. */
  pasa(clave: string, n: number, max: number) {
    const ahora = Date.now();
    let x = this.cuentas.get(clave);
    if (!x || x.hasta < ahora) this.cuentas.set(clave, (x = { n: 0, hasta: ahora + UNA_HORA / 6 }));
    if (x.n + n > max) return true;
    x.n += n;
    return false;
  }
}

export type Comunidad = { id: string; nombre: string; lat: number; lon: number; personas: number };
/** La lista de comunidades. Es pública: nombre, zona y cuántos son, nada de nadie. */
export class Directorio extends DurableObject<Env> {
  private freno = new Freno();
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS comunidades (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, personas INTEGER NOT NULL)');
  }
  // shortcut: manda todas y el celular las ordena por distancia; al pasar de 500, pedir solo las de la zona.
  lista() { return this.ctx.storage.sql.exec<Comunidad>('SELECT id, nombre, lat, lon, personas FROM comunidades WHERE personas > 0 ORDER BY personas DESC LIMIT 500').toArray(); }
  existe(id: string) { return this.ctx.storage.sql.exec('SELECT 1 FROM comunidades WHERE id = ?', id).toArray().length > 0; }
  puedeFundar(quien: string) { return !this.freno.pasa(quien, 1, COMUNIDADES); }
  anotar(c: Comunidad) { this.ctx.storage.sql.exec('INSERT OR REPLACE INTO comunidades (id, nombre, lat, lon, personas) VALUES (?, ?, ?, ?, ?)', c.id, c.nombre, c.lat, c.lon, c.personas); }
}

/** Una comunidad entera. Atiende de a uno: dos personas no pueden comprar lo último a la vez. */
export class RedCorredor extends DurableObject<Env> {
  private red?: Red;
  private freno = new Freno();
  private anunciada = '';
  private hora = 0;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS hechos (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, ts INTEGER NOT NULL, autor TEXT NOT NULL, datos TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS llaves (id TEXT PRIMARY KEY, hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS noes (id TEXT NOT NULL, autor TEXT NOT NULL, motivo TEXT NOT NULL, PRIMARY KEY (id, autor));
      CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, autor TEXT NOT NULL, jpg BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS recuperaciones (hash TEXT PRIMARY KEY, persona TEXT NOT NULL, promotor TEXT NOT NULL, ts INTEGER NOT NULL, llave TEXT);
      CREATE TABLE IF NOT EXISTS google (marca TEXT PRIMARY KEY, persona TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS voy (salida TEXT PRIMARY KEY, lat REAL NOT NULL, lon REAL NOT NULL, ts INTEGER NOT NULL);`);
  }
  private leer() {
    const sql = this.ctx.storage.sql;
    return (this.red ??= new Red(
      sql.exec<{ id: string; ts: number; autor: string; datos: string }>('SELECT id, ts, autor, datos FROM hechos ORDER BY n').toArray().map((f) => ({ ...f, datos: JSON.parse(f.datos) }) as Hecho),
      sql.exec<{ id: string; hash: string }>('SELECT id, hash FROM llaves').toArray().map((f) => [f.id, f.hash]),
      sql.exec<{ id: string; autor: string; motivo: string }>('SELECT id, autor, motivo FROM noes').toArray()));
  }

  async fetch(r: Request): Promise<Response> {
    const todo = new URL(r.url).pathname, [, com, pathname] = todo.match(RUTA) ?? [, undefined, todo], foto = pathname.match(/^\/foto\/([^/]+)$/)?.[1];
    try {
      if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: LIBRE });
      if (r.method === 'POST' && pathname === '/codigo') return await this.codigo(r);
      if (r.method === 'POST' && pathname === '/recuperar') return await this.recuperar(r);
      if (r.method === 'POST' && pathname === '/google') return await this.entrarGoogle(r);
      if (r.method === 'POST' && (pathname === '/sync' || pathname === '/fundar')) return await this.sync(r, com);
      if (r.method === 'POST' && pathname === '/sobres') return await this.sobres(r);
      if (esId(foto) && r.method === 'PUT') return await this.subirFoto(r, foto);
      if (esId(foto) && r.method === 'GET') {
        const f = this.ctx.storage.sql.exec<{ jpg: ArrayBuffer }>('SELECT jpg FROM fotos WHERE id = ?', foto).toArray()[0];
        if (f) return new Response(f.jpg, { headers: { ...LIBRE, 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } });
      }
      return json({ error: 'No existe.' }, 404);
    } catch (e) {
      if (e instanceof SinPermiso) return json({ error: e.message }, 403);
      if (e instanceof Grande) return json({ error: 'Es demasiada información de una vez.' }, 413);
      if (e instanceof SyntaxError || e instanceof TypeError) return json({ error: 'Dato inválido.' }, 400);
      this.red = undefined; // Pudo fallar el guardado: la próxima vez se lee de nuevo lo que sí quedó.
      console.error('sync', (e as Error).message);
      return json({ error: 'El servidor falló. Intenta más tarde.' }, 500);
    }
  }

  /** Solo frena a quien escribe códigos: con datos móviles, muchos celulares comparten la misma dirección. */
  private conFreno<R>(r: Request, f: () => R): R {
    const clave = `falla ${quienLlama(r)}`;
    if (this.freno.pasa(clave, 0, INTENTOS - 1)) throw new SinPermiso('Hubo muchos intentos. Espera unos minutos.');
    try { return f(); } catch (e) { if (e instanceof SinPermiso) this.freno.pasa(clave, 1, INTENTOS); throw e; }
  }

  private async cuenta(r: Request) {
    const id = r.headers.get('x-persona'), llave = r.headers.get('x-llave');
    if (!esId(id) || !esLlave(llave)) throw new SinPermiso('Falta la cuenta.');
    const hash = await sha(llave), red = this.leer();
    if (red.llaves.get(id) !== hash) throw new SinPermiso('Este celular no puede usar esa cuenta.');
    return { id, red, roles: red.estado.personas[id]?.roles ?? [] };
  }

  /** El promotor, con la persona al frente, saca un código para pasarle la cuenta a otro celular. */
  private async codigo(r: Request) {
    const { id, red, roles } = await this.cuenta(r), { persona } = JSON.parse(await (await leerHasta(r, MAX_CUERPO)).text()) as { persona?: unknown };
    if (!roles.includes('promotor')) throw new SinPermiso('Esto lo hace el líder.');
    const otra = esId(persona) ? red.estado.personas[persona] : undefined;
    // Un promotor también puede perder el celular: lo ayuda otro promotor.
    if (!otra || otra.borrada || otra.id === id) return json({ error: 'Esa cuenta no se puede recuperar aquí.' }, 400);
    // Con la cuenta de quien fundó se quita a los demás líderes: ningún otro la puede abrir.
    const funda = red.estado.comunidad?.fundador;
    if (red.estado.comunidad && esLider(otra) && funda !== id) throw new SinPermiso(otra.id === funda ? 'La cuenta de quien fundó la comunidad no se puede pasar.' : 'La cuenta de un líder solo la pasa quien fundó la comunidad.');
    const codigo = aleatorio(), hash = await sha(codigo), sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      sql.exec('DELETE FROM recuperaciones WHERE persona = ? AND llave IS NULL', otra.id);
      sql.exec('INSERT INTO recuperaciones (hash, persona, promotor, ts) VALUES (?, ?, ?, ?)', hash, otra.id, id, Date.now());
    });
    return json({ codigo });
  }

  private async recuperar(r: Request) {
    const { codigo, llave } = JSON.parse(await (await leerHasta(r, MAX_CUERPO)).text()) as { codigo?: unknown; llave?: unknown };
    if (typeof codigo !== 'string' || !esLlave(llave)) throw new TypeError();
    const hash = await sha(codigo), nueva = await sha(llave), red = this.leer(), sql = this.ctx.storage.sql;
    const x = this.conFreno(r, () => {
      const x = sql.exec<{ persona: string; ts: number; llave: string | null }>('SELECT persona, ts, llave FROM recuperaciones WHERE hash = ?', hash).toArray()[0];
      // Si se cayó la señal antes de la respuesta, el mismo celular puede repetir el código.
      if (!x || x.ts + UNA_HORA < Date.now() || (x.llave !== null && x.llave !== nueva)) throw new SinPermiso('Ese código no sirve o ya venció. Pídele otro al líder.');
      return x;
    });
    if (x.llave === null) {
      this.ctx.storage.transactionSync(() => {
        sql.exec('UPDATE recuperaciones SET llave = ? WHERE hash = ?', nueva, hash);
        sql.exec('UPDATE llaves SET hash = ? WHERE id = ?', nueva, x.persona);
      });
      red.llaves.set(x.persona, nueva);
    }
    return json({ id: x.persona });
  }

  /** No se guarda el correo ni el número de Google, solo una marca para reconocer la cuenta. */
  private async marca(permiso: unknown) {
    if (!this.env.GOOGLE_CLIENTE) throw new SinPermiso('Entrar con Google todavía no está activado.');
    if (typeof permiso !== 'string') throw new TypeError();
    let quien;
    try { quien = await quienEs(permiso, this.env.GOOGLE_CLIENTE); } catch (e) {
      console.error('google', (e as Error).message);
      throw new SinPermiso('No se pudo confirmar tu cuenta de Google. Vuelve al inicio e intenta otra vez.');
    }
    return sha(`google ${quien}`);
  }

  /** Abre en este celular la cuenta que se creó con ese Google. En el anterior deja de funcionar, como con el código del promotor. */
  private async entrarGoogle(r: Request) {
    const { permiso, llave } = JSON.parse(await (await leerHasta(r, MAX_CUERPO)).text()) as { permiso?: unknown; llave?: unknown };
    if (!esLlave(llave)) throw new TypeError();
    const marca = await this.marca(permiso), nueva = await sha(llave), red = this.leer(), sql = this.ctx.storage.sql;
    const x = sql.exec<{ persona: string }>('SELECT persona FROM google WHERE marca = ?', marca).toArray()[0];
    if (!x) return json({ nuevo: true });
    sql.exec('UPDATE llaves SET hash = ? WHERE id = ?', nueva, x.persona);
    red.llaves.set(x.persona, nueva);
    return json({ id: x.persona });
  }

  private async sync(r: Request, com?: string) {
    const cuerpo = JSON.parse(await (await leerHasta(r, MAX_CUERPO)).text()) as Cuerpo, { llaves, hechos, version } = await this.entradas(cuerpo, com ? 'comunidad' : 'piloto'), red = this.leer();
    // Una comunidad empieza con quien la funda.
    if (com && !red.estado.comunidad && !hechos.some((h) => (h?.datos as { comunidad?: unknown } | null)?.comunidad)) return json({ error: 'Esa comunidad no existe.' }, 404);
    const nuevas = llaves.filter((p) => !red.llaves.has(p.id)).length;
    if (nuevas && this.freno.pasa(`cuentas ${quienLlama(r)}`, nuevas, CUENTAS)) throw new SinPermiso('Se crearon muchas cuentas seguidas. Espera unos minutos.');
    const res = await this.juntar(llaves, hechos, version);
    if (com) await this.anunciar(com);
    return json({ ...res, viene: this.seguir(llaves.map((p) => p.id).filter((p) => !res.fuera.includes(p)), cuerpo.voy) });
  }

  /** Mantiene al día la lista de comunidades. Si falla la primera vez, falla la fundación: el celular la repite y no queda perdida. */
  private async anunciar(id: string) {
    const { hechos, estado } = this.leer(), d = hechos[0]?.datos;
    if (d?.tipo !== 'persona' || !d.comunidad) return;
    const c: Comunidad = { id, ...d.comunidad, nombre: d.comunidad.nombre.trim(), personas: Object.values(estado.personas).filter((p) => !p.borrada).length }, dice = JSON.stringify(c);
    if (dice === this.anunciada) return;
    await this.env.DIRECTORIO.getByName('todas').anotar(c);
    this.anunciada = dice;
  }

  /** Guarda por dónde va este celular, si lleva un viaje, y dice por dónde viene el que espera. */
  private seguir(personas: string[], x: unknown) {
    const red = this.leer(), sql = this.ctx.storage.sql, ahora = Date.now(), voy = x ? red.va(personas, x, ahora) : undefined;
    if (voy) sql.exec('INSERT OR REPLACE INTO voy (salida, lat, lon, ts) VALUES (?, ?, ?, ?)', voy.salida, voy.lat, voy.lon, voy.ts);
    const todos = sql.exec<Voy>('SELECT salida, lat, lon, ts FROM voy').toArray();
    // Al terminar el viaje no queda por dónde anduvo.
    for (const v of todos) if (!red.enCamino(v.salida, ahora)) sql.exec('DELETE FROM voy WHERE salida = ?', v.salida);
    return red.viene(personas, todos, ahora);
  }

  /** Revisa la forma de lo que manda un celular, llegue directo o en un sobre. */
  private async entradas({ personas = [], hechos = [], version }: Cuerpo, por: 'piloto' | 'comunidad' | 'sobre') {
    if (!Array.isArray(personas) || !Array.isArray(hechos) || !personas.length || personas.length > 30 || hechos.length > 200) throw new TypeError();
    const llaves = await Promise.all(personas.map(async (p): Promise<Llave> => {
      if (!esId(p?.id) || !esLlave(p.llave)) throw new TypeError();
      const promotor = por === 'piloto' && !!this.env.INVITACION_PROMOTOR && p.invitacion === this.env.INVITACION_PROMOTOR;
      return { id: p.id, hash: await sha(p.llave), promotor, ...(p.google !== undefined && { google: await this.marca(p.google) }), nueva: por !== 'sobre', funda: por === 'comunidad' };
    }));
    return { llaves, hechos, version };
  }

  private async juntar(llaves: Llave[], hechos: Entrante[], version: unknown) {
    // Desde aquí hasta guardar no hay esperas: nadie se mete en medio.
    const red = this.leer();
    for (const p of llaves) if (p.google) {
      const de = this.ctx.storage.sql.exec<{ persona: string }>('SELECT persona FROM google WHERE marca = ?', p.google).toArray()[0];
      if (de && de.persona !== p.id) throw new SinPermiso('Ese Google ya tiene una cuenta. Vuelve al inicio y entra con Google.');
    }
    const x = red.recibir(llaves, hechos, Date.now(), this.env.PRUEBA === 'si'), sql = this.ctx.storage.sql;
    if (x.nuevos.length || x.noes.length) this.ctx.storage.transactionSync(() => {
      for (const h of x.nuevos) sql.exec('INSERT INTO hechos (id, ts, autor, datos) VALUES (?, ?, ?, ?)', h.id, h.ts, h.autor, JSON.stringify(h.datos));
      for (const [id, hash] of x.llaves) {
        sql.exec('INSERT INTO llaves (id, hash) VALUES (?, ?)', id, hash);
        const google = llaves.find((p) => p.id === id)?.google;
        if (google) sql.exec('INSERT INTO google (marca, persona) VALUES (?, ?)', google, id);
      }
      for (const id of x.borra) {
        sql.exec("INSERT OR REPLACE INTO llaves (id, hash) VALUES (?, 'borrada')", id);
        sql.exec('DELETE FROM recuperaciones WHERE persona = ?', id);
        sql.exec('DELETE FROM google WHERE persona = ?', id);
      }
      if (x.borra.length) sql.exec("UPDATE noes SET motivo = 'No entró.'");
      for (const h of x.tachados) sql.exec('UPDATE hechos SET datos = ? WHERE id = ?', JSON.stringify(h.datos), h.id);
      for (const id of x.sobran) sql.exec('DELETE FROM hechos WHERE id = ?', id);
      // Foto cambiada, reclamo resuelto o cuenta borrada: la foto ya no hace falta.
      if (x.nuevos.some((h) => ['oferta', 'responder', 'borrar'].includes(h.datos.tipo))) {
        const vivas = new Set(fotosVivas(red.estado).map((f) => f.foto));
        for (const { id } of sql.exec<{ id: string }>('SELECT id FROM fotos').toArray()) if (!vivas.has(id)) sql.exec('DELETE FROM fotos WHERE id = ?', id);
      }
      for (const no of x.noes) sql.exec('INSERT OR IGNORE INTO noes (id, autor, motivo) VALUES (?, ?, ?)', no.id, no.autor, no.motivo);
    });
    // `n` ordena las respuestas: siempre sube, y se toma junto con lo que se muestra.
    const n = (this.hora = Math.max(Date.now(), this.hora + 1));
    const vista = red.vista(llaves.map((p) => p.id).filter((p) => red.llaves.has(p) && !x.fuera.includes(p)), Date.now()), nueva = await sha(JSON.stringify(vista));
    return { n, version: nueva, rechazados: x.rechazados, fuera: x.fuera, borradas: x.borradas, ...(nueva !== version && { hechos: vista }) };
  }

  /** Los sobres que un vecino trae de celulares sin señal. Él no los puede leer; una ida mala no tumba a las otras. */
  private async sobres(r: Request) {
    await this.cuenta(r);
    const { idas } = JSON.parse(await (await leerHasta(r, MAX_SOBRES)).text()) as { idas?: unknown };
    if (!Array.isArray(idas) || idas.length > MAX_LLEVO) return json({ error: 'Dato inválido.' }, 400);
    const vueltas: unknown[] = [];
    for (const x of idas) vueltas.push(await this.sobre(x));
    return json({ vueltas });
  }

  private async sobre(x: unknown) {
    const persona = String((x as { persona?: unknown } | null)?.persona ?? '').slice(0, 36), no = { persona, no: true };
    if (!esIda(x) || x.caja.length > MAX_CAJA) return no;
    const hash = this.leer().llaves.get(x.persona);
    if (!hash) return no;
    let dentro;
    try {
      const claro = await abrir(textoClave(hash), sello('ida', x), x.caja);
      if (claro.length > MAX_CUERPO) return no;
      const c = JSON.parse(claro) as Cuerpo;
      // Adentro no se aceptan cuentas nuevas.
      dentro = await this.entradas({ ...c, personas: Array.isArray(c.personas) ? c.personas.map((p) => ({ id: p?.id, llave: p?.llave })) : c.personas }, 'sobre');
    } catch { return no; }
    const { llaves, hechos, version } = dentro;
    // Se mira otra vez: mientras se abría, la cuenta pudo pasar a otro celular.
    if (llaves[0].id !== x.persona || llaves[0].hash !== this.leer().llaves.get(x.persona)) return no;
    let res;
    try { res = await this.juntar(llaves, hechos, version); } catch (e) { if (e instanceof SinPermiso) return no; throw e; }
    if ((x as { tiene?: unknown }).tiene === res.version) return { persona, igual: true };
    const vuelta = { persona, n: res.n }, recibidos = hechos.flatMap((h) => (typeof h?.id === 'string' ? [h.id] : []));
    return { ...vuelta, de: x.n, version: res.version, caja: await cerrar(textoClave(hash), sello('vuelta', vuelta), JSON.stringify({ ...res, recibidos })) };
  }

  private async subirFoto(r: Request, id: string) {
    const { id: autor } = await this.cuenta(r), jpg = await (await leerHasta(r, MAX_FOTO)).arrayBuffer(), b = new Uint8Array(jpg);
    // Solo la de un producto suyo o la de un reclamo suyo sin resolver.
    if (!fotosVivas(this.leer().estado).some((f) => f.foto === id && f.de === autor)) throw new SinPermiso('Este celular no puede usar esa cuenta.');
    if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return json({ error: 'La foto no es válida o pesa mucho.' }, 400);
    this.ctx.storage.sql.exec('INSERT OR IGNORE INTO fotos (id, autor, jpg) VALUES (?, ?, ?)', id, autor, jpg);
    return json({ ok: true });
  }
}

/** Las que ya se sabe que existen, para no preguntar cada vez. */
const conocidas = new Set<string>();
export default {
  async fetch(r, env) {
    const { pathname } = new URL(r.url);
    if (!pathname.startsWith('/c/') && pathname !== '/comunidades') return env.RED.getByName('piloto').fetch(r);
    if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: LIBRE });
    const directorio = env.DIRECTORIO.getByName('todas'), [, com, ruta] = pathname.match(RUTA) ?? [];
    try {
      if (pathname === '/comunidades') return r.method === 'GET' ? json(await directorio.lista()) : json({ error: 'No existe.' }, 404);
      if (!esId(com)) return json({ error: 'No existe.' }, 404);
      // Preguntar por una que no existe no puede dejar nada guardado.
      if (!conocidas.has(com)) {
        if (await directorio.existe(com)) conocidas.add(com);
        else if (ruta !== '/fundar' || r.method !== 'POST') return json({ error: 'Esa comunidad no existe.' }, 404);
        else if (!await directorio.puedeFundar(quienLlama(r))) return json({ error: 'Se crearon muchas comunidades seguidas. Espera unos minutos.' }, 403);
      }
      return await env.RED.getByName(com).fetch(r);
    } catch (e) {
      console.error('entrada', (e as Error).message);
      return json({ error: 'El servidor falló. Intenta más tarde.' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
