import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { BUGA, distancia, ruta, trazo } from '../caminos.ts';
import { useYo } from '../datos.tsx';
import { CIUDAD, Mapa, enZona, type Punto } from '../mapa.tsx';
import { compartir, contar, dejar, seguir, terminar, usePorDonde } from '../recorrido.ts';
import { Reclamo } from '../reclamo.tsx';
import { cuentas, danos, estaCerrada, fincasDe, minimo, noVa, nombreFinca, ofrecido, pedidosDe, reclamosDe, CIFRAS, type Salida } from '../reglas.ts';
import { Barra, Boton, C, Caja, Campo, Casilla, Cifras, Contacto, Entre, Ir, Juntos, Pantalla, Seguro, T, Vacio, cuanto, diaCorto, elCierre, elDia, mayus, plata, van } from '../ui.tsx';

export default function Viaje() {
  const { salida } = useLocalSearchParams<{ salida?: string }>();
  const { estado, yo, id, hacer } = useYo();
  if (yo?.rol !== 'transportador') return <Redirect href="/" />;
  const elegida = salida ? estado.salidas[salida] : undefined;
  if (elegida?.transportador === id) return <Paso key={elegida.id} salida={elegida} />;
  const ahora = Date.now(), hoy = new Date(ahora - 5 * 3600000).toISOString().slice(0, 10), todas = Object.values(estado.salidas).sort((a, b) => (a.id < b.id ? -1 : 1));
  const cobra = (s: Salida) => pedidosDe(estado, s.id).filter((p) => p.envio !== 'llego').length;
  const enRuta = (s: Salida) => pedidosDe(estado, s.id).some((p) => p.estado === 'pedido');
  const danado = (s: Salida) => reclamosDe(estado).some(({ p, r }) => p.salida === s.id && !r.causa) || Object.keys(danos(estado, s.id)).length > 0;
  const mios = todas.filter((s) => s.transportador === id), sale = (s: Salida) => estaCerrada(estado, s.id, ahora) && cuentas(estado, s.id).sale;
  const enCurso = mios.filter((s) => sale(s) && enRuta(s)), hechos = mios.filter((s) => sale(s) && !enRuta(s));
  const vienen = mios.filter((s) => !sale(s) && s.id >= hoy);
  const libres = todas.filter((s) => !s.transportador && cuentas(estado, s.id).sale && !noVa(estado, s.id, ahora) && enRuta(s));
  // Los envíos que cobré de un viaje que después solté.
  const tengo = Object.values(estado.pedidos).filter((p) => p.tiene === id), pasar = [...new Set(tengo.map((p) => p.salida))];
  const abrir = (s: Salida) => router.push({ pathname: '/viaje', params: { salida: s.id } });
  return <Pantalla titulo="Tus viajes" volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} cuenta fondo={C.azul}
    pie={<Boton icono="dia" suave={enCurso.length > 0} onPress={() => router.push('/bajo')}>Decir qué días bajo</Boton>}>
    {mios.length || libres.length || pasar.length ? null : <Vacio dibujo="delivery-truck" texto="Di qué días bajas a la ciudad y llena el puesto que va vacío." />}
    {pasar.map((d) => { const suyos = tengo.filter((p) => p.salida === d), t = estado.salidas[d].transportador, valor = cuentas(estado, d).envio;
      return <Caja key={d} aviso>{t ? <><Entre a={`Pásale a ${estado.personas[t].nombre}`} b={plata(valor * suyos.length)} fuerte /><T>{`Los envíos que ya te habían pagado del ${elDia(d)}.`}</T><Contacto celular={estado.personas[t].celular} /></>
        : noVa(estado, d, ahora) ? <><T t={20} p={800}>Devuelve los envíos</T><T>{`El ${elDia(d)} no hubo quien lo llevara.`}</T>{suyos.map((p) => <View key={p.id} style={{ gap: 8 }}><Entre a={estado.personas[p.comprador].nombre} b={plata(valor)} fuerte /><Contacto celular={estado.personas[p.comprador].celular} /></View>)}</>
        : <><Entre a="Guarda los envíos que ya te pagaron" b={plata(valor * suyos.length)} fuerte /><T>Se los pasas a quien te reemplace.</T></>}</Caja>; })}
    {enCurso.map((s) => <Caja key={s.id} aviso icono="carro" titulo={mayus(elDia(s.id))}><Cifras datos={[[String(fincasDe(estado, s.id).length), 'Fincas'], [String(cuentas(estado, s.id).n), 'Entregas'], [plata(cuentas(estado, s.id).valor), 'Cobras']]} />
      <Boton onPress={() => abrir(s)}>{s.recogidas.length ? 'Seguir el viaje' : 'Ver la ruta'}</Boton></Caja>)}
    {libres.map((s) => <Caja key={s.id} icono="carro" titulo={`El ${diaCorto(s.id)} falta quien lo lleve`}><Cifras datos={[[plata(cuentas(estado, s.id).valor), 'Cobras'], [String(cuentas(estado, s.id).n), 'Entregas']]} />{!s.valor && !estaCerrada(estado, s.id, ahora) && cuentas(estado, s.id).valor < CIFRAS.viaje ? <T>Sube si entran más pedidos.</T> : null}
      <Boton onPress={() => hacer({ tipo: 'tomar', salida: s.id })}>Tomar este viaje</Boton></Caja>)}
    <View>{vienen.map((s) => { const v = cuentas(estado, s.id); return <Ir key={s.id} icono="dia" titulo={mayus(elDia(s.id))} onPress={() => abrir(s)}
      sub={estaCerrada(estado, s.id, ahora) ? 'No sale: faltaron pedidos' : `${van(v.n)}. ${v.sale ? 'Ya sale' : `Faltan ${v.faltan}`}. Cobras ${plata(v.valor)}`} />; })}
      {hechos.reverse().map((s) => <Ir key={s.id} icono={danado(s) ? 'ojo' : cobra(s) ? 'plata' : 'listo'} titulo={mayus(elDia(s.id))} sub={danado(s) ? 'Algo llegó mal' : cobra(s) ? `Te falta cobrar ${plata(cobra(s) * cuentas(estado, s.id).envio)}` : 'Completo'} onPress={() => abrir(s)} />)}</View>
  </Pantalla>;
}

// Nueve puntos, como un teclado, que se acomodan en un chulo.
const PUNTOS = [[8, 34], [18, 44], [28, 54], [38, 44], [48, 34], [58, 24], [68, 14], [78, 4], [88, -6]];
function Chulo() {
  const va = useSharedValue(0);
  useEffect(() => { va.value = withDelay(350, withTiming(1, { duration: 500, easing: Easing.out(Easing.back(1.4)) })); }, []);
  return <View style={{ width: 110, height: 90, alignSelf: 'center', marginVertical: 16 }}>{PUNTOS.map((_, i) => <Punta key={i} i={i} va={va} />)}</View>;
}
function Punta({ i, va }: { i: number; va: SharedValue<number> }) {
  const x = 25 + (i % 3) * 24, y = 12 + Math.floor(i / 3) * 24, [fx, fy] = PUNTOS[i];
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: x + (fx - x) * va.value }, { translateY: y + (fy + 12 - y) * va.value }] }));
  return <Animated.View style={[{ position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: C.azul }, estilo]} />;
}

function Paso({ salida }: { salida: Salida }) {
  const { estado, hacer } = useYo();
  const [rechazados, setRechazados] = useState<string[]>([]), [codigo, setCodigo] = useState(''), [sigue, setSigue] = useState<string>(), [entregue, setEntregue] = useState<string>();
  const pedidos = pedidosDe(estado, salida.id), cuenta = cuentas(estado, salida.id), { n, envio: valor } = cuenta, base = { volver: 'Tus viajes', fondo: C.azul } as const;
  // Con todas las fincas del viaje (también las ya recogidas): así el orden no brinca entre paradas.
  const todas = fincasDe(estado, salida.id), sitios = JSON.stringify(todas.map((f) => [f, estado.personas[f]?.lugar]));
  const { fincas, km, aprox } = useMemo(() => {
    const con = todas.filter((f) => estado.personas[f]?.lugar), r = con.length ? ruta(con.map((f) => estado.personas[f].lugar!), Object.values(estado.caminos)) : undefined;
    return { fincas: [...(r ? r.orden.map((i) => con[i]) : []), ...todas.filter((f) => !estado.personas[f]?.lugar)], km: r?.km, aprox: r?.aprox };
    // Sin `estado.caminos`: un camino que llegue a media ruta no debe cambiar el orden.
  }, [sitios]);
  const aqui = usePorDonde(salida.id), falta1 = pedidos.some((p) => p.estado === 'pedido');
  const termino = !!aqui && salida.recogidas.length > 0 && todas.every((f) => salida.recogidas.includes(f))
    && (pedidos.some((p) => p.estado !== 'pedido') || distancia(aqui, BUGA) <= 1.5);
  useEffect(() => {
    if (!termino) return;
    const camino = terminar(salida.id);
    if (camino) hacer({ tipo: 'camino', salida: salida.id, puntos: camino });
  }, [termino]);
  // Después de mandar el camino: al dejar de compartir se borra.
  useEffect(() => { if (falta1) seguir(salida.id); else dejar(salida.id); }, [salida.id, falta1]);
  const [sinPermiso, setSinPermiso] = useState(false);
  // Solo el día del viaje: antes no hay a quién contarle.
  const hoyBaja = Date.now() >= Date.parse(`${salida.id}T00:00:00-05:00`);
  const contando = !hoyBaja ? null : aqui !== undefined ? <><T p={700}>{aqui ? 'Quienes esperan ven por dónde vas.' : 'Buscando dónde estás…'}</T><Boton enlace onPress={() => dejar(salida.id)}>Dejar de compartir</Boton></>
    : <><T>{sinPermiso ? 'Activa el permiso de ubicación para que vean por dónde vas.' : 'Así no te llaman a preguntar dónde vienes.'}</T>
      <Boton suave icono="punto" onPress={async () => setSinPermiso(!await compartir(salida.id))}>Compartir por dónde voy</Boton></>;
  const soltar = <Seguro pregunta={n ? 'Buscamos a otro que lo lleve por el mismo precio. ¿Seguro que no puedes ir?' : '¿Quitar este día?'} si="No puedo ir" onSi={async () => { if (await hacer({ tipo: 'soltar', salida: salida.id })) router.back(); }}>Ya no voy ese día</Seguro>;
  const lugares = fincas.flatMap((f) => estado.personas[f]?.lugar ?? []).filter(enZona), caminos = Object.values(estado.caminos);
  const linea = useMemo(() => (lugares.length ? trazo([...lugares, BUGA], caminos) : []), [sitios]);
  const carro: Punto[] = aqui && enZona(aqui) ? [{ lugar: aqui, icono: 'carro', color: C.amarillo, movil: true }] : [];
  const mapa = lugares.length ? (abajo: number, arriba: number) => <Mapa abajo={abajo} arriba={arriba} leyenda={`Mapa del viaje, ${cuanto(lugares.length, 'finca')} y Buga`} linea={linea} caminos={caminos}
    puntos={[...fincas.flatMap((f, i): Punto[] => { const l = estado.personas[f]?.lugar, ya = salida.recogidas.includes(f); return l && enZona(l) ? [{ lugar: l, nombre: nombreFinca(estado, f), ...(ya ? { icono: 'listo', color: C.gris } : { texto: String(i + 1) }) }] : []; }), CIUDAD, ...carro]} /> : undefined;
  // Para entregar: las casas que marcaron su punto, y el camino a la que sigue. Con el carro redondeado a 100 m no se busca el camino a cada paso.
  const entregas = salida.recogidas.length && todas.every((f) => salida.recogidas.includes(f)) ? pedidos.filter((x) => x.estado === 'pedido') : [];
  const parada = entregas.length ? `Entrega ${n - entregas.length + 1} de ${n}` : fincas.length > salida.recogidas.length ? `Recoge en ${nombreFinca(estado, fincas.find((f) => !salida.recogidas.includes(f))!)}, ${salida.recogidas.length + 1} de ${fincas.length}` : '';
  useEffect(() => { if (parada) contar(parada); }, [parada]);
  const toca = entregas.find((x) => x.id === sigue) ?? entregas[0], casa = toca?.lugar && enZona(toca.lugar) ? toca.lugar : undefined;
  const de = aqui && enZona(aqui) ? `${aqui.lat.toFixed(3)},${aqui.lon.toFixed(3)}` : '';
  const alaCasa = useMemo(() => (casa && de ? trazo([{ lat: +de.split(',')[0], lon: +de.split(',')[1] }, casa], caminos) : []), [casa?.lat, casa?.lon, de]);
  // Se ve solo cuando el código sirvió, y sigue solo a la próxima entrega.
  const listo = entregue ? pedidos.find((x) => x.id === entregue && x.estado !== 'pedido') : undefined;
  useEffect(() => { if (!listo) return; const reloj = setTimeout(() => setEntregue(undefined), 2500); return () => clearTimeout(reloj); }, [listo?.id]);
  if (listo) { const quedan = pedidos.filter((x) => x.estado === 'pedido').length; return <Pantalla {...base} fondo={undefined} titulo={`Entregado a ${estado.personas[listo.comprador].nombre}`} sub={quedan ? `Te ${quedan === 1 ? 'falta 1 entrega' : `faltan ${quedan} entregas`}` : 'Era la última entrega'} encima={<Chulo />}
    pie={<Boton onPress={() => setEntregue(undefined)}>{quedan ? 'Seguir' : 'Ver las cuentas'}</Boton>}>{null}</Pantalla>; }
  if (!estaCerrada(estado, salida.id, Date.now())) return <Pantalla {...base} titulo={mayus(elDia(salida.id))} sub={`Cobras ${plata(cuenta.valor)}`} mapa={mapa}
    pie={soltar}>
    <T t={18}>{cuenta.sale ? `${van(n)}. Ya alcanza para salir.` : `${van(n)}. Faltan ${cuenta.faltan} para que salga.`}</T>{cuenta.sale ? null : <Barra va={n} de={cuenta.minimo} nombre="Pedidos para que salga el viaje" />}<T>{`Reciben pedidos hasta el ${elCierre(salida.id)} Ahí te sale la ruta.`}</T>
    {!cuenta.sale && n >= minimo(CIFRAS.base) && ofrecido(n) < cuenta.valor ? <Boton onPress={() => hacer({ tipo: 'tomar', salida: salida.id, valor: ofrecido(n) })}>{`Cobrar ${plata(ofrecido(n))} y sale ya`}</Boton> : null}
    {salida.cupo ? <T>{`Te caben ${salida.cupo}.`}</T> : null}</Pantalla>;
  if (!cuenta.sale) return <Pantalla {...base} titulo="Este viaje no sale" sub={mayus(elDia(salida.id))}><T t={18}>{`Llegaron ${n} pedidos y hacían falta ${cuenta.minimo}. No tienes que recoger nada.`}</T></Pantalla>;

  const avance = <Barra va={salida.recogidas.length + pedidos.filter((x) => x.estado !== 'pedido').length} de={fincas.length + n} nombre="Paradas del viaje" />;
  const finca = fincas.find((f) => !salida.recogidas.includes(f));
  if (finca) {
    const lugar = estado.personas[finca].lugar;
    const suma: Record<string, { nombre: string; medida: string; q: number }> = {};
    for (const i of pedidos.flatMap((p) => p.items)) if (i.finca === finca && i.estado === 'bien') (suma[i.oferta] ??= { nombre: i.nombre, medida: i.medida, q: 0 }).q += i.cantidad;
    return <Pantalla {...base} titulo={nombreFinca(estado, finca)} sub={`Recoger, parada ${fincas.filter((f) => salida.recogidas.includes(f)).length + 1} de ${fincas.length}`} mapa={mapa}
      pie={<Boton icono="listo" onPress={async () => { if (await hacer({ tipo: 'recoger', salida: salida.id, finca, rechazados })) setRechazados([]); }}>Ya recogí</Boton>}>
      {avance}
      {lugar?.aprox ? <T p={700}>El mapa muestra solo la zona. Con señal te llega el punto exacto.</T> : null}
      {(lugar && !lugar.aprox) || estado.personas[finca].celular ? <Juntos>
        {lugar && !lugar.aprox ? <Boton suave icono="punto" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lugar.lat},${lugar.lon}`).catch(() => {})}>Cómo llegar</Boton> : null}
        {estado.personas[finca].celular ? <Contacto celular={estado.personas[finca].celular} /> : null}</Juntos> : null}
      {Object.entries(suma).map(([k, i]) => <Caja key={k}><Entre a={i.nombre} b={cuanto(i.q, i.medida)} fuerte />
        <Casilla marcada={rechazados.includes(k)} onCambio={(v) => setRechazados(v ? [...rechazados, k] : rechazados.filter((x) => x !== k))}>Está mal, no lo cargo</Casilla></Caja>)}
      {salida.recogidas.length || !km ? null : <T p={700}>{`${aprox ? 'Más o menos' : 'Unos'} ${Math.round(km)} km en todo el viaje.`}</T>}
      <T>Lo que cargas cuenta como recibido en buen estado.</T>
      {contando}{salida.recogidas.length ? null : soltar}
    </Pantalla>;
  }
  const porEntregar = entregas, p = toca, otro = (x: string) => { setSigue(x); setCodigo(''); };
  if (p) {
    const c = estado.personas[p.comprador];
    return <Pantalla {...base} titulo={c.nombre} sub={`Entregar, ${pedidos.filter((x) => x.estado !== 'pedido').length + 1} de ${n}`}
      mapa={(abajo, arriba) => <Mapa abajo={abajo} arriba={arriba} leyenda={`Mapa de las entregas. Sigue ${c.nombre}`} linea={alaCasa} caminos={caminos} puntos={[
        ...porEntregar.flatMap((x): Punto[] => (x !== p && x.lugar && enZona(x.lugar) ? [{ lugar: x.lugar, icono: 'casa', color: C.gris, voz: `Entregar a ${estado.personas[x.comprador].nombre}`, alTocar: () => otro(x.id) }] : [])),
        ...(casa ? [{ lugar: casa, icono: 'casa' as const, nombre: c.nombre }] : [CIUDAD]), ...carro]} />}
      pie={<><Campo titulo="Código que te da el comprador" value={codigo} onChangeText={(v) => setCodigo(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} />
        <Boton apagado={codigo.length !== 4} onPress={async () => { setEntregue(p.id); if (await hacer({ tipo: 'entregar', pedido: p.id, codigo })) setCodigo(''); else setEntregue(undefined); }}>Entregado</Boton></>}>
      {avance}
      <Caja icono="punto" titulo={p.direccion}><Contacto celular={c.celular} direccion={p.lugar ? `${p.lugar.lat},${p.lugar.lon}` : p.direccion} /></Caja>
      {p.items.map((i) => <Entre key={i.oferta} a={i.nombre} b={i.estado === 'bien' ? cuanto(i.cantidad, i.medida) : i.estado === 'parado' ? 'Lo pararon, no lo entregues' : 'No se cargó'} />)}
      <Caja aviso={p.envio !== 'llego'}><Entre a={p.envio === 'llego' ? 'Envío recibido' : p.envio === 'dicho' ? (p.tiene ? `Lo tiene ${estado.personas[p.tiene].nombre}` : 'Dice que te pagó el envío') : 'Cóbrale el envío'} b={plata(valor)} fuerte />
        {p.envio === 'llego' ? null : <Boton suave onPress={() => hacer({ tipo: 'cobrar', pedido: p.id, llego: true, de: 'envio' })}>Ya me llegó</Boton>}</Caja>
      {porEntregar.length > 1 ? <View><T t={18} p={800}>Entregar primero a otro</T>{porEntregar.filter((x) => x !== p).map((x) => <Ir key={x.id} icono="casa" titulo={estado.personas[x.comprador].nombre} sub={x.direccion} onPress={() => otro(x.id)} />)}</View> : null}
      {contando}
    </Pantalla>;
  }
  const malos = reclamosDe(estado).filter(({ p: x, r }) => x.salida === salida.id && !r.causa), debo = Object.entries(danos(estado, salida.id));
  const llego = pedidos.filter((x) => x.envio === 'llego'), falta = pedidos.filter((x) => x.envio !== 'llego'), recibido = llego.length * valor;
  return <Pantalla {...base} titulo={`${plata(Math.max(0, recibido - CIFRAS.promotor))} son tuyos`} sub={`Viaje completo, ${n} entregas`}>
    <Entre a={`Envíos que te llegaron, ${llego.length} de ${n}`} b={plata(recibido)} /><Entre a="Entrégale al líder" b={plata(CIFRAS.promotor)} />
    <T>{`El viaje vale ${plata(cuenta.costo)}: ${plata(cuenta.costo - CIFRAS.promotor)} tuyos y ${plata(CIFRAS.promotor)} del líder.`}</T>
    {malos.map(({ p: x, i }) => <Reclamo key={x.id + i.oferta} quien={estado.personas[x.comprador].nombre} item={i}>
      <Boton suave onPress={() => hacer({ tipo: 'responder', pedido: x.id, oferta: i.oferta, causa: 'viaje' })}>Se dañó en el viaje</Boton><T>Si no fue así, lo revisa un líder.</T></Reclamo>)}
    {debo.map(([f, valor]) => <Caja key={f}><Entre a={`Págale a ${nombreFinca(estado, f)}`} b={plata(valor)} fuerte /><T>Por lo que se dañó en el viaje. Nunca pagas más de la mitad de lo que ganas.</T><Contacto celular={estado.personas[f].celular} /></Caja>)}
    {falta.length ? <T t={20} p={800}>Te falta cobrar</T> : null}
    <View style={{ gap: 12 }}>{falta.map((x) => <Caja key={x.id} icono="plata" titulo={estado.personas[x.comprador].nombre} dato={plata(valor)}><T>{x.tiene ? `Lo tiene ${estado.personas[x.tiene].nombre}, que iba a hacer este viaje. Pídeselo.` : x.envio === 'dicho' ? 'Dice que ya te pagó.' : 'Todavía no dice que pagó.'}</T>
      <Boton onPress={() => hacer({ tipo: 'cobrar', pedido: x.id, llego: true, de: 'envio' })}>Ya me llegó</Boton>
      {x.envio === 'dicho' ? <Boton suave onPress={() => hacer({ tipo: 'cobrar', pedido: x.id, llego: false, de: 'envio' })}>No me ha llegado</Boton> : null}</Caja>)}</View>
  </Pantalla>;
}
