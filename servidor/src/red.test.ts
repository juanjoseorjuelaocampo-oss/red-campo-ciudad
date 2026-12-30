import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sello, textoClave } from '../../app/src/paquete.ts';
import { calcular, corte, danos, type Datos } from '../../app/src/reglas.ts';
import { Red, limpiar, type Entrante } from './red.ts';
import { abrir, cerrar } from './sobre.ts';

const S = '2027-01-09', ANTES = corte(S) - 3600000, DESPUES = corte(S) + 1;
let AHORA = ANTES, n = 0;
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const llave = (id: string, nueva = false) => ({ id, hash: `hash-${id}`, nueva });
function mundo() {
  AHORA = ANTES;
  const red = new Red();
  const envia = (autor: string, datos: Datos | Record<string, unknown>, ts = ANTES, id = uid()) => ({ id, r: red.recibir([llave(autor)], [{ id, autor, datos }], ts) });
  const bien = (autor: string, datos: Datos, ts = ANTES) => { const { id, r } = envia(autor, datos, ts); assert.deepEqual(r.rechazados, []); return id; };
  const nace = (rol: string, nombre: string) => { const id = uid(); assert.deepEqual(red.recibir([llave(id, true)], [{ id, autor: '', datos: { tipo: 'persona', nombre, celular: `tel-${nombre}`, rol, condiciones: 1 } }], ANTES).rechazados, []); return id; };
  const rosa = nace('campesino', 'Rosa'), luis = nace('campesino', 'Luis'), julian = nace('transportador', 'Julián'), ana = nace('comprador', 'Ana'), beto = nace('comprador', 'Beto');
  const ofrece = (f: string, cantidad = 50) => { const id = uid(); bien(f, { tipo: 'oferta', id, producto: 'Plátano', variedad: '', medida: 'kilo', precio: 2000, cantidad, dura: 'Normal' }); return id; };
  const pide = (c: string, oferta: string, cantidad = 1): Datos => ({ tipo: 'pedido', salida: S, direccion: `casa-${c}`, codigo: '4321', items: [{ oferta, cantidad }] });
  return { red, envia, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide };
}
const ve = (red: Red, ...ids: string[]) => JSON.stringify(red.vista(ids, AHORA));

test('en un sobre no se crean cuentas, y nadie usa la cuenta de otro', () => {
  const { red, ana, beto, ofrece, rosa, pide } = mundo(), id = uid();
  assert.throws(() => red.recibir([llave(id)], [{ id, autor: '', datos: { tipo: 'persona', nombre: 'X', celular: '', rol: 'comprador', condiciones: 1 } }], ANTES), /señal/);
  // Una cuenta que ya está en otro celular no tumba las demás de este, y no sirve para ver ni hacer nada.
  const ajena = red.recibir([{ id: ana, hash: 'otra', nueva: true }, llave(beto)], [{ id: uid(), autor: ana, datos: { tipo: 'tomar', salida: S } }], ANTES);
  assert.deepEqual([ajena.fuera, ajena.rechazados.length], [[ana], 1]);
  assert.deepEqual(red.vista([], AHORA), []);
  const o = ofrece(rosa);
  assert.equal(red.recibir([llave(beto)], [{ id: uid(), autor: ana, datos: pide(ana, o) }], ANTES).rechazados.length, 1);
});

test('lo último se lo lleva el primero que llega', () => {
  const { bien, envia, rosa, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa, 3);
  bien(ana, pide(ana, o, 2));
  assert.match(envia(beto, pide(beto, o, 2)).r.rechazados[0].motivo, /Quedan 1/);
});

test('reenviar lo mismo no lo duplica', () => {
  const { red, rosa, ana, ofrece, pide } = mundo(), o = ofrece(rosa), h: Entrante = { id: uid(), autor: ana, datos: pide(ana, o) };
  assert.equal(red.recibir([llave(ana)], [h], ANTES).nuevos.length, 1);
  const otra = red.recibir([llave(ana)], [h], ANTES);
  assert.deepEqual([otra.nuevos.length, otra.rechazados.length], [0, 0]);
});

test('un pedido que llega tarde no entra, y cerrar antes solo se puede en pruebas', () => {
  const { envia, rosa, ana, ofrece, pide } = mundo(), o = ofrece(rosa);
  assert.match(envia(ana, pide(ana, o), DESPUES).r.rechazados[0].motivo, /cerraron/);
  assert.equal(envia(ana, { tipo: 'cerrar', salida: S }).r.rechazados.length, 1);
});

test('cada quien ve solo lo que le toca', () => {
  const { red, bien, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa);
  bien(ana, pide(ana, o));
  for (const extrano of [luis, beto, julian]) {
    const t = ve(red, extrano);
    for (const x of ['tel-Ana', 'casa-', '4321', '"Ana"', 'tel-Rosa']) assert.ok(!t.includes(x), `${extrano} ve ${x}`);
  }
  assert.ok(ve(red, ana).includes('tel-Rosa') && ve(red, ana).includes('4321'));
  const finca = ve(red, rosa);
  assert.ok(finca.includes('tel-Ana') && !finca.includes('casa-') && !finca.includes('4321'));
  // Tomar el viaje no basta: hasta que cierre y sea seguro que sale, no ve a quién le lleva.
  for (let i = 0; i < 9; i++) bien(ana, pide(ana, o));
  bien(julian, { tipo: 'tomar', salida: S });
  assert.ok(!ve(red, julian).includes('casa-') && !ve(red, julian).includes('tel-Ana'));
  AHORA = DESPUES;
  const t = ve(red, julian);
  assert.ok(t.includes('casa-') && t.includes('tel-Ana') && t.includes('tel-Rosa'));
  assert.ok(!t.includes('tel-Luis') && !t.includes('tel-Beto'));
  assert.ok(ve(red, ana).includes('tel-Julián') && !ve(red, beto).includes('tel-Julián'));
});

test('lo que ve cada uno siempre se puede calcular, y al terminar se ocultan los datos', () => {
  const { red, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa);
  const p = bien(ana, pide(ana, o));
  for (let i = 0; i < 9; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, o)); }
  const otro = nace('transportador', 'Otro');
  const revisa = () => { for (const x of [rosa, luis, julian, ana, beto, otro]) assert.deepEqual(calcular(red.vista([x], AHORA)).rechazados, []); };
  for (const [quien, d] of [
    [julian, { tipo: 'tomar', salida: S }], [julian, { tipo: 'recoger', salida: S, finca: rosa, rechazados: [] }], [julian, { tipo: 'entregar', pedido: p, codigo: '4321' }],
    [ana, { tipo: 'recibir', pedido: p, malos: [] }], [ana, { tipo: 'pagar', pedido: p, a: rosa }], [rosa, { tipo: 'cobrar', pedido: p, llego: true }], [julian, { tipo: 'cobrar', pedido: p, llego: true }],
  ] as [string, Datos][]) { bien(quien, d, DESPUES); revisa(); }
  for (const x of [julian, rosa]) assert.ok(!ve(red, x).includes('tel-Ana') && !ve(red, x).includes(`casa-${ana}`));
  assert.deepEqual(new Red(red.hechos).estado, red.estado);
});

test('el promotor entra con su propio código y ve lo necesario para ayudar', () => {
  const { red, bien, rosa, ana, ofrece, pide } = mundo(), id = uid(), datos = { tipo: 'persona', nombre: 'Pía', celular: 'tel-Pía', rol: 'promotor', condiciones: 1 };
  assert.match(red.recibir([llave(id, true)], [{ id, autor: '', datos }], ANTES).rechazados[0].motivo, /[Ll]íder/);
  assert.deepEqual(red.recibir([{ ...llave(id, true), promotor: true }], [{ id, autor: '', datos }], ANTES).rechazados, []);
  const o = ofrece(rosa);
  bien(ana, pide(ana, o));
  const t = ve(red, id);
  assert.ok(t.includes('tel-Ana') && t.includes('tel-Rosa') && !t.includes('casa-') && !t.includes('4321'));
  bien(id, { tipo: 'parar', oferta: o, motivo: 'Puede hacer daño' });
  assert.deepEqual(calcular(red.vista([ana], AHORA)).rechazados, []);
  assert.ok(ve(red, ana).includes('"parar"'));
});

test('lo que llega de internet se revisa campo por campo', () => {
  for (const malo of [null, 5, {}, { tipo: 'otra' }, { tipo: 'cancelar', pedido: '__proto__' }, { tipo: 'pagar', pedido: uid(), a: 'constructor' }, { tipo: 'tomar', salida: 'mañana' }, { tipo: 'tomar', salida: '2027-13-45' },
    { tipo: 'persona', nombre: 'x'.repeat(41), celular: '', rol: 'comprador', condiciones: 1 }, { tipo: 'persona', nombre: 'x', celular: '', rol: 'jefe', condiciones: 1 },
    { tipo: 'pedido', salida: S, direccion: 'a', codigo: '1234', items: [null] }, { tipo: 'pedido', salida: S, direccion: 'a', codigo: '1234', items: [{ oferta: uid(), cantidad: -1 }] }]) assert.throws(() => limpiar(malo));
  assert.deepEqual(limpiar({ tipo: 'cancelar', pedido: uid(), extra: 1 }), { tipo: 'cancelar', pedido: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` });
});

test('un perfil corregido se oculta igual que el original, y al borrar no queda', () => {
  const { red, envia, bien, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), pia = uid();
  assert.deepEqual(red.recibir([{ ...llave(pia, true), promotor: true }], [{ id: pia, autor: '', datos: { tipo: 'persona', nombre: 'Pía', celular: '', rol: 'promotor', condiciones: 1 } }], ANTES).rechazados, []);
  const nada = (quien: string, ...xs: string[]) => { for (const x of xs) assert.ok(!ve(red, quien).includes(x), `${quien} ve ${x}`); };
  const revisa = () => { for (const x of [rosa, luis, julian, ana, beto, pia]) assert.deepEqual(calcular(red.vista([x], AHORA)).rechazados, []); };
  assert.match(envia(ana, { tipo: 'perfil', nombre: ' ', celular: '' }).r.rechazados[0].motivo, /nombre/);
  assert.throws(() => limpiar({ tipo: 'perfil', nombre: 'x'.repeat(41), celular: '' }));
  assert.throws(() => limpiar({ tipo: 'perfil', nombre: 'x', celular: '1'.repeat(16) }));
  bien(ana, { tipo: 'perfil', nombre: 'Anita', celular: 'nuevo-A' });
  // El nombre de la finca es público; el celular no.
  bien(rosa, { tipo: 'perfil', nombre: 'El Mirador', celular: 'nuevo-R' });
  for (const x of [luis, julian, beto]) { nada(x, 'Anita', 'nuevo-', 'tel-Ana'); assert.ok(ve(red, x).includes('El Mirador')); }
  for (const x of ['Anita', 'nuevo-A', 'nuevo-R']) assert.ok(ve(red, pia).includes(x));
  // La finca también compra: su propio nombre queda reservado, también cuando lo corrige.
  bien(rosa, { tipo: 'papel', rol: 'comprador', nombre: 'Rosa Díaz', condiciones: 1 });
  bien(rosa, { tipo: 'perfil', nombre: 'Rosa Ruiz', celular: 'nuevo-R', finca: 'La Loma' });
  for (const x of [luis, julian, ana, beto]) { nada(x, 'Rosa Díaz', 'Rosa Ruiz', 'nuevo-R'); assert.equal(calcular(red.vista([x], AHORA)).estado.personas[rosa].finca, 'La Loma'); }
  revisa();
  const p = bien(ana, pide(ana, o));
  assert.ok(ve(red, rosa).includes('Anita') && ve(red, rosa).includes('nuevo-A') && ve(red, ana).includes('nuevo-R'));
  nada(beto, 'Anita', 'nuevo-', 'Rosa Ruiz'); revisa();
  bien(ana, { tipo: 'cancelar', pedido: p });
  nada(rosa, 'nuevo-A');
  assert.deepEqual([envia(ana, { tipo: 'borrar' }).r.rechazados, envia(rosa, { tipo: 'borrar' }).r.rechazados], [[], []]);
  for (const x of ['Anita', 'nuevo-', 'Mirador', 'Rosa', 'Loma']) assert.ok(!JSON.stringify(red.hechos).includes(x), x);
  assert.deepEqual(new Red(red.hechos, [...red.llaves]).estado, red.estado);
});

test('el punto exacto de la finca solo lo ve quien ya va a recoger ahí', () => {
  const { red, bien, rosa, luis, julian, ana, ofrece, pide } = mundo(), o = ofrece(rosa);
  bien(rosa, { tipo: 'ubicar', lat: 3.912345678, lon: -76.2 }); bien(luis, { tipo: 'ubicar', lat: 3.952345, lon: -76.2 });
  const lugar = (quien: string, finca = rosa) => calcular(red.vista([quien], AHORA)).estado.personas[finca].lugar;
  assert.deepEqual(lugar(julian), { lat: 3.92, lon: -76.2, aprox: true });
  assert.ok(!ve(red, julian).includes('3.91235') && ve(red, rosa).includes('3.91235'));
  assert.deepEqual([lugar(ana), lugar(luis)], [undefined, undefined]);
  for (let i = 0; i < 10; i++) bien(ana, pide(ana, o));
  bien(julian, { tipo: 'tomar', salida: S });
  assert.equal(lugar(julian)?.aprox, true);
  AHORA = DESPUES;
  assert.deepEqual([lugar(julian), lugar(julian, luis)?.aprox], [{ lat: 3.91235, lon: -76.2 }, true]);
  bien(julian, { tipo: 'soltar', salida: S });
  assert.equal(lugar(julian)?.aprox, true);
  bien(luis, { tipo: 'papel', rol: 'transportador', condiciones: 1 });
  red.hechos.push({ id: uid(), ts: DESPUES, autor: julian, datos: { tipo: 'camino', salida: S, puntos: 'abc' } });
  assert.ok(ve(red, julian).includes('abc') && !ve(red, luis).includes('abc'));
});

test('una comunidad la funda la primera persona, y solo una vez', () => {
  const red = new Red(), pia = uid(), leo = uid();
  const datos = (nombre: string) => ({ tipo: 'persona', nombre, celular: '', rol: 'promotor', condiciones: 1, comunidad: { nombre: 'La Magdalena', lat: 3.912345, lon: -76.212345 } });
  const nace = (id: string, d: unknown, funda = true) => red.recibir([{ ...llave(id, true), funda }], [{ id, autor: '', datos: d }], ANTES).rechazados.map((x) => x.motivo);
  assert.match(nace(pia, datos('Pía'), false)[0], /[Ll]íder/);
  assert.match(nace(pia, { ...datos('Pía'), rol: 'comprador' })[0], /existe/);
  assert.deepEqual(nace(pia, datos('Pía')), []);
  assert.deepEqual([red.estado.comunidad, (red.hechos[0].datos as { comunidad: unknown }).comunidad], [{ nombre: 'La Magdalena', fundador: pia }, { nombre: 'La Magdalena', lat: 3.91, lon: -76.21 }]);
  assert.match(nace(leo, datos('Leo'))[0], /ya existe/);
  assert.deepEqual(nace(leo, { ...datos('Leo'), rol: 'comprador', comunidad: undefined }), []);
  // Nadie se nombra solo.
  assert.match(red.recibir([llave(leo)], [{ id: uid(), autor: leo, datos: { tipo: 'papel', rol: 'promotor', condiciones: 1 } }], ANTES).rechazados[0].motivo, /nombrar/);
  assert.ok(!ve(red, leo).includes('tel-') && calcular(red.vista([leo], AHORA)).estado.comunidad?.nombre === 'La Magdalena');
});

test('un no es para siempre, por cualquier camino y después de reiniciar', () => {
  const { red, rosa, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa, 3);
  const grande: Entrante = { id: uid(), autor: ana, datos: pide(ana, o, 5) };
  const x = red.recibir([llave(ana)], [grande], ANTES), motivo = x.rechazados[0].motivo;
  assert.deepEqual(x.noes, [{ id: grande.id, autor: ana, motivo }]);
  // La finca sube la cantidad: el pedido que ya se rechazó no revive, ni con la red leída de nuevo.
  red.recibir([llave(rosa)], [{ id: uid(), autor: rosa, datos: { tipo: 'oferta', id: o, producto: 'Plátano', variedad: '', medida: 'kilo', precio: 2000, cantidad: 50, dura: 'Normal' } }], ANTES);
  for (const r of [red, new Red(red.hechos, [...red.llaves], x.noes)]) {
    const otra = r.recibir([llave(ana)], [grande], ANTES);
    assert.deepEqual([otra.nuevos, otra.noes, otra.rechazados], [[], [], [{ id: grande.id, motivo }]]);
  }
  // El no de Beto con un id no le quita ese id a Ana.
  const id = uid();
  red.recibir([llave(beto)], [{ id, autor: beto, datos: pide(beto, o, 99) }], ANTES);
  assert.equal(red.recibir([llave(ana)], [{ id, autor: ana, datos: pide(ana, o) }], ANTES).nuevos.length, 1);
});

test('un dato mal armado, una cuenta ajena o una persona no quedan anotados', () => {
  const { red, ana, beto } = mundo(), persona = { tipo: 'persona', nombre: '', celular: '', rol: 'comprador', condiciones: 1 }, nuevo = uid();
  const x = red.recibir([llave(ana), llave(nuevo, true)], [
    { id: uid(), autor: ana, datos: { tipo: 'otra' } },
    { id: 'no-es-uuid', autor: ana, datos: { tipo: 'cancelar', pedido: uid() } },
    { id: { toString: 1 } as unknown as string, autor: ana, datos: { tipo: 'cerrar', salida: S } },
    { id: uid(), autor: beto, datos: { tipo: 'cancelar', pedido: uid() } },
    { id: nuevo, autor: '', datos: persona },
  ], ANTES);
  assert.deepEqual([x.rechazados.length, x.noes], [5, []]);
});

test('el sobre abre con el vector de prueba y no abre si lo cambian', async () => {
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ab'.repeat(32))))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const clave = textoClave(hash), ida = { persona: '00000000-0000-4000-8000-000000000001', n: 1798500000000 }, caja = 'BwcHBwcHBwcHBwcHtZG896Wpl+7vW7eCT0kAPXn0VGqvqqn+B8w4RUGZxjU=';
  assert.equal(await abrir(clave, sello('ida', ida), caja), '{"hola":"ñame"}');
  await assert.rejects(abrir(clave, sello('vuelta', ida), caja));
  await assert.rejects(abrir(textoClave('otro'), sello('ida', ida), caja));
  const largo = 'ñame '.repeat(100_000);
  assert.equal(await abrir(clave, sello('vuelta', ida), await cerrar(clave, sello('vuelta', ida), largo)), largo);
});

test('los kilómetros del viaje solo los ve quien lleva; el precio, todos', () => {
  const { red, bien, julian, ana, rosa } = mundo();
  bien(julian, { tipo: 'tomar', salida: S, valor: 50000, km: 13 });
  assert.match(ve(red, julian), /"km":13/);
  for (const x of [ana, rosa]) { assert.doesNotMatch(ve(red, x), /"km"/); assert.match(ve(red, x), /50000/); }
});

test('un reclamo lo ven el comprador, la finca, el que lleva y el promotor; las cuentas les dan igual a todos', () => {
  const { red, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), q = ofrece(luis), foto = uid();
  const p = bien(ana, pide(ana, o, 5)), z = bien(beto, pide(beto, q, 30));
  for (let i = 0; i < 8; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, o)); }
  bien(julian, { tipo: 'tomar', salida: S });
  for (const finca of [rosa, luis]) bien(julian, { tipo: 'recoger', salida: S, finca, rechazados: [] }, DESPUES);
  for (const pedido of [p, z]) bien(julian, { tipo: 'entregar', pedido, codigo: '4321' }, DESPUES);
  bien(ana, { tipo: 'recibir', pedido: p, malos: [{ oferta: o, cantidad: 5, que: 'Está dañado', foto }] }, DESPUES);
  bien(beto, { tipo: 'recibir', pedido: z, malos: [{ oferta: q, cantidad: 30, que: 'Está dañado' }] }, DESPUES);
  bien(julian, { tipo: 'responder', pedido: p, oferta: o, causa: 'viaje' }, DESPUES);
  bien(julian, { tipo: 'responder', pedido: z, oferta: q, causa: 'viaje' }, DESPUES);
  for (const x of [rosa, julian, ana]) assert.ok(ve(red, x).includes(foto));
  for (const x of [luis, beto]) assert.ok(!ve(red, x).includes(foto));
  const mira = (x: string) => { const r = calcular(red.vista([x], AHORA)); assert.deepEqual(r.rechazados, []); return danos(r.estado, S); };
  // Se perdieron 70.000 y el tope es 45.000: cada finca ve su parte justa sin ver los pedidos de la otra.
  assert.deepEqual(mira(julian), { [rosa]: 6428, [luis]: 38571 });
  assert.deepEqual([mira(rosa), mira(luis)], [mira(julian), mira(julian)]);
  assert.ok(!ve(red, luis).includes('tel-Ana') && !ve(red, luis).includes('"Ana"'));
  bien(julian, { tipo: 'cobrar', pedido: p, llego: true }, DESPUES);
  assert.ok(ve(red, rosa).includes('tel-Julián'));
  bien(rosa, { tipo: 'repuesto', salida: S, valor: 6428 }, DESPUES);
  for (const x of [rosa, luis, julian, ana, beto]) assert.deepEqual(calcular(red.vista([x], AHORA)).rechazados, []);
  assert.throws(() => limpiar({ tipo: 'recibir', pedido: p, malos: [o] }));
});

test('borrar la cuenta quita los datos de todas partes y las cuentas de los demás no cambian', () => {
  const { red, envia, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), foto = uid();
  bien(rosa, { tipo: 'ubicar', lat: 3.9, lon: -76.2 });
  const p = bien(ana, pide(ana, o, 5));
  const c = Array.from({ length: 9 }, (_, i) => { const x = nace('comprador', `C${i}`); return [x, bien(x, pide(x, o))]; });
  assert.match(envia(ana, { tipo: 'borrar' }).r.rechazados[0].motivo, /sin terminar/);
  bien(julian, { tipo: 'tomar', salida: S });
  bien(julian, { tipo: 'recoger', salida: S, finca: rosa, rechazados: [] }, DESPUES);
  bien(julian, { tipo: 'entregar', pedido: p, codigo: '4321' }, DESPUES);
  bien(ana, { tipo: 'recibir', pedido: p, malos: [{ oferta: o, cantidad: 2, que: 'Falta', foto }] }, DESPUES);
  bien(rosa, { tipo: 'responder', pedido: p, oferta: o, causa: 'finca' }, DESPUES);
  for (const [quien, de] of [[rosa, 'producto'], [julian, 'envio']] as const) { assert.ok(envia(ana, { tipo: 'borrar' }, DESPUES).r.rechazados.length); bien(quien, { tipo: 'cobrar', pedido: p, llego: true, de }, DESPUES); }
  const { r } = envia(ana, { tipo: 'borrar' }, DESPUES);
  assert.deepEqual([r.rechazados, r.fuera, r.borradas], [[], [ana], [ana]]);
  const todo = JSON.stringify(red.hechos);
  for (const x of ['tel-Ana', '"Ana"', `casa-${ana}`, foto]) assert.ok(!todo.includes(x), x);
  // Lo guardado se puede volver a leer y da lo mismo; a los demás les cuadra igual.
  const otra = new Red(red.hechos, [...red.llaves]);
  assert.deepEqual(otra.estado, red.estado);
  assert.equal(red.estado.pedidos[p].pagado[rosa], 6000);
  for (const x of [rosa, luis, julian, beto]) assert.deepEqual(calcular(red.vista([x], AHORA)).rechazados, []);
  // Si se perdió la respuesta, el celular repite y se entera. Y nadie revive la cuenta.
  const repite = red.recibir([llave(ana), llave(beto)], [{ id: uid(), autor: ana, datos: { tipo: 'papel', rol: 'campesino', nombre: 'X', condiciones: 1 } }], DESPUES);
  assert.deepEqual([repite.borradas, repite.fuera, repite.rechazados.length], [[ana], [ana], 1]);
  assert.ok(red.recibir([llave(ana, true)], [{ id: ana, autor: '', datos: { tipo: 'persona', nombre: 'Ana', celular: '', rol: 'comprador', condiciones: 1 } }], DESPUES).rechazados.length);
  // Nadie confirmó los demás: a los 30 días la finca también puede irse.
  assert.ok(envia(rosa, { tipo: 'borrar' }, DESPUES + 20 * 86400000).r.rechazados.length);
  assert.deepEqual(envia(rosa, { tipo: 'borrar' }, DESPUES + 33 * 86400000).r.rechazados, []);
  assert.ok(!JSON.stringify(red.hechos).includes('tel-Rosa') && !red.hechos.some((h) => h.datos.tipo === 'ubicar'));
  assert.deepEqual(new Red(red.hechos, [...red.llaves]).estado, red.estado);
  assert.equal(red.estado.ofertas[o].cantidad, 0);
  assert.ok(c.every(([, q]) => red.estado.pedidos[q].comprador));
});

test('si cambia quien lleva, cada uno ve lo suyo y todo se puede calcular', () => {
  const { red, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), otro = nace('transportador', 'Otro');
  const p = bien(ana, pide(ana, o)); for (let i = 0; i < 9; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, o)); }
  bien(julian, { tipo: 'tomar', salida: S, valor: 80000, cupo: 12 });
  const tiene = (x: string) => { const r = calcular(red.vista([x], AHORA)); assert.deepEqual(r.rechazados, []); return r.estado.pedidos[p].tiene; };
  const todos = [rosa, luis, julian, ana, beto, otro]; AHORA = DESPUES;
  bien(ana, { tipo: 'pagar', pedido: p, a: 'envio' }, DESPUES); bien(julian, { tipo: 'cobrar', pedido: p, llego: true, de: 'envio' }, DESPUES);
  bien(julian, { tipo: 'soltar', salida: S }, DESPUES); todos.forEach(tiene);
  assert.equal(tiene(julian), julian);
  assert.ok(!ve(red, julian).includes('casa-') && ve(red, julian).includes('tel-Ana') && ve(red, ana).includes('tel-Julián'));
  bien(otro, { tipo: 'tomar', salida: S }, DESPUES); todos.forEach(tiene);
  assert.ok(ve(red, julian).includes('tel-Otro') && ve(red, otro).includes('tel-Julián') && ve(red, otro).includes('casa-'));
  bien(otro, { tipo: 'cobrar', pedido: p, llego: true, de: 'envio' }, DESPUES); todos.forEach(tiene);
  assert.equal(tiene(julian), undefined);
  assert.ok(!ve(red, julian).includes('tel-Ana'));
});

test('por dónde va: solo mientras lleva el viaje, y al comprador después de recoger', () => {
  const { red, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), otra = ofrece(luis), DIA = Date.parse(`${S}T09:00:00-05:00`);
  bien(rosa, { tipo: 'ubicar', lat: 3.95, lon: -76.2 });
  const p = bien(ana, pide(ana, o)); for (let i = 0; i < 9; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, otra)); }
  bien(julian, { tipo: 'tomar', salida: S });
  const x = { salida: S, lat: 3.9, lon: -76.2 }, voy = red.va([julian], x, DIA)!;
  assert.deepEqual([red.va([ana], x, DIA), red.va([julian], x, DESPUES), red.va([julian], { salida: S, lat: 'x' }, DIA)], [undefined, undefined, undefined]);
  assert.deepEqual([red.viene([ana], [voy], DIA), red.viene([beto], [voy], DIA)], [{}, {}]);
  assert.deepEqual(red.viene([rosa], [voy], DIA), { [S]: { ts: DIA, km: 6 } });
  // Cerca de la finca ya ve el carro, salvo que esté parado en otra o que otra no se haya marcado: así no se entera de dónde queda.
  const cerca = { ...voy, lat: 3.93 };
  assert.deepEqual(red.viene([rosa], [cerca], DIA), { [S]: { ts: DIA, km: 2 } });
  bien(luis, { tipo: 'ubicar', lat: 3.8, lon: -76.2 });
  assert.deepEqual(red.viene([rosa], [cerca], DIA), { [S]: { ts: DIA, km: 2, lugar: { lat: 3.93, lon: -76.2 } } });
  bien(luis, { tipo: 'ubicar', lat: 3.931, lon: -76.2 });
  assert.deepEqual(red.viene([rosa], [cerca], DIA), { [S]: { ts: DIA, km: 2 } });
  for (const finca of [rosa, luis]) bien(julian, { tipo: 'recoger', salida: S, finca, rechazados: [] }, DIA);
  assert.deepEqual([red.viene([ana], [voy], DIA)[S].faltan, red.viene([rosa], [voy], DIA)], [10, {}]);
  bien(julian, { tipo: 'entregar', pedido: p, codigo: '4321' }, DIA);
  assert.deepEqual(red.viene([ana], [voy], DIA), {});
});

test('el carro no dice dónde vive otro comprador, y si sueltan el viaje deja de verse', () => {
  const { red, bien, nace, rosa, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), DIA = Date.parse(`${S}T09:00:00-05:00`), pia = uid();
  assert.deepEqual(red.recibir([{ ...llave(pia, true), promotor: true }], [{ id: pia, autor: '', datos: { tipo: 'persona', nombre: 'Pía', celular: '', rol: 'promotor', condiciones: 1 } }], ANTES).rechazados, []);
  bien(rosa, { tipo: 'ubicar', lat: 3.95, lon: -76.2 });
  bien(ana, { ...pide(ana, o), lugar: { lat: 3.9, lon: -76.3 } } as never); bien(beto, pide(beto, o));
  for (let i = 0; i < 8; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, o)); }
  bien(julian, { tipo: 'tomar', salida: S });
  const voy = red.va([julian], { salida: S, lat: 3.901, lon: -76.3 }, DIA)!, lugar = { lat: 3.901, lon: -76.3 };
  // El promotor que comparte celular con la finca no le quita los kilómetros.
  assert.deepEqual(red.viene([pia, rosa], [voy], DIA)[S], { ts: DIA, km: 12, lugar: { lat: 3.9, lon: -76.3, aprox: true } });
  bien(julian, { tipo: 'recoger', salida: S, finca: rosa, rechazados: [] }, DIA);
  assert.deepEqual([red.viene([ana], [voy], DIA)[S].lugar, red.viene([beto], [voy], DIA)[S]], [lugar, { ts: DIA, faltan: 10 }]);
  assert.ok(red.viene([beto], [{ ...voy, lat: 3.91 }], DIA)[S].lugar);

  const m = mundo(), q = m.ofrece(m.rosa); m.bien(m.rosa, { tipo: 'ubicar', lat: 3.95, lon: -76.2 });
  for (let i = 0; i < 10; i++) { const c = m.nace('comprador', `C${i}`); m.bien(c, m.pide(c, q)); }
  m.bien(m.julian, { tipo: 'tomar', salida: S }); assert.ok(m.red.viene([m.rosa], [voy], DIA)[S]);
  m.bien(m.julian, { tipo: 'soltar', salida: S }, DIA); assert.deepEqual(m.red.viene([m.rosa], [voy], DIA), {});
});

test('un reclamo del otro día no le muestra la foto a quien no le toca', () => {
  const { red, bien, nace, rosa, luis, julian, ana, beto, ofrece, pide } = mundo(), o = ofrece(rosa), q = ofrece(luis), foto = uid();
  const p = bien(ana, pide(ana, o, 3)); for (let i = 0; i < 9; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, q)); }
  bien(julian, { tipo: 'tomar', salida: S });
  for (const finca of [rosa, luis]) bien(julian, { tipo: 'recoger', salida: S, finca, rechazados: [] }, DESPUES);
  bien(julian, { tipo: 'entregar', pedido: p, codigo: '4321' }, DESPUES); bien(ana, { tipo: 'recibir', pedido: p, malos: [] }, DESPUES);
  bien(ana, { tipo: 'pagar', pedido: p, a: rosa }, DESPUES); bien(rosa, { tipo: 'cobrar', pedido: p, llego: true, de: 'producto' }, DESPUES);
  bien(ana, { tipo: 'reclamar', pedido: p, malo: { oferta: o, cantidad: 1, que: 'Está dañado', foto } }, DESPUES);
  assert.ok(ve(red, rosa).includes(foto) && ve(red, rosa).includes('tel-Ana') && !ve(red, luis).includes(foto) && !ve(red, beto).includes(foto));
  bien(rosa, { tipo: 'responder', pedido: p, oferta: o, causa: 'finca' }, DESPUES); bien(ana, { tipo: 'devuelto', pedido: p, de: rosa }, DESPUES);
  for (const x of [rosa, luis, julian, ana, beto]) assert.deepEqual(calcular(red.vista([x], AHORA)).rechazados, []);
  assert.throws(() => limpiar({ tipo: 'reclamar', pedido: p, malo: null }));
});

test('el punto de la casa solo lo ven quien pide y quien lleva', () => {
  const { red, bien, rosa, julian, ana, beto, nace, ofrece, pide } = mundo(), o = ofrece(rosa), casa = { lat: 3.90123, lon: -76.30123 };
  assert.throws(() => limpiar({ ...pide(ana, o), lugar: { lat: 'x', lon: 1 } } as never));
  const p = bien(ana, limpiar({ ...pide(ana, o), lugar: casa } as never)); for (let i = 0; i < 9; i++) { const c = nace('comprador', `C${i}`); bien(c, pide(c, o)); }
  bien(julian, { tipo: 'tomar', salida: S, valor: 80000, cupo: 12 });
  assert.deepEqual(red.estado.pedidos[p].lugar, casa);
  AHORA = DESPUES;
  for (const x of [ana, julian]) assert.ok(ve(red, x).includes('3.90123'));
  for (const x of [rosa, beto]) assert.ok(!ve(red, x).includes('3.90123'));
  bien(julian, { tipo: 'soltar', salida: S }); assert.ok(!ve(red, julian).includes('3.90123'));
  bien(ana, { tipo: 'cancelar', pedido: p }); bien(ana, { tipo: 'borrar' });
  assert.ok(!JSON.stringify(red.hechos).includes('3.90123'));
});

test('un viaje que no sale deja de mostrar los datos', () => {
  const { red, bien, rosa, ana, ofrece, pide } = mundo(), o = ofrece(rosa);
  bien(ana, pide(ana, o));
  assert.ok(ve(red, rosa).includes('tel-Ana') && ve(red, ana).includes('tel-Rosa'));
  AHORA = Date.parse(`${S}T09:00:00-05:00`) + 30 * 86400000;
  assert.ok(!ve(red, rosa).includes('tel-Ana') && !ve(red, ana).includes('tel-Rosa'));
});

test('nadie llena la comunidad de basura', () => {
  const { red, rosa } = mundo(), manda = (n: number, nombre: string) => red.recibir([llave(rosa)], Array.from({ length: n }, () => ({ id: uid(), autor: rosa, datos: { tipo: 'perfil', nombre, celular: '' } })), ANTES);
  assert.equal(manda(400, 'Rosa').nuevos.length, 300);
  // Los no tampoco se guardan sin límite.
  manda(400, ''); assert.ok(manda(400, '').noes.length === 0 && red.noes.size <= 300);
  // Al otro día sigue, y borrarse siempre se puede.
  assert.deepEqual(red.recibir([llave(rosa)], [{ id: uid(), autor: rosa, datos: { tipo: 'borrar' } }], ANTES).rechazados, []);
});
