import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avisoDeViaje, diasQueEspero, esNuevo, recordatorios } from './recordatorios.ts';
import { calcular, corte, type Datos, type Hecho } from './reglas.ts';

const S = '2027-01-09', ANTES = corte(S) - 3600000;
test('a cada quien se le recuerda lo suyo, y nada que ya pasó', () => {
  let n = 0; const hechos: Hecho[] = [], haz = (autor: string, datos: Datos, id = `h${n}`) => hechos.push({ id, ts: ANTES + n++, autor, datos });
  for (const [id, rol] of [['rosa', 'campesino'], ['luis', 'campesino'], ['julian', 'transportador'], ['ana', 'comprador'], ['beto', 'comprador']] as const) haz('', { tipo: 'persona', nombre: id, celular: '', rol, condiciones: 1 }, id);
  for (const f of ['rosa', 'luis']) haz(f, { tipo: 'oferta', id: `o-${f}`, producto: 'x', variedad: '', medida: 'kilo', precio: 1000, cantidad: 90, dura: '' });
  haz('julian', { tipo: 'tomar', salida: S, valor: 30000 });
  for (let i = 0; i < 5; i++) haz('ana', { tipo: 'pedido', salida: S, direccion: 'a', codigo: '1234', items: [{ oferta: 'o-rosa', cantidad: 1 }] });
  const { estado, rechazados } = calcular(hechos); assert.deepEqual(rechazados, []);
  const de = (id: string, ts = ANTES + 1000) => recordatorios(estado, [id], ts).map((r) => [new Date(r.ts - 5 * 3600000).toISOString().slice(5, 16), r.texto]);
  assert.deepEqual(de('ana'), [['01-07T18:05', 'Mira si sale tu pedido del sábado 9.'], ['01-09T07:00', 'Hoy llega tu pedido. Ten a la mano el código.']]);
  assert.deepEqual(de('rosa'), [['01-07T18:05', 'Mira si vendiste algo para el sábado 9.'], ['01-08T16:00', 'Mañana pasan por lo que vendiste. Mira qué alistar.']]);
  assert.deepEqual(de('luis').length, 1);
  assert.deepEqual(de('julian').map((x) => x[0]), ['01-07T18:05', '01-09T05:00']);
  assert.deepEqual([de('beto'), de('ana', Date.parse(`${S}T08:00:00-05:00`))], [[], []]);
  assert.deepEqual(['ana', 'rosa', 'luis', 'julian', 'beto'].map((x) => diasQueEspero(estado, [x], ANTES).length), [1, 1, 0, 0, 0]);
  assert.deepEqual(diasQueEspero(estado, ['ana'], ANTES + 7 * 86400000), []);
});

test('del viaje se avisa por pasos, no a cada kilómetro', () => {
  const paso = (v: object) => avisoDeViaje({ ts: 0, ...v })?.paso;
  assert.deepEqual([paso({ km: 12 }), paso({ km: 11 }), paso({ km: 5 }), paso({ km: 0 })], ['viene', 'viene', 'cerca', 'cerca']);
  assert.deepEqual([paso({ faltan: 4 }), paso({ faltan: 2 }), paso({ faltan: 1 })], ['camino', 'camino', 'sigue']);
  assert.deepEqual([esNuevo('viene', null), esNuevo('cerca', 'viene'), esNuevo('viene', 'cerca'), esNuevo('cerca', 'cerca'), esNuevo('camino', 'cerca')], [true, true, false, false, true]);
  // El promotor ve el punto pero no espera nada.
  assert.equal(paso({ lugar: { lat: 3.9, lon: -76.3 } }), undefined);
});
