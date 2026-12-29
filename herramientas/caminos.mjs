// Arma src/caminos.json con las vías de OpenStreetMap (licencia ODbL) de la zona rural de Buga. Se corre una vez.
// node herramientas/caminos.mjs [respuesta-de-overpass.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { codificar, distancia, simplificar } from '../src/caminos.ts';

const ESPEJOS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const VIAS = 'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|road|track';
const CONSULTA = `[out:json][timeout:120];way["highway"~"^(${VIAS})(_link)?$"](3.78,-76.36,4.05,-75.98);out body;>;out skel qt;`;

async function bajar() {
  for (const url of ESPEJOS) try {
    const r = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'mapa-local/1.0' }, body: new URLSearchParams({ data: CONSULTA }), signal: AbortSignal.timeout(180000) });
    if (r.ok) return await r.json();
    console.error(url, r.status);
  } catch (x) { console.error(url, x.message); }
  throw new Error('No respondió ningún espejo; caminos.json queda como estaba.');
}

const { elements, osm3s } = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await bajar();
const lugar = new Map(elements.filter((e) => e.type === 'node').map((e) => [e.id, { lat: e.lat, lon: e.lon }]));
const vecinos = new Map();
const unir = (a, b) => (vecinos.get(a) ?? vecinos.set(a, new Set()).get(a)).add(b);
for (const w of elements) if (w.type === 'way') w.nodes.slice(1).forEach((b, i) => { const a = w.nodes[i]; if (a !== b && lugar.has(a) && lugar.has(b)) { unir(a, b); unir(b, a); } });

// Tramos: de cruce a cruce. La segunda pasada recoge los anillos que no tocan ningún cruce.
const vistos = new Set(), tramos = [];
const clave = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
for (const soloCruces of [true, false]) for (const [inicio, vs] of vecinos) if (!soloCruces || vs.size !== 2) for (let sig of vs) {
  if (vistos.has(clave(inicio, sig))) continue;
  vistos.add(clave(inicio, sig));
  const ids = [inicio, sig];
  while (vecinos.get(sig).size === 2 && sig !== inicio) {
    const [x, y] = vecinos.get(sig), otro = x === ids.at(-2) ? y : x;
    if (vistos.has(clave(sig, otro))) break;
    vistos.add(clave(sig, otro));
    ids.push((sig = otro));
  }
  tramos.push(ids);
}

// Fuera los pedazos sueltos de menos de 2 km: una finca pegada a uno de ellos quedaría sin salida.
const padre = new Map();
const raiz = (x) => { while (padre.has(x)) x = padre.get(x); return x; };
for (const t of tramos) { const a = raiz(t[0]), b = raiz(t.at(-1)); if (a !== b) padre.set(a, b); }
const largo = (p) => p.slice(1).reduce((s, q, i) => s + distancia(p[i], q) * 1000, 0);
const lineas = tramos.map((ids) => ({ r: raiz(ids[0]), p: ids.map((i) => lugar.get(i)) }));
const total = new Map();
for (const l of lineas) total.set(l.r, (total.get(l.r) ?? 0) + largo(l.p));
const utiles = lineas.filter((l) => total.get(l.r) >= 2000);

let texto, tolerancia = 8;
for (; ; tolerancia += 4) {
  // Un anillo simplificado desde su propio inicio perdería la forma: se parte por la mitad.
  const partes = utiles.flatMap(({ p }) => {
    if (codificar([p[0]]) !== codificar([p.at(-1)])) return [p];
    const m = p.length >> 1; return [p.slice(0, m + 1), p.slice(m)];
  });
  texto = JSON.stringify({ fuente: `© OpenStreetMap contributors, ODbL. Datos de ${osm3s?.timestamp_osm_base}`, t: partes.map((p) => codificar(simplificar(p, tolerancia))), m: partes.map((p) => Math.round(largo(p))) });
  if (Buffer.byteLength(texto) < 500000) break;
}
writeFileSync(new URL('../src/caminos.json', import.meta.url), texto);
const km = utiles.reduce((s, l) => s + largo(l.p), 0) / 1000;
console.log({ tramos: utiles.length, km: Math.round(km), descartados: lineas.length - utiles.length, componentes: [...total.values()].filter((v) => v >= 2000).map((v) => Math.round(v / 1000)), tolerancia, bytes: Buffer.byteLength(texto) });
