import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUGA, codificar, descodificar, distancia, recortar, ruta, type Red, trazo } from './caminos.ts';

const p = (lat: number, lon: number) => ({ lat, lon });
/** Red de juguete: una L desde Buga, 0,05 grados al este y 0,05 al norte, con 8 km de largo real en cada brazo. */
const esquina = p(BUGA.lat, BUGA.lon + 0.05), punta = p(BUGA.lat + 0.05, BUGA.lon + 0.05);
const red: Red = { t: [codificar([BUGA, esquina]), codificar([esquina, punta])], m: [8000, 8000] };
const cerca = (a: number, b: number, margen = 0.1) => assert.ok(Math.abs(a - b) <= margen, `${a} no está cerca de ${b}`);

test('polyline de Google, ida y vuelta', () => {
  const ejemplo = [p(38.5, -120.2), p(40.7, -120.95), p(43.252, -126.453)];
  assert.equal(codificar(ejemplo), '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  assert.deepEqual(descodificar('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), ejemplo);
});

test('descodificar con basura no revienta', () => {
  for (const t of ['', ' ', '\n\n', '~~~~~~~~~~~~', '_', '_p~iF', 'ñññ', null as never]) assert.deepEqual(descodificar(t), []);
  assert.deepEqual(descodificar('_p~iF~ps|U!!basura'), [p(38.5, -120.2)]);
});

test('recortar quita la salida y la llegada, y cabe en 3000 letras', () => {
  const recto = Array.from({ length: 2001 }, (_, i) => p(BUGA.lat + Math.sin(i) / 2000, BUGA.lon + 0.2 - i * 0.0001));
  const r = recortar(recto);
  assert.ok(codificar(r).length <= 3000 && r.length >= 2);
  // Quieto en la casa con el GPS temblando, y termina donde un comprador que no vive en el centro.
  const casa = p(3.9, -76.1), quieto = Array.from({ length: 40 }, (_, i) => p(3.9 + (i % 2) * 0.0003, -76.1));
  const viaje = [...quieto, ...Array.from({ length: 200 }, (_, i) => p(3.9, -76.1 - i * 0.0003))], c = recortar(viaje);
  assert.ok(c.length >= 2 && c.every((q) => distancia(q, casa) > 0.3 && distancia(q, viaje.at(-1)!) > 0.3));
  assert.ok(r.every((q) => distancia(q, BUGA) > 1.5));
  assert.deepEqual(recortar([p(3.9, -76.2), p(3.9, -76.2001)]), []);
  assert.deepEqual(recortar([]), []);
  assert.deepEqual(recortar([BUGA, p(3.9, -76.2)]), []);
});

test('sigue la vía y usa el largo real', () => {
  assert.deepEqual(ruta([], [], red), { km: 0, orden: [], aprox: false });
  const r = ruta([punta], [], red);
  cerca(r.km, 16);
  assert.equal(r.aprox, false);
});

test('sale de la más lejana', () => {
  const r = ruta([esquina, punta], [], red);
  assert.deepEqual(r.orden, [1, 0]);
  cerca(r.km, 16);
});

test('sin vía o sin conexión: recta por 1,6 y aprox', () => {
  const lejos = p(BUGA.lat - 0.1, BUGA.lon);
  const r = ruta([lejos], [], red);
  cerca(r.km, distancia(lejos, BUGA) * 1.6);
  assert.equal(r.aprox, true);
  const isla: Red = { t: [...red.t, codificar([p(4, -76), p(4, -76.01)])], m: [...red.m, 1100] };
  assert.equal(ruta([p(4, -76)], [], isla).aprox, true);
});

test('un camino grabado donde no hay mapa se usa y se pega a la vía a menos de 60 m', () => {
  const finca = p(punta.lat, punta.lon + 0.05);
  assert.equal(ruta([finca], [], red).aprox, true);
  // Arranca a unos 33 m de la punta de la vía; dos pedazos para que también se peguen entre ellos.
  const medio = p(punta.lat, punta.lon + 0.025);
  const r = ruta([finca], [codificar([p(punta.lat + 0.0003, punta.lon), medio]), codificar([medio, finca])], red);
  assert.equal(r.aprox, false);
  cerca(r.km, 16 + distancia(punta, finca), 0.2);
  assert.equal(ruta([finca], [codificar([p(punta.lat + 0.002, punta.lon), finca]), 'basura'], red).aprox, true);
});

// Coordenadas de los nodos `place` de OpenStreetMap (consultados el 28 dic 2026).
const HABANA = p(3.879733, -76.1938698);
const VEREDAS = [HABANA, p(3.881286, -76.2041943), p(3.9007552, -76.2124286), p(3.8603609, -76.2423491), p(3.8883073, -76.2666767), p(3.8206441, -76.2401209), p(3.8801683, -76.0987079), p(3.891604, -76.3425753)];

test('mapa real: La Habana a Buga', () => {
  const r = ruta([HABANA], []);
  assert.equal(r.aprox, false);
  assert.ok(r.km > distancia(HABANA, BUGA) && r.km < 25, `${r.km} km`);
});

test('mapa real: 8 fincas en menos de 200 ms', () => {
  ruta([HABANA], []); // el mapa se arma una sola vez
  const t = performance.now(), r = ruta(VEREDAS, []), ms = performance.now() - t;
  assert.deepEqual([...r.orden].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.ok(r.km > 20 && r.km < 200, `${r.km} km`);
  assert.ok(ms < 200, `${ms} ms`);
});

test('el dibujo del camino mide lo mismo que la ruta', () => {
  const r = ruta(VEREDAS, []), puntos = [...r.orden.map((i) => VEREDAS[i]), BUGA], t = trazo(puntos, []);
  const km = t.slice(1).reduce((s, p, i) => s + distancia(t[i], p), 0);
  assert.deepEqual(t[0], puntos[0]);
  assert.deepEqual(t.at(-1), BUGA);
  assert.ok(km > r.km * 0.85 && km < r.km * 1.15, `dibujo ${km} km, ruta ${r.km} km`);
});
