// Lo que un celular le pasa a otro cuando no hay internet. Sin nada de Expo: se prueba con Node.
//
// ida:    lo pendiente de un celular, cerrado para el servidor. Adentro va el mismo cuerpo de /sync.
// vuelta: la respuesta del servidor, cerrada para ese celular. Adentro va la misma respuesta de /sync.
// Quien los lleva no los puede leer ni cambiar. Repetirlos no hace daño: cada hecho tiene su id.

/** `n`: hora en que se cerró. El más nuevo reemplaza al viejo. `caja`: base64 de iv (12) + cifrado + sello (16), AES-256-GCM. */
export type Ida = { persona: string; n: number; caja: string;
  /** La comunidad a la que va. Solo la puede entregar un vecino de la misma. */
  com?: string };
/** `de`: el `n` de la ida que contesta. `version`: para no bajar otra vez lo mismo. */
export type Vuelta = Ida & { de: number; version: string };
export type Paquete = { v: 1; idas: Ida[]; vueltas: Vuelta[] };
/** Lo que lleva este celular de una persona. */
export type Llevo = { ida: Ida; vuelta?: Vuelta };

export const MAX_LLEVO = 40, MAX_PAQUETE = 4_000_000, DIAS_LLEVO = 14 * 86400000;
/** La clave sale de la llave de la cuenta. El servidor guarda sha256(llave), así que los dos la pueden calcular. */
export const textoClave = (hashLlave: string) => `sobre:${hashLlave}`;
/** Va sellado con la caja: nadie puede cambiar de quién es, la fecha ni devolver una ida como si fuera respuesta. */
export const sello = (clase: 'ida' | 'vuelta', s: { persona: string; n: number }) => `${clase}:${s.persona}:${s.n}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const n = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0;
export const esIda = (x: unknown): x is Ida => { const s = x as Ida | null; return !!s && typeof s === 'object' && typeof s.persona === 'string' && UUID.test(s.persona) && n(s.n) && typeof s.caja === 'string' && B64.test(s.caja); };
const esVuelta = (x: unknown): x is Vuelta => esIda(x) && n((x as Vuelta).de) && typeof (x as Vuelta).version === 'string' && (x as Vuelta).version.length <= 64;

/** Lee lo que mandó el otro celular. Lo que llega de afuera no es de fiar. */
export function leerPaquete(texto: string): Paquete {
  const malo = new Error('Ese archivo no es de la app o llegó incompleto.');
  if (texto.length > MAX_PAQUETE) throw malo;
  let x: Paquete;
  try { x = JSON.parse(texto); } catch { throw malo; }
  if (x?.v !== 1 || !Array.isArray(x.idas) || !Array.isArray(x.vueltas) || x.idas.length > MAX_LLEVO + 1 || x.vueltas.length > MAX_LLEVO + 1 || !x.idas.every(esIda) || !x.vueltas.every(esVuelta)) throw malo;
  return { v: 1, idas: x.idas.map(({ persona, n, caja, com }) => ({ persona, n, caja, ...(typeof com === 'string' && UUID.test(com) && { com }) })), vueltas: x.vueltas.map(({ persona, n, caja, de, version }) => ({ persona, n, caja, de, version })) };
}

/** El reloj de quien la cerró, o el de este celular, está mal: no se puede saber cuál es más nueva. */
export const malaHora = (n: number, ahora: number) => n <= ahora - DIAS_LLEVO || n >= ahora + 86400000;
/** Junta lo que ya llevaba con lo que llegó. No guarda lo propio, ni lo viejo, ni más de MAX_LLEVO personas. */
export function juntar(llevo: Llevo[], p: Paquete, mias: string[], ahora: number): Llevo[] {
  const m = new Map(llevo.map((l) => [l.ida.persona, l]));
  for (const ida of p.idas) if (!malaHora(ida.n, ahora) && ida.n > (m.get(ida.persona)?.ida.n ?? 0)) m.set(ida.persona, { ...m.get(ida.persona), ida });
  for (const v of p.vueltas) { const l = m.get(v.persona); if (l && v.n > (l.vuelta?.n ?? 0) && !malaHora(v.n, ahora)) m.set(v.persona, { ...l, vuelta: v }); }
  return [...m.values()].filter((l) => !mias.includes(l.ida.persona) && !malaHora(l.ida.n, ahora))
    .sort((a, b) => b.ida.n - a.ida.n).slice(0, MAX_LLEVO);
}
