// Arma src/nombres.json: pueblos, veredas, barrios, vías principales y ríos de OpenStreetMap (licencia ODbL), para que el mapa se entienda. Se corre una vez.
// node herramientas/nombres.mjs [respuesta-de-overpass.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { codificar, simplificar } from '../src/caminos.ts';

const ZONA = '(3.70,-76.46,4.12,-75.95)';
const CONSULTA = `[out:json][timeout:120];(node["place"~"^(city|town|village|hamlet|suburb|neighbourhood|locality)$"]${ZONA};way["highway"~"^(motorway|trunk|primary|secondary)$"]${ZONA};way["waterway"="river"]${ZONA};);out body geom;`;
const bajar = async () => {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'mapa-local/1.0' }, body: new URLSearchParams({ data: CONSULTA }), signal: AbortSignal.timeout(180000) });
  if (!r.ok) throw new Error(`Overpass contestó ${r.status}; nombres.json queda como estaba.`);
  return r.json();
};
const { elements } = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await bajar();
// 0 se ve de lejos; 3 solo de cerca.
const NIVEL = { city: 0, town: 0, village: 1, hamlet: 2, locality: 2, suburb: 3, neighbourhood: 3 };
const lineas = (sirve) => elements.filter((e) => e.type === 'way' && sirve(e.tags)).map((e) => codificar(simplificar(e.geometry, 15)));
const n = elements.filter((e) => e.type === 'node' && e.tags.name).map((e) => [e.tags.name, +e.lat.toFixed(4), +e.lon.toFixed(4), NIVEL[e.tags.place]]).sort((a, b) => a[3] - b[3]);
const texto = JSON.stringify({ fuente: '© OpenStreetMap contributors, ODbL', n, v: lineas((t) => t.highway), r: lineas((t) => t.waterway) });
writeFileSync(new URL('../src/nombres.json', import.meta.url), texto);
console.log({ nombres: n.length, bytes: Buffer.byteLength(texto) });
