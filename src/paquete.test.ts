import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAS_LLEVO, juntar, leerPaquete, type Ida, type Vuelta } from './paquete.ts';

const AHORA = 1798500000000, p = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const ida = (i: number, n = AHORA): Ida => ({ persona: p(i), n, caja: 'AAAA' });
const vuelta = (i: number, n = AHORA): Vuelta => ({ ...ida(i, n), de: AHORA, version: 'x' });

test('se queda con lo más nuevo y no guarda lo propio ni lo vencido', () => {
  const l = juntar([{ ida: ida(1, AHORA - 5), vuelta: vuelta(1, AHORA - 5) }], { v: 1, idas: [ida(1), ida(2), ida(3, AHORA - DIAS_LLEVO - 1)], vueltas: [vuelta(1, AHORA - 9), vuelta(4)] }, [p(2)], AHORA);
  assert.deepEqual(l, [{ ida: ida(1), vuelta: vuelta(1, AHORA - 5) }]);
  assert.equal(juntar([], { v: 1, idas: Array.from({ length: 41 }, (_, i) => ida(i + 1, AHORA - i)), vueltas: [] }, [], AHORA).length, 40);
});

test('una fecha imposible no tapa lo verdadero', () => {
  const l = juntar([], { v: 1, idas: [ida(1), ida(1, AHORA + 2 * 86400000)], vueltas: [vuelta(1, Number.MAX_SAFE_INTEGER), vuelta(1)] }, [], AHORA);
  assert.deepEqual(l, [{ ida: ida(1), vuelta: vuelta(1) }]);
});

test('no recibe basura', () => {
  assert.deepEqual(leerPaquete(JSON.stringify({ v: 1, idas: [{ ...ida(1), sobra: 1 }], vueltas: [] })).idas, [ida(1)]);
  for (const x of ['', '{}', 'null', '{"v":1,"idas":[null],"vueltas":[]}', JSON.stringify({ v: 1, idas: [{ ...ida(1), persona: '../x' }], vueltas: [] })]) assert.throws(() => leerPaquete(x), /no es de la app/);
});
