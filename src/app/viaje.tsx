import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { BUGA, distancia, ruta, trazo } from '../caminos.ts';
import { useYo } from '../datos.tsx';
import { CIUDAD, Mapa, enZona } from '../mapa.tsx';
import { compartir, dejar, seguir, terminar, usePorDonde } from '../recorrido.ts';
import { Reclamo } from '../reclamo.tsx';
import { cuentas, danos, estaCerrada, fincasDe, minimo, noVa, nombreFinca, ofrecido, pedidosDe, reclamosDe, CIFRAS, type Salida } from '../reglas.ts';
import { Boton, C, Caja, Campo, Casilla, Contacto, Entre, Ir, Pantalla, Seguro, T, cuanto, elCierre, elDia, mayus, plata, van } from '../ui.tsx';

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
  return <Pantalla titulo="Tus viajes" sub={mios.length ? undefined : 'Di qué días bajas a la ciudad y llena el puesto que va vacío.'} volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} fondo={C.azul}
    pie={<Boton suave={enCurso.length > 0} onPress={() => router.push('/bajo')}>Decir qué días bajo</Boton>}>
    {pasar.map((d) => { const suyos = tengo.filter((p) => p.salida === d), t = estado.salidas[d].transportador, valor = cuentas(estado, d).envio;
      return <Caja key={d} aviso>{t ? <><Entre a={`Pásale a ${estado.personas[t].nombre}`} b={plata(valor * suyos.length)} fuerte /><T>{`Los envíos que ya te habían pagado del ${elDia(d)}.`}</T><Contacto celular={estado.personas[t].celular} /></>
        : noVa(estado, d, ahora) ? <><T t={20} p={800}>Devuelve los envíos</T><T>{`El ${elDia(d)} no hubo quien lo llevara.`}</T>{suyos.map((p) => <View key={p.id} style={{ gap: 8 }}><Entre a={estado.personas[p.comprador].nombre} b={plata(valor)} fuerte /><Contacto celular={estado.personas[p.comprador].celular} /></View>)}</>
        : <><Entre a="Guarda los envíos que ya te pagaron" b={plata(valor * suyos.length)} fuerte /><T>Se los pasas a quien te reemplace.</T></>}</Caja>; })}
    {enCurso.map((s) => <Caja key={s.id} aviso><T t={20} p={800}>{mayus(elDia(s.id))}</T><T>{`${cuanto(fincasDe(estado, s.id).length, 'finca')} y ${cuanto(cuentas(estado, s.id).n, 'entrega')}.`}</T>
      <Boton onPress={() => abrir(s)}>{s.recogidas.length ? 'Seguir el viaje' : 'Ver la ruta'}</Boton></Caja>)}
    {libres.map((s) => <Caja key={s.id}><T t={20} p={800}>{`El ${elDia(s.id)} necesita quien lo lleve`}</T><T t={24} p={800}>{plata(cuentas(estado, s.id).valor)}</T><T>{`${cuanto(cuentas(estado, s.id).n, 'entrega')}.${!s.valor && !estaCerrada(estado, s.id, ahora) && cuentas(estado, s.id).valor < CIFRAS.viaje ? ' Sube si entran más pedidos.' : ''}`}</T>
      <Boton onPress={() => hacer({ tipo: 'tomar', salida: s.id })}>Tomar este viaje</Boton></Caja>)}
    <View>{vienen.map((s) => { const v = cuentas(estado, s.id); return <Ir key={s.id} titulo={mayus(elDia(s.id))} onPress={() => abrir(s)}
      sub={estaCerrada(estado, s.id, ahora) ? 'No sale: faltaron pedidos' : `${van(v.n)}. ${v.sale ? 'Ya sale' : `Faltan ${v.faltan}`}. Cobras ${plata(v.valor)}`} />; })}
      {hechos.reverse().map((s) => <Ir key={s.id} titulo={mayus(elDia(s.id))} sub={danado(s) ? 'Algo llegó mal' : cobra(s) ? `Te falta cobrar ${plata(cobra(s) * cuentas(estado, s.id).envio)}` : 'Completo'} onPress={() => abrir(s)} />)}</View>
  </Pantalla>;
}

function Paso({ salida }: { salida: Salida }) {
  const { estado, hacer } = useYo();
  const [rechazados, setRechazados] = useState<string[]>([]), [codigo, setCodigo] = useState(''), [sigue, setSigue] = useState<string>();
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
  const contando = !hoyBaja ? null : aqui !== undefined ? <><T p={700}>{aqui ? 'Quienes esperan ven por dónde vas.' : 'Buscando dónde estás…'}</T><Boton suave onPress={() => dejar(salida.id)}>Dejar de compartir</Boton></>
    : <><T>{sinPermiso ? 'Activa el permiso de ubicación para que vean por dónde vas.' : 'Así no te llaman a preguntar dónde vienes.'}</T>
      <Boton suave onPress={async () => setSinPermiso(!await compartir(salida.id))}>Compartir por dónde voy</Boton></>;
  const soltar = <Seguro pregunta={n ? 'Buscamos a otro que lo lleve por el mismo precio. ¿Seguro que no puedes ir?' : '¿Quitar este día?'} si="No puedo ir" onSi={async () => { if (await hacer({ tipo: 'soltar', salida: salida.id })) router.back(); }}>Ya no voy ese día</Seguro>;
  const lugares = fincas.flatMap((f) => estado.personas[f]?.lugar ?? []).filter(enZona), caminos = Object.values(estado.caminos);
  const linea = useMemo(() => (lugares.length ? trazo([...lugares, BUGA], caminos) : []), [sitios]);
  const mapa = lugares.length ? <Mapa leyenda={`Mapa del viaje, ${cuanto(lugares.length, 'finca')} y Buga`} linea={linea} caminos={caminos}
    puntos={[...fincas.flatMap((f, i) => { const l = estado.personas[f]?.lugar; return l && enZona(l) ? [{ lugar: l, texto: salida.recogidas.includes(f) ? '✓' : String(i + 1) }] : []; }), CIUDAD, ...(aqui && enZona(aqui) ? [{ lugar: aqui, color: C.amarillo }] : [])]} /> : null;
  if (!estaCerrada(estado, salida.id, Date.now())) return <Pantalla {...base} titulo={mayus(elDia(salida.id))} sub={`Cobras ${plata(cuenta.valor)}`}
    pie={soltar}>
    <T t={18}>{cuenta.sale ? `${van(n)}. Ya alcanza para salir.` : `${van(n)}. Faltan ${cuenta.faltan} para que salga.`}</T><T>{`Reciben pedidos hasta el ${elCierre(salida.id)} Ahí te sale la ruta.`}</T>
    {!cuenta.sale && n >= minimo(CIFRAS.base) && ofrecido(n) < cuenta.valor ? <Boton onPress={() => hacer({ tipo: 'tomar', salida: salida.id, valor: ofrecido(n) })}>{`Cobrar ${plata(ofrecido(n))} y sale ya`}</Boton> : null}
    {salida.cupo ? <T>{`Te caben ${salida.cupo}.`}</T> : null}{mapa}</Pantalla>;
  if (!cuenta.sale) return <Pantalla {...base} titulo="Este viaje no sale" sub={mayus(elDia(salida.id))}><T t={18}>{`Llegaron ${n} pedidos y hacían falta ${cuenta.minimo}. No tienes que recoger nada.`}</T></Pantalla>;

  const finca = fincas.find((f) => !salida.recogidas.includes(f));
  if (finca) {
    const lugar = estado.personas[finca].lugar;
    const suma: Record<string, { nombre: string; medida: string; q: number }> = {};
    for (const i of pedidos.flatMap((p) => p.items)) if (i.finca === finca && i.estado === 'bien') (suma[i.oferta] ??= { nombre: i.nombre, medida: i.medida, q: 0 }).q += i.cantidad;
    return <Pantalla {...base} titulo={nombreFinca(estado, finca)} sub={`Recoger, parada ${fincas.filter((f) => salida.recogidas.includes(f)).length + 1} de ${fincas.length}`}
      pie={<Boton onPress={async () => { if (await hacer({ tipo: 'recoger', salida: salida.id, finca, rechazados })) setRechazados([]); }}>Ya recogí</Boton>}>
      {Object.entries(suma).map(([k, i]) => <Caja key={k}><Entre a={i.nombre} b={cuanto(i.q, i.medida)} fuerte />
        <Casilla marcada={rechazados.includes(k)} onCambio={(v) => setRechazados(v ? [...rechazados, k] : rechazados.filter((x) => x !== k))}>Está mal, no lo cargo</Casilla></Caja>)}
      {mapa}
      {salida.recogidas.length || !km ? null : <T p={700}>{`${aprox ? 'Más o menos' : 'Unos'} ${Math.round(km)} km en todo el viaje.`}</T>}
      {lugar ? <Boton suave onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lugar.lat},${lugar.lon}`).catch(() => {})}>Cómo llegar</Boton> : null}
      <T>Lo que cargas cuenta como recibido en buen estado.</T><Contacto celular={estado.personas[finca].celular} />
      {contando}{salida.recogidas.length ? null : soltar}
    </Pantalla>;
  }
  const porEntregar = pedidos.filter((x) => x.estado === 'pedido'), p = porEntregar.find((x) => x.id === sigue) ?? porEntregar[0];
  if (p) {
    const c = estado.personas[p.comprador];
    return <Pantalla {...base} titulo={c.nombre} sub={`Entregar, ${pedidos.filter((x) => x.estado !== 'pedido').length + 1} de ${n}`}
      pie={<><Campo titulo="Código que te da el comprador" value={codigo} onChangeText={(v) => setCodigo(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} />
        <Boton apagado={codigo.length !== 4} onPress={async () => { if (await hacer({ tipo: 'entregar', pedido: p.id, codigo })) setCodigo(''); }}>Entregado</Boton></>}>
      <T t={20} p={700}>{p.direccion}</T>
      {p.items.map((i) => <Entre key={i.oferta} a={i.nombre} b={i.estado === 'bien' ? cuanto(i.cantidad, i.medida) : i.estado === 'parado' ? 'Lo pararon, no lo entregues' : 'No se cargó'} />)}
      <Caja aviso={p.envio !== 'llego'}><Entre a={p.envio === 'llego' ? 'Envío recibido' : p.envio === 'dicho' ? (p.tiene ? `Lo tiene ${estado.personas[p.tiene].nombre}` : 'Dice que te pagó el envío') : 'Cóbrale el envío'} b={plata(valor)} fuerte />
        {p.envio === 'llego' ? null : <Boton suave onPress={() => hacer({ tipo: 'cobrar', pedido: p.id, llego: true, de: 'envio' })}>Ya me llegó</Boton>}</Caja>
      <Contacto celular={c.celular} direccion={p.direccion} />
      {porEntregar.length > 1 ? <View><T t={18} p={800}>Entregar primero a otro</T>{porEntregar.filter((x) => x !== p).map((x) => <Ir key={x.id} titulo={estado.personas[x.comprador].nombre} sub={x.direccion} onPress={() => { setSigue(x.id); setCodigo(''); }} />)}</View> : null}
      {contando}
    </Pantalla>;
  }
  const malos = reclamosDe(estado).filter(({ p: x, r }) => x.salida === salida.id && !r.causa), debo = Object.entries(danos(estado, salida.id));
  const llego = pedidos.filter((x) => x.envio === 'llego'), falta = pedidos.filter((x) => x.envio !== 'llego'), recibido = llego.length * valor;
  return <Pantalla {...base} titulo={`${plata(Math.max(0, recibido - CIFRAS.promotor))} son tuyos`} sub={`Viaje completo, ${n} entregas`}>
    <Entre a={`Envíos que te llegaron, ${llego.length} de ${n}`} b={plata(recibido)} /><Entre a="Entrégale al promotor" b={plata(CIFRAS.promotor)} />
    <T>{`El viaje vale ${plata(cuenta.costo)}: ${plata(cuenta.costo - CIFRAS.promotor)} tuyos y ${plata(CIFRAS.promotor)} del promotor.`}</T>
    {malos.map(({ p: x, i }) => <Reclamo key={x.id + i.oferta} quien={estado.personas[x.comprador].nombre} item={i}>
      <Boton suave onPress={() => hacer({ tipo: 'responder', pedido: x.id, oferta: i.oferta, causa: 'viaje' })}>Se dañó en el viaje</Boton><T>Si no fue así, lo revisa el promotor.</T></Reclamo>)}
    {debo.map(([f, valor]) => <Caja key={f}><Entre a={`Págale a ${nombreFinca(estado, f)}`} b={plata(valor)} fuerte /><T>Por lo que se dañó en el viaje. Nunca pagas más de la mitad de lo que ganas.</T><Contacto celular={estado.personas[f].celular} /></Caja>)}
    {falta.length ? <T t={20} p={800}>Te falta cobrar</T> : null}
    <View style={{ gap: 12 }}>{falta.map((x) => <Caja key={x.id}><Entre a={estado.personas[x.comprador].nombre} b={plata(valor)} fuerte /><T>{x.tiene ? `Lo tiene ${estado.personas[x.tiene].nombre}, que iba a hacer este viaje. Pídeselo.` : x.envio === 'dicho' ? 'Dice que ya te pagó.' : 'Todavía no dice que pagó.'}</T>
      <Boton onPress={() => hacer({ tipo: 'cobrar', pedido: x.id, llego: true, de: 'envio' })}>Ya me llegó</Boton>
      {x.envio === 'dicho' ? <Boton suave onPress={() => hacer({ tipo: 'cobrar', pedido: x.id, llego: false, de: 'envio' })}>No me ha llegado</Boton> : null}</Caja>)}</View>
  </Pantalla>;
}
