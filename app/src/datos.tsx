import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
// Sin extensión: así el navegador toma la versión .web.
import { avisarViaje, esperar, programar } from './avisar';
import { borrarFoto, bytesFoto } from './fotos.ts';
import { pedirGoogle } from './google';
import { MAX_PAQUETE, malaHora, juntar, leerPaquete, sello, type Llevo, type Paquete } from './paquete.ts';
import { diasQueEspero, recordatorios } from './recordatorios.ts';
import { compartiendo, cuandoSeMueva, dejar, porDonde } from './recorrido.ts';
import { NoAceptado, SERVIDOR, borrarLlave, entrarGoogle, guardarLlave, leerLlave, mandarSobres, pedirCodigo, recuperarCuenta, sincronizar, subirFoto, usarComunidad, type Comunidad, type Cuenta, type Respuesta, type Viene } from './red.ts';
import { calcular, salidasAbiertas, type Datos, type Estado, type Hecho, type Persona, type Rol } from './reglas.ts';
import { abrir, cerrar } from './sobre.ts';

type Fila = { id: string; ts: number; autor: string; datos: string; enviado: number };
type Guardado = Hecho & { enviado: number };
type Aviso = { id: string; autor: string; texto: string };
type NuevaPersona = Extract<Datos, { tipo: 'persona' }>;
type Valor = {
  estado: Estado; yo?: Persona; mias: string[]; 
  /** Escoge la cuenta y el papel que se va a usar. Una persona puede tener varios. */
  entrar: (id: string, rol?: Rol) => void;
  /** La comunidad de este celular. Se escoge antes de tener cuentas. */
  comunidad?: Comunidad; elegirComunidad: (c: Comunidad) => Promise<boolean>;
  /** Crea una cuenta en este celular. Con `datos.comunidad`, la funda. Con servidor, hace falta señal esa única vez. */
  registrar: (datos: NuevaPersona, conGoogle?: boolean) => Promise<string | undefined>;
  /** El líder saca un código para que alguien abra su cuenta en otro celular. Necesita señal. */
  codigoPara: (persona: string) => Promise<string | undefined>;
  recuperar: (codigo: string) => Promise<boolean>;
  /** Abre la cuenta de ese Google. Si todavía no hay, devuelve el nombre para crearla con `registrar`. */
  conGoogle: () => Promise<{ nombre: string } | undefined>;
  /** Guarda un hecho en el celular. Devuelve false y deja el motivo en `error` si no se puede. */
  hacer: (datos: Datos, autor?: string, id?: string) => Promise<boolean>;
  error?: string; limpiarError: () => void; borrarTodo: () => Promise<void>;
  /** Lo guardado que todavía no llega al servidor. */
  porEnviar: Set<string>; sinSenal: boolean;
  avisos: Aviso[]; quitarAviso: (id: string) => void;
  carrito: Record<string, number>; ponerEnCarrito: (oferta: string, cantidad: number) => void; vaciarCarrito: () => void;
  diaElegido?: string; elegirDia: (dia: string) => void;
  /** Lo que se le pasa a otro celular cuando no hay internet: lo mío pendiente y lo que llevo de otros. */
  armarPaquete: () => Promise<string>;
  /** Recibe lo de otro celular. Devuelve undefined y deja el motivo en `error` si no sirve. */
  recibirPaquete: (texto: string) => Promise<{ novedades: boolean; personas: number } | undefined>;
  /** Por dónde vienen los viajes que espero, por día. */
  viene: Record<string, Viene>;
  /** De cuántas personas llevo algo. */
  llevo: number;
};
const Contexto = createContext<Valor | null>(null);
export const nuevoId = () => Crypto.randomUUID();
const nuevaLlave = () => [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const useDatos = () => { const v = use(Contexto); if (!v) throw new Error('Falta <Datos>'); return v; };
/** Para pantallas a las que solo se llega con una persona escogida. */
export const useYo = () => { const d = useDatos(); return { ...d, id: d.yo?.id ?? '' }; };

const sinRed = (x: unknown, texto: string) => (x instanceof NoAceptado ? x.message : texto);
/** Los días abiertos y el que está mirando el comprador. */
export const useDia = () => { const { estado, diaElegido, elegirDia } = useDatos(), dias = salidasAbiertas(estado, Date.now()); return { dias, dia: diaElegido && dias.includes(diaElegido) ? diaElegido : dias[0], elegirDia }; };
const CADA_CUANTO = 5 * 60000;
const SIN_NADA: Paquete = { v: 1, idas: [], vueltas: [] };
const NO_GUARDO = 'No se pudo guardar en el celular. Revisa si tienes espacio e intenta otra vez.';
const TABLAS = `PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS hechos (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, autor TEXT NOT NULL, datos TEXT NOT NULL, enviado INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS mias (id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, autor TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS avisos (id TEXT PRIMARY KEY, autor TEXT NOT NULL, texto TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ajustes (k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS llevo (persona TEXT PRIMARY KEY, ida TEXT NOT NULL, vuelta TEXT);`;

export function Datos({ children, cargando }: { children: ReactNode; cargando: (error?: string) => ReactNode }) {
  const db = useRef<SQLite.SQLiteDatabase>(null);
  const hechos = useRef<Guardado[]>([]);
  const cuentas = useRef<Cuenta[]>([]);
  const intento = useRef<Cuenta>(null);
  const llaveNueva = useRef<string>(null);
  const miComunidad = useRef<string>(undefined);
  const google = useRef<string>(null);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const hablando = useRef(false), otraVez = useRef(false);
  const [estado, setEstado] = useState<Estado>();
  const [fallo, setFallo] = useState<string>();
  const [error, setError] = useState<string>();
  const [yo, setYo] = useState<string>(), [rol, setRol] = useState<Rol>();
  const [mias, setMias] = useState<string[]>([]);
  const [porEnviar, setPorEnviar] = useState(new Set<string>());
  const [sinSenal, setSinSenal] = useState(false);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [comunidad, setComunidad] = useState<Comunidad>();
  const fundando = useRef<string>(null);
  const [diaElegido, elegirDia] = useState<string>();
  const [carrito, setCarrito] = useState<Record<string, number>>({});
  const [llevo, setLlevo] = useState(0);
  const [viene, setViene] = useState<Record<string, Viene>>({});
  const movido = useRef(0);
  const subido = useRef(0);

  /** Uno a la vez: dos toques seguidos, o un toque mientras llega algo del servidor, no se pisan. */
  const enTurno = useCallback(<R,>(f: () => Promise<R>): Promise<R> => { const t = fila.current.then(f); fila.current = t.catch(() => {}); return t; }, []);
  const mostrar = useCallback((lista: Guardado[]) => {
    hechos.current = lista;
    setEstado(calcular(lista).estado);
    setPorEnviar(new Set(lista.filter((h) => !h.enviado).map((h) => h.id)));
  }, []);
  const leer = useCallback(async () => {
    const b = db.current!;
    const filas = await b.getAllAsync<Fila>('SELECT * FROM hechos ORDER BY ts, id');
    setAvisos(await b.getAllAsync<Aviso>('SELECT * FROM avisos'));
    mostrar(filas.map((f) => ({ ...f, datos: JSON.parse(f.datos) })));
  }, [mostrar]);
  const ajustar = (k: string, v: string) => db.current!.runAsync('INSERT OR REPLACE INTO ajustes (k, v) VALUES (?, ?)', k, v);

  /** Aplica lo que contestó el servidor, llegue por internet o en una vuelta. `ids`: los hechos míos que contestó. */
  const asentar = useCallback((r: Respuesta, ids: string[], n = r.n) => enTurno(async () => {
    const b = db.current!;
    // Una respuesta vieja solo sirve para avisar lo rechazado: no cambia lo guardado ni confirma nada.
    const vieja = n !== undefined && n <= Number((await b.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'n'`))?.v ?? 0);
    const fuera = vieja ? [] : (r.fuera ?? []).filter((id) => cuentas.current.some((c) => c.id === id));
    const borradas = (r.borradas ?? []).filter((id) => fuera.includes(id)), pendientes = hechos.current.filter((h) => !h.enviado);
    const fotos = hechos.current.filter((h) => borradas.includes(h.autor)).flatMap(({ datos: d }) => (d.tipo === 'oferta' ? [d.foto] : d.tipo === 'recibir' ? d.malos.map((m) => m.foto) : d.tipo === 'reclamar' ? [d.malo.foto] : []));
    const malos = r.rechazados.flatMap(({ id, motivo }) => { const h = pendientes.find((x) => x.id === id); return h ? [{ h, motivo }] : []; });
    const salen = vieja ? malos.map((m) => m.h.id) : ids;
    await b.withTransactionAsync(async () => {
      for (const id of fuera) await b.runAsync('DELETE FROM mias WHERE id = ?', id);
      for (const id of salen) await b.runAsync('DELETE FROM hechos WHERE id = ? AND enviado = 0', id);
      for (const { h, motivo } of malos) await b.runAsync('INSERT OR REPLACE INTO avisos (id, autor, texto) VALUES (?, ?, ?)', h.id, h.autor, `${h.datos.tipo === 'pedido' ? 'Tu pedido no entró. ' : ''}${motivo}`);
      for (const id of borradas) { await b.runAsync('DELETE FROM hechos WHERE autor = ? AND enviado = 0', id); await b.runAsync('DELETE FROM avisos WHERE autor = ?', id); await b.runAsync('DELETE FROM fotos WHERE autor = ?', id); }
      if (vieja) return;
      if (r.hechos) {
        await b.runAsync('DELETE FROM hechos WHERE enviado = 1');
        for (const h of r.hechos) await b.runAsync('INSERT OR REPLACE INTO hechos (id, ts, autor, datos, enviado) VALUES (?, ?, ?, ?, 1)', h.id, h.ts, h.autor, JSON.stringify(h.datos));
        // Lo que aún no sale va después de lo que ya llegó, aunque el reloj del celular esté atrasado.
        await b.runAsync('UPDATE hechos SET ts = ts + ? WHERE enviado = 0', Math.max(0, (r.hechos.at(-1)?.ts ?? 0) + 1 - Math.min(...pendientes.filter((h) => !ids.includes(h.id)).map((h) => h.ts), Infinity)));
        await ajustar('version', r.version);
      }
      if (n !== undefined) await ajustar('n', String(n));
    });
    if (fuera.length) {
      // Lo del celular se borra de último: si algo falla aquí, en el servidor ya no está.
      try { for (const f of fotos) if (f) borrarFoto(f); for (const id of borradas) await borrarLlave(id); } catch {}
      cuentas.current = cuentas.current.filter((c) => !fuera.includes(c.id));
      setMias((m) => m.filter((id) => !fuera.includes(id)));
      setYo((y) => (y && fuera.includes(y) ? undefined : y));
      setError(borradas.length ? 'La cuenta quedó borrada.' : 'Una cuenta de este celular se abrió en otro celular. Aquí ya no se puede usar.');
    }
    const cambio = salen.length > 0 || fuera.length > 0 || (!vieja && !!r.hechos);
    if (cambio) await leer();
    return { vieja, cambio };
  }), [enTurno, leer]);

  /** Lo que llevo de otras personas, sin lo vencido ni lo que ya es de este celular. */
  const loLlevado = useCallback(async () => {
    const b = db.current!;
    const filas = await b.getAllAsync<{ ida: string; vuelta: string | null }>('SELECT ida, vuelta FROM llevo');
    const propias = (await b.getAllAsync<{ id: string }>('SELECT id FROM mias')).map((x) => x.id);
    return juntar(filas.map((f): Llevo => ({ ida: JSON.parse(f.ida), ...(f.vuelta && { vuelta: JSON.parse(f.vuelta) }) })), SIN_NADA, propias, Date.now());
  }, []);

  /** Con señal, entrega lo que llevo de otros y guarda sus respuestas. Si falla, se intenta después sin decir nada. */
  const llevar = useCallback(async () => {
    try {
      const c = cuentas.current[0], lista = (await loLlevado()).filter((l) => l.ida.com === miComunidad.current);
      if (!c || !lista.length || (Date.now() - subido.current < CADA_CUANTO && lista.every((l) => l.vuelta?.de === l.ida.n))) return;
      subido.current = Date.now();
      // shortcut: sube y baja todo de una vez; si con poca señal no alcanza el tiempo, mandar de a pocas.
      const { vueltas } = await mandarSobres(lista.map(({ ida, vuelta }) => (vuelta?.de === ida.n ? { ...ida, tiene: vuelta.version } : ida)), c);
      await enTurno(async () => {
        for (const v of vueltas) {
          if ('igual' in v) continue;
          const ida = lista.find((l) => l.ida.persona === v.persona)?.ida;
          if (!ida) continue;
          // Solo se borra lo que se mandó: mientras tanto pudo llegar algo más nuevo.
          if ('no' in v) await db.current!.runAsync('DELETE FROM llevo WHERE persona = ? AND ida = ?', v.persona, JSON.stringify(ida));
          else await db.current!.runAsync('UPDATE llevo SET vuelta = ? WHERE persona = ?', JSON.stringify(v), v.persona);
        }
        setLlevo((await loLlevado()).length);
      });
      return vueltas.some((v) => 'caja' in v);
    } catch {}
  }, [enTurno, loLlevado]);

  const entrarA = (c?: Comunidad) => { miComunidad.current = c?.id; usarComunidad(c?.id); setComunidad(c); };
  const hablarRef = useRef<() => void>(undefined);
  const hablar = useCallback(async () => {
    if (!SERVIDOR || !cuentas.current.length) return;
    if (hablando.current) { otraVez.current = true; return; }
    hablando.current = true;
    let vieja = false;
    try {
      do {
        otraVez.current = false;
        const b = db.current!, van = hechos.current.filter((h) => !h.enviado).slice(0, 100);
        const version = (await b.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'version'`))?.v;
        const r = await sincronizar(cuentas.current, van.map(({ id, autor, datos }) => ({ id, autor, datos })), version, porDonde());
        movido.current = Date.now(); setViene((v) => (JSON.stringify(v) === JSON.stringify(r.viene ?? {}) ? v : r.viene ?? {}));
        ({ vieja } = await asentar(r, van.map((h) => h.id)));
        for (const f of await b.getAllAsync<{ id: string; autor: string }>('SELECT * FROM fotos')) {
          const jpg = await bytesFoto(f.id), c = cuentas.current.find((x) => x.id === f.autor);
          if (jpg && c) await subirFoto(f.id, jpg, c).catch((x) => { if (!(x instanceof NoAceptado)) throw x; });
          await b.runAsync('DELETE FROM fotos WHERE id = ?', f.id);
        }
        setSinSenal(false);
      } while (!vieja && cuentas.current.length && (otraVez.current || hechos.current.some((h) => !h.enviado)));
      // Sin esperar: lo de otros no frena lo propio. Si entregó algo, vuelve a preguntar: puede ser la oferta que quiere ver.
      llevar().then((algo) => { if (algo) hablarRef.current?.(); });
    } catch (x) {
      if (x instanceof NoAceptado) setError(x.message); else setSinSenal(true);
    } finally { hablando.current = false; }
  }, [asentar, llevar]);
  hablarRef.current = hablar;

  useEffect(() => {
    (async () => {
      const b = await SQLite.openDatabaseAsync('campo.db');
      await b.execAsync(TABLAS);
      db.current = b;
      const ids = (await b.getAllAsync<{ id: string }>('SELECT id FROM mias')).map((x) => x.id);
      for (const id of ids) { const llave = await leerLlave(id); if (llave) cuentas.current.push({ id, llave }); }
      const c = (await b.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'comunidad'`))?.v;
      if (c) entrarA(JSON.parse(c));
      // La app se cerró sin saber si la cuenta quedó: al volver a intentar es la misma, no otra.
      const medio = (await b.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'intento'`))?.v;
      if (medio) { const { id, funda } = JSON.parse(medio), llave = await leerLlave(id); if (llave) { intento.current = { id, llave }; fundando.current = funda ?? null; } }
      setMias(ids);
      await leer();
      setLlevo((await loLlevado()).length);
      hablar();
    })().catch((x) => setFallo(String(x?.message ?? x)));
    const reloj = setInterval(() => { if (AppState.currentState === 'active') hablar(); }, 60000);
    const vuelve = AppState.addEventListener('change', (s) => { if (s === 'active') hablar(); });
    // Mientras lleva un viaje, manda por dónde va cada minuto, aunque la pantalla esté apagada.
    cuandoSeMueva((primera) => { if (primera || Date.now() - movido.current > 60000) { movido.current = Date.now(); hablar(); } });
    return () => { clearInterval(reloj); vuelve.remove(); cuandoSeMueva(); };
  }, [hablar, leer, loLlevado]);

  useEffect(() => { if (estado) programar(recordatorios(estado, mias, Date.now())); }, [estado, mias]);
  // Si el viaje ya no es de este celular (lo soltó, o el líder buscó a otro), se apaga el GPS.
  useEffect(() => { const s = compartiendo(), t = s && estado?.salidas[s]?.transportador; if (estado && s && !(t && mias.includes(t))) dejar(s); }, [estado, mias]);
  const espero = estado ? JSON.stringify(diasQueEspero(estado, mias, Date.now())) : '';
  useEffect(() => { if (espero) esperar(JSON.parse(espero)); }, [espero]);
  useEffect(() => { avisarViaje(viene); }, [viene]);

  /** Deja en este celular una cuenta que el servidor acaba de pasarle, con `llaveNueva`. */
  const abrirCuenta = useCallback(async ({ id }: { id: string }) => {
    const llave = llaveNueva.current!;
    await guardarLlave(id, llave);
    await db.current!.runAsync('INSERT OR IGNORE INTO mias (id) VALUES (?)', id);
    await db.current!.runAsync(`DELETE FROM ajustes WHERE k = 'version'`);
    await ajustar('cuentasDesde', String(Date.now()));
    cuentas.current = [...cuentas.current.filter((c) => c.id !== id), { id, llave }];
    setMias((m) => [...m.filter((x) => x !== id), id]);
    llaveNueva.current = null; setError(undefined);
    await hablar();
  }, [hablar]);

  /** Cambia de comunidad y borra lo que quedaba de la anterior. Solo sin cuentas: así no se pierde nada de nadie. */
  const cambiarA = useCallback((c: Comunidad) => enTurno(async () => {
    const b = db.current!;
    if ((await b.getAllAsync('SELECT id FROM mias')).length) return false;
    // Lo que se lleva de otros se queda: es de ellos.
    await b.withTransactionAsync(async () => { await b.execAsync('DELETE FROM hechos; DELETE FROM avisos; DELETE FROM fotos; DELETE FROM ajustes;'); await ajustar('comunidad', JSON.stringify(c)); });
    entrarA(c); setAvisos([]); setViene({}); mostrar([]);
    return true;
  }), [enTurno, mostrar]);

  const valor = useMemo<Valor | null>(() => {
    if (!estado) return null;
    const guardar = (datos: Datos, autor: string, id: string, enviado = 0) => enTurno(async () => {
      // Cuenta nueva que otra de este celular ya recibió del servidor un instante antes: solo falta anotar que es mía.
      if (enviado && hechos.current.some((h) => h.id === id)) { await db.current!.runAsync('INSERT OR IGNORE INTO mias (id) VALUES (?)', id); return true; }
      const hecho: Guardado = { id, ts: Math.max(Date.now(), (hechos.current.at(-1)?.ts ?? 0) + 1), autor, datos, enviado };
      const lista = [...hechos.current, hecho], malo = calcular(lista).rechazados.find((x) => x.hecho.id === id);
      if (malo) { setError(malo.motivo); return false; }
      try {
        const b = db.current!;
        await b.withTransactionAsync(async () => {
          await b.runAsync('INSERT INTO hechos (id, ts, autor, datos, enviado) VALUES (?, ?, ?, ?, ?)', id, hecho.ts, autor, JSON.stringify(datos), enviado);
          if (datos.tipo === 'persona') await b.runAsync('INSERT INTO mias (id) VALUES (?)', id);
          const fotos = datos.tipo === 'recibir' ? datos.malos.map((m) => m.foto) : datos.tipo === 'reclamar' ? [datos.malo.foto] : datos.tipo === 'oferta' && datos.foto !== estado.ofertas[datos.id]?.foto ? [datos.foto] : [];
          if (SERVIDOR) for (const f of fotos) if (f) await b.runAsync('INSERT OR IGNORE INTO fotos (id, autor) VALUES (?, ?)', f, autor);
        });
      } catch { setError(NO_GUARDO); return false; }
      mostrar(lista); setError(undefined);
      return true;
    });
    return {
      estado, mias, error, porEnviar, sinSenal, avisos, comunidad, limpiarError: () => setError(undefined),
      yo: yo && estado.personas[yo] ? { ...estado.personas[yo], rol: rol && estado.personas[yo].roles.includes(rol) ? rol : estado.personas[yo].rol } : undefined,
      entrar: (id, r) => { setYo(id); setRol(r); setCarrito({}); setError(undefined); hablar(); },
      hacer: async (datos, autor = yo ?? '', id = nuevoId()) => { const ok = await guardar(datos, autor, id); if (ok) hablar(); return ok; },
      elegirComunidad: async (c) => {
        try {
          setError(undefined);
          if (c.id === comunidad?.id) return true; // Con lo que quedó a medias: así un reintento no crea otra cuenta.
          if (!await cambiarA(c)) { setError('Este celular ya tiene una cuenta en otra comunidad.'); return false; }
          intento.current = null; fundando.current = null; llaveNueva.current = null; google.current = null;
          return true;
        } catch { setError(NO_GUARDO); return false; }
      },
      registrar: async (datos, conGoogle) => {
        // Si se cayó la señal sin saber si la cuenta quedó, se reintenta la misma: así no sale repetida.
        const cuenta = (intento.current ??= { id: nuevoId(), llave: nuevaLlave() });
        const funda = datos.comunidad && { id: (fundando.current ??= nuevoId()), nombre: datos.comunidad.nombre.trim() };
        try {
          if (funda && mias.length) { setError('Este celular ya tiene una cuenta en otra comunidad.'); return; }
          if (funda) usarComunidad(funda.id);
          if (SERVIDOR) {
            await guardarLlave(cuenta.id, cuenta.llave);
            await ajustar('intento', JSON.stringify({ id: cuenta.id, funda: fundando.current ?? undefined }));
            const r = await sincronizar([{ ...cuenta, ...(conGoogle && google.current && { google: google.current }) }], [{ id: cuenta.id, autor: '', datos }], undefined, undefined, funda && '/fundar');
            if (r.rechazados.length) { setError(r.rechazados[0].motivo); return; }
            if (funda) await cambiarA(funda);
            // Lo que venga de un vecino desde antes de esta cuenta ya es viejo.
            if (r.n) await enTurno(() => ajustar('n', String(r.n)));
          }
        } catch (x) { setError(sinRed(x, 'Para crear la cuenta hace falta señal, solo esta vez. Intenta otra vez.')); return; }
        finally { usarComunidad(miComunidad.current); }
        if (!await guardar(datos, '', cuenta.id, SERVIDOR ? 1 : 0)) return;
        intento.current = null; google.current = null; fundando.current = null;
        if (SERVIDOR) cuentas.current.push(cuenta);
        setMias((m) => [...m, cuenta.id]);
        await db.current!.runAsync(`DELETE FROM ajustes WHERE k IN ('version', 'intento')`);
        await ajustar('cuentasDesde', String(Date.now()));
        hablar();
        return cuenta.id;
      },
      codigoPara: async (persona) => {
        const c = cuentas.current.find((x) => x.id === yo);
        if (!c) return;
        try { setError(undefined); return (await pedirCodigo(persona, c)).codigo; }
        catch (x) { setError(sinRed(x, 'Para sacar el código hace falta señal. Intenta otra vez.')); }
      },
      recuperar: async (codigo) => {
        try { await abrirCuenta(await recuperarCuenta(codigo.trim().toUpperCase(), (llaveNueva.current ??= nuevaLlave()))); }
        catch (x) { setError(sinRed(x, 'Para abrir la cuenta hace falta señal, solo esta vez. Intenta otra vez.')); return false; }
        return true;
      },
      conGoogle: async () => {
        try {
          setError(undefined); google.current = null;
          const g = await pedirGoogle();
          if (!g) return;
          const r = await entrarGoogle(g.permiso, (llaveNueva.current ??= nuevaLlave()));
          if ('nuevo' in r) { google.current = g.permiso; return { nombre: g.nombre }; }
          await abrirCuenta(r);
        } catch (x) { setError(sinRed(x, 'No se pudo entrar con Google. Revisa que haya señal e intenta otra vez.')); }
      },
      borrarTodo: () => enTurno(async () => {
        await db.current!.execAsync('DELETE FROM hechos; DELETE FROM mias; DELETE FROM fotos; DELETE FROM avisos; DELETE FROM ajustes; DELETE FROM llevo;');
        await Storage.clear(); // los caminos a medio grabar
        setLlevo(0); subido.current = 0;
        cuentas.current = []; entrarA(); setMias([]); setYo(undefined); setCarrito({}); setAvisos([]); mostrar([]);
      }),
      llevo, viene,
      armarPaquete: () => enTurno(async () => {
        const lista = await loLlevado(), c = cuentas.current;
        let mia: Paquete['idas'] = [];
        if (SERVIDOR && c.length) {
          const persona = c[0].id, n = Date.now(), version = (await db.current!.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'version'`))?.v;
          const cuerpo = { personas: c.map(({ id, llave }) => ({ id, llave })), hechos: hechos.current.filter((h) => !h.enviado).slice(0, 100).map(({ id, autor, datos }) => ({ id, autor, datos })), version };
          mia = [{ persona, n, ...(miComunidad.current && { com: miComunidad.current }), caja: await cerrar(c[0].llave, JSON.stringify(cuerpo), sello('ida', { persona, n })) }];
        }
        const armar = () => JSON.stringify({ v: 1, idas: [...mia, ...lista.map((l) => l.ida)], vueltas: lista.flatMap((l) => (l.vuelta ? [l.vuelta] : [])) } satisfies Paquete);
        let texto = armar();
        // Si no cabe, se quedan por fuera los más viejos: un paquete muy grande no lo recibe nadie.
        while (texto.length > MAX_PAQUETE && lista.pop()) texto = armar();
        return texto;
      }),
      recibirPaquete: async (texto) => {
        try {
          const p = leerPaquete(texto);
          let novedades = false;
          // Primero lo que contesta a mis cuentas, de la respuesta más vieja a la más nueva.
          for (const v of [...p.vueltas].sort((a, b) => a.n - b.n)) {
            const c = cuentas.current.find((x) => x.id === v.persona);
            if (!c) continue;
            let r: Respuesta & { recibidos: string[] };
            // Una respuesta falsa o que no abre se deja pasar sin tocar nada.
            try { r = JSON.parse(await abrir(c.llave, v.caja, sello('vuelta', v))); } catch { continue; }
            // Si aquel sobre salió antes de sumar otra cuenta aquí, la respuesta no trae lo de esa cuenta: solo sirve para avisar.
            const desde = Number((await db.current!.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'cuentasDesde'`))?.v ?? 0);
            if ((await asentar(r, r.recibidos, v.de <= desde ? 0 : v.n)).cambio) novedades = true;
          }
          // Lo de otra comunidad no lo puede entregar este celular: mejor decirlo que guardarlo para nada.
          const ajenas = p.idas.length; p.idas = p.idas.filter((i) => i.com === miComunidad.current);
          const deOtra = ajenas > p.idas.length;
          const personas = await enTurno(async () => {
            const b = db.current!, juntos = juntar(await loLlevado(), p, (await b.getAllAsync<{ id: string }>('SELECT id FROM mias')).map((x) => x.id), Date.now());
            await b.withTransactionAsync(async () => {
              await b.runAsync('DELETE FROM llevo');
              for (const l of juntos) await b.runAsync('INSERT INTO llevo (persona, ida, vuelta) VALUES (?, ?, ?)', l.ida.persona, JSON.stringify(l.ida), l.vuelta ? JSON.stringify(l.vuelta) : null);
            });
            return juntos.length;
          });
          setLlevo(personas); setError(p.idas.some((i) => malaHora(i.n, Date.now())) ? 'No se guardó todo. Revisen la fecha y la hora de los dos celulares.' : deOtra ? 'Eso es de otra comunidad y este celular no lo puede enviar. Busquen a un vecino de la misma.' : undefined);
          hablar();
          return { novedades, personas };
        } catch (x) { setError(x instanceof Error && x.message.startsWith('Ese archivo') ? x.message : NO_GUARDO); }
      },
      quitarAviso: (id) => { setAvisos((a) => a.filter((x) => x.id !== id)); db.current!.runAsync('DELETE FROM avisos WHERE id = ?', id).catch(() => {}); },
      diaElegido, elegirDia, carrito, vaciarCarrito: () => setCarrito({}),
      ponerEnCarrito: (o, n) => setCarrito((c) => { const { [o]: _, ...resto } = c; return n > 0 ? { ...resto, [o]: n } : resto; }),
    };
  }, [estado, error, yo, rol, mias, carrito, diaElegido, porEnviar, sinSenal, avisos, comunidad, llevo, viene, enTurno, cambiarA, mostrar, hablar, asentar, loLlevado, abrirCuenta]);

  return valor ? <Contexto value={valor}>{children}</Contexto> : cargando(fallo);
}
