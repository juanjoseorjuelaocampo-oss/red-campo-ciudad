// Caminos para el transportador, calculados en el celular y sin internet. Sin nada de Expo: se prueba con Node.
import { distancia, type Lugar } from './reglas.ts';
import mapa from './caminos.json' with { type: 'json' };

/** `t`: tramos entre cruces, codificados. `m`: largo real de cada uno en metros. Se arma con herramientas/caminos.mjs. */
export type Red = { t: string[]; m: number[] };

export const BUGA: Lugar = { lat: 3.9009, lon: -76.2978 };

const RAD = Math.PI / 180;
export { distancia };

export function codificar(p: Lugar[]): string {
  let t = '', lat = 0, lon = 0;
  const escribir = (n: number) => {
    let v = n < 0 ? ~(n << 1) : n << 1;
    for (; v >= 32; v >>= 5) t += String.fromCharCode((32 | (v & 31)) + 63);
    t += String.fromCharCode(v + 63);
  };
  for (const q of p) {
    const a = Math.round(q.lat * 1e5), o = Math.round(q.lon * 1e5);
    escribir(a - lat); escribir(o - lon);
    lat = a; lon = o;
  }
  return t;
}

/** Si algo viene mal, devuelve los puntos buenos que alcanzó a leer. */
export function descodificar(t: string): Lugar[] {
  const p: Lugar[] = [];
  if (typeof t !== 'string') return p;
  let i = 0, lat = 0, lon = 0;
  const leer = () => {
    let v = 0;
    for (let s = 0; s <= 25; s += 5) {
      const c = t.charCodeAt(i++) - 63;
      if (!(c >= 0 && c <= 63)) break;
      v |= (c & 31) << s;
      if (c < 32) return v & 1 ? ~(v >> 1) : v >> 1;
    }
    return NaN;
  };
  while (i < t.length) {
    lat += leer(); lon += leer();
    if (!(Math.abs(lat) <= 90e5 && Math.abs(lon) <= 180e5)) break;
    p.push({ lat: lat / 1e5, lon: lon / 1e5 });
  }
  return p;
}

// Plano local en metros: a esta escala basta y es mucho más rápido que la esfera.
const MY = 111195, MX = MY * Math.cos(3.9 * RAD);
const metros = (a: Lugar, b: Lugar) => Math.hypot((b.lat - a.lat) * MY, (b.lon - a.lon) * MX);
/** Punto del segmento ab más cercano a p: qué tan adelante va (0 a 1) y a cuántos metros queda. */
function proyectar(p: Lugar, a: Lugar, b: Lugar) {
  const dx = (b.lon - a.lon) * MX, dy = (b.lat - a.lat) * MY, px = (p.lon - a.lon) * MX, py = (p.lat - a.lat) * MY;
  const f = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return { f, d: Math.hypot(px - f * dx, py - f * dy) };
}
const entre = (a: Lugar, b: Lugar, f: number): Lugar => ({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f });

/** Douglas-Peucker: quita los puntos que se apartan menos de `tolerancia` metros. */
export function simplificar(p: Lugar[], tolerancia: number): Lugar[] {
  if (p.length < 3) return p;
  const queda = new Set([0, p.length - 1]), pila = [[0, p.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop()!;
    let k = 0, lejos = tolerancia;
    for (let x = i + 1; x < j; x++) { const { d } = proyectar(p[x], p[i], p[j]); if (d > lejos) { lejos = d; k = x; } }
    if (k) { queda.add(k); pila.push([i, k], [k, j]); }
  }
  return p.filter((_, i) => queda.has(i));
}

export function recortar(p: Lugar[]): Lugar[] {
  // En línea recta: con el celular quieto el GPS tiembla, y lo andado sube sin haberse ido de la casa.
  const sale = p.findIndex((q) => distancia(q, p[0]) > 0.3);
  if (sale < 0) return [];
  let r = p.slice(sale);
  const llegada = r.findIndex((q) => distancia(q, BUGA) <= 1.5), fin = p[p.length - 1];
  // Si no pasó por el centro, el final puede ser la puerta de un comprador: tampoco se muestra.
  r = r.slice(0, llegada >= 0 ? llegada : r.findLastIndex((q) => distancia(q, fin) > 0.3) + 1);
  if (r.length < 2) return [];
  let s = r;
  for (let t = 5; codificar(s).length > 3000; t *= 1.5) s = simplificar(r, t);
  return s;
}

type Segmento = { a: number; b: number; largo: number };
type Grafo = { nodos: Lugar[]; vecinos: [number, number][][]; segmentos: Segmento[]; celdas: Map<number, Segmento[]>; claves: Map<string, number> };
const CELDA = 0.002; // unos 220 m
const celda = (x: number, y: number) => x * 1e6 + y;
const fila = (g: number) => Math.floor(g / CELDA);

function nodo(g: Grafo, p: Lugar) {
  const k = `${Math.round(p.lat * 1e5)},${Math.round(p.lon * 1e5)}`;
  let n = g.claves.get(k);
  if (n === undefined) { n = g.nodos.push(p) - 1; g.vecinos.push([]); g.claves.set(k, n); }
  return n;
}
const unir = (g: Grafo, a: number, b: number, d: number) => { g.vecinos[a].push([b, d]); g.vecinos[b].push([a, d]); };
function segmento(g: Grafo, a: number, b: number, largo: number) {
  if (a === b) return;
  unir(g, a, b, largo);
  const s = { a, b, largo }, p = g.nodos[a], q = g.nodos[b];
  g.segmentos.push(s);
  for (let x = fila(Math.min(p.lat, q.lat)); x <= fila(Math.max(p.lat, q.lat)); x++)
    for (let y = fila(Math.min(p.lon, q.lon)); y <= fila(Math.max(p.lon, q.lon)); y++) {
      const c = g.celdas.get(celda(x, y));
      if (c) c.push(s); else g.celdas.set(celda(x, y), [s]);
    }
}

function armar({ t, m }: Red): Grafo {
  const g: Grafo = { nodos: [], vecinos: [], segmentos: [], celdas: new Map(), claves: new Map() };
  t.forEach((linea, i) => {
    const p = descodificar(linea), largos = p.slice(1).map((q, j) => metros(p[j], q));
    // La línea viene simplificada: se estira al largo real para no comerse las curvas.
    const f = m[i] / largos.reduce((s, d) => s + d, 0) || 1;
    largos.forEach((d, j) => segmento(g, nodo(g, p[j]), nodo(g, p[j + 1]), d * f));
  });
  return g;
}

/** Pega un recorrido grabado al mapa y a los otros donde pasen a menos de 60 m. */
function grabado(g: Grafo, puntos: Lugar[]) {
  if (puntos.length < 2) return;
  const p = [puntos[0]];
  for (let i = 1; i < puntos.length; i++) {
    const partes = Math.ceil(metros(puntos[i - 1], puntos[i]) / 50);
    // shortcut: un salto de más de 20 km es dato dañado y se parte el recorrido ahí.
    if (partes > 400) { grabado(g, puntos.slice(0, i)); grabado(g, puntos.slice(i)); return; }
    for (let k = 1; k <= partes; k++) p.push(entre(puntos[i - 1], puntos[i], k / partes));
  }
  const ids = p.map((q) => nodo(g, q));
  ids.forEach((n, i) => {
    const q = p[i];
    let mejor: { s: Segmento; f: number; d: number } | undefined;
    for (let x = fila(q.lat) - 1; x <= fila(q.lat) + 1; x++)
      for (let y = fila(q.lon) - 1; y <= fila(q.lon) + 1; y++)
        for (const s of g.celdas.get(celda(x, y)) ?? []) {
          const r = proyectar(q, g.nodos[s.a], g.nodos[s.b]);
          if (r.d <= (mejor?.d ?? 60)) mejor = { s, ...r };
        }
    if (!mejor) return;
    const { s, f, d } = mejor;
    if (s.a !== n) unir(g, n, s.a, d + f * s.largo);
    if (s.b !== n) unir(g, n, s.b, d + (1 - f) * s.largo);
  });
  for (let i = 1; i < ids.length; i++) segmento(g, ids[i - 1], ids[i], metros(p[i - 1], p[i]));
}

const bases = new WeakMap<Red, Grafo>();
let ultimo: { red: Red; clave: string; g: Grafo } | undefined;
function grafo(red: Red, caminos: string[]) {
  let base = bases.get(red);
  if (!base) bases.set(red, (base = armar(red)));
  if (!caminos.length) return base;
  const clave = caminos.join('\n');
  if (ultimo?.red === red && ultimo.clave === clave) return ultimo.g;
  const g: Grafo = { nodos: [...base.nodos], vecinos: base.vecinos.map((v) => [...v]), segmentos: [...base.segmentos], celdas: new Map([...base.celdas].map(([k, v]) => [k, [...v]])), claves: new Map(base.claves) };
  for (const c of caminos) grabado(g, descodificar(c));
  ultimo = { red, clave, g };
  return g;
}

/** Por dónde entra un lugar a la red: el punto de vía más cercano, a no más de 1,5 km. */
function entrada(g: Grafo, p: Lugar) {
  let mejor: { s: Segmento; f: number; d: number } | undefined;
  for (const s of g.segmentos) {
    const r = proyectar(p, g.nodos[s.a], g.nodos[s.b]);
    if (r.d <= (mejor?.d ?? 1500)) mejor = { s, ...r };
  }
  return mejor;
}
type Entrada = NonNullable<ReturnType<typeof entrada>>;
const salidas = ({ s, f, d }: Entrada): [number, number][] => [[s.a, d + f * s.largo], [s.b, d + (1 - f) * s.largo]];

/** Dijkstra desde una entrada hasta que ya se sabe cuánto hay a cada una de las otras. Infinity si no hay paso. */
function desde(g: Grafo, origen: Entrada, destinos: (Entrada | undefined)[], previo?: Int32Array) {
  const dist = new Float64Array(g.nodos.length).fill(Infinity), monton: [number, number][] = [];
  const meter = (n: number, d: number, de = -1) => {
    if (d >= dist[n]) return;
    dist[n] = d; if (previo) previo[n] = de;
    let i = monton.length;
    for (let p; i && monton[(p = (i - 1) >> 1)][1] > d; i = p) monton[i] = monton[p];
    monton[i] = [n, d];
  };
  const sacar = () => {
    const tope = monton[0], u = monton.pop()!;
    if (monton.length) {
      let i = 0;
      for (let h = 1; h < monton.length; i = h, h = 2 * h + 1) {
        if (h + 1 < monton.length && monton[h + 1][1] < monton[h][1]) h++;
        if (monton[h][1] >= u[1]) break;
        monton[i] = monton[h];
      }
      monton[i] = u;
    }
    return tope;
  };
  for (const [n, d] of salidas(origen)) meter(n, d);
  const faltan = new Set(destinos.flatMap((e) => (e ? [e.s.a, e.s.b] : [])));
  while (monton.length && faltan.size) {
    const [n, d] = sacar();
    if (d > dist[n]) continue;
    faltan.delete(n);
    for (const [v, largo] of g.vecinos[n]) meter(v, d + largo, n);
  }
  return destinos.map((e) => {
    if (!e) return Infinity;
    const directo = e.s === origen.s ? origen.d + Math.abs(e.f - origen.f) * e.s.largo + e.d : Infinity;
    return Math.min(directo, ...salidas(e).map(([n, d]) => dist[n] + d));
  });
}

/** El camino por las vías entre unos lugares ya ordenados, para dibujarlo. Donde no hay vía conocida, línea recta. */
export function trazo(lugares: Lugar[], caminos: string[], red: Red = mapa): Lugar[] {
  const g = grafo(red, caminos), e = lugares.map((p) => entrada(g, p));
  return lugares.flatMap((p, i) => {
    const a = e[i], b = e[i + 1], otro = lugares[i + 1];
    if (!otro || !a || !b || a.s === b.s) return [p];
    // Se busca desde el destino hacia acá: así la fila de nodos ya sale en orden.
    const previo = new Int32Array(g.nodos.length).fill(-1), fin = salidas(a);
    const [x, y] = fin.map(([n], k) => desde(g, b, [{ s: { a: n, b: n, largo: 0 }, f: 0, d: 0 }], k ? undefined : previo)[0] + fin[k][1]);
    if (Math.min(x, y) === Infinity) return [p];
    if (y < x) desde(g, b, [a], previo);
    const linea = [p];
    for (let n = x <= y ? fin[0][0] : fin[1][0]; n >= 0; n = previo[n]) linea.push(g.nodos[n]);
    return linea;
  });
}

export function ruta(fincas: Lugar[], caminos: string[], red: Red = mapa): { km: number; orden: number[]; aprox: boolean } {
  const n = fincas.length;
  if (!n) return { km: 0, orden: [], aprox: false };
  const g = grafo(red, caminos), puntos = [...fincas, BUGA], e = puntos.map((p) => entrada(g, p));
  const km = puntos.map(() => new Array<number>(n + 1).fill(0)), recta = puntos.map(() => new Array<boolean>(n + 1).fill(false));
  for (let i = 0; i < n; i++) {
    const origen = e[i], d = origen ? desde(g, origen, e.slice(i + 1)) : [];
    for (let j = i + 1; j <= n; j++) {
      const x = d[j - i - 1] ?? Infinity, sinVia = x === Infinity;
      km[i][j] = km[j][i] = sinVia ? distancia(puntos[i], puntos[j]) * 1.6 : x / 1000;
      recta[i][j] = recta[j][i] = sinVia;
    }
  }
  const largo = (o: number[]) => o.reduce((s, x, i) => s + km[x][o[i + 1] ?? n], 0);
  // Sale de la más lejana; las demás entran donde menos alargan y después se prueba moverlas de puesto.
  const lejos = fincas.map((_, i) => i).sort((a, b) => km[b][n] - km[a][n]);
  const meter = (o: number[], x: number) => o.map((_, i) => [...o.slice(0, i + 1), x, ...o.slice(i + 1)]).reduce((a, b) => (largo(b) < largo(a) ? b : a));
  let orden = [lejos[0]];
  for (const x of lejos.slice(1)) orden = meter(orden, x);
  for (let mejoro = true; mejoro; ) {
    mejoro = false;
    for (const x of orden.slice(1)) {
      const otro = meter(orden.filter((y) => y !== x), x);
      if (largo(otro) < largo(orden) - 1e-9) { orden = otro; mejoro = true; }
    }
  }
  return { km: largo(orden), orden, aprox: orden.some((x, i) => recta[x][orden[i + 1] ?? n]) };
}
