import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { buscar, DIBUJO } from '../catalogo.ts';
import { useYo } from '../datos.tsx';
import { Reclamo } from '../reclamo.tsx';
import { cuentas, danos, debe, devuelve, enFecha, estaCerrada, hoy, noVa, nombreFinca, pedidosDe, quedan, reclamosDe, salidasAbiertas, semana, totalFinca } from '../reglas.ts';
import { Boton, C, Caja, Contacto, Entre, Ir, Pantalla, T, cuanto, SEMANA, elDia, plata } from '../ui.tsx';

export default function Finca() {
  const { estado, yo, id, hacer, viene } = useYo();
  if (yo?.rol !== 'campesino') return <Redirect href="/" />;
  const ahora = Date.now(), semanas = [...new Set(salidasAbiertas(estado, ahora).map(semana))];
  const ofertas = Object.values(estado.ofertas).filter((o) => o.finca === id);
  const conPedidos = Object.values(estado.salidas).filter((s) => estaCerrada(estado, s.id, ahora) && !s.recogidas.includes(id) && (s.transportador && cuentas(estado, s.id).sale || Date.parse(s.id) > ahora - 86400000) && pedidosDe(estado, s.id).some((p) => p.pagos[id]));
  const cobros = Object.values(estado.pedidos).filter((p) => p.estado === 'recibido' && p.pagos[id] && totalFinca(p, id) > 0);
  const malos = reclamosDe(estado).filter(({ i, r }) => i.finca === id && !r.causa), reponen = Object.keys(estado.salidas).map((s) => ({ s, valor: danos(estado, s)[id] })).filter((x) => x.valor);
  const recibido = [...Object.values(estado.pedidos).map((p) => p.pagado[id]), ...Object.values(estado.salidas).map((s) => s.repuesto?.[id])].reduce<number>((s, x) => s + (x ?? 0), 0);
  const devolver = Object.values(estado.pedidos).filter((p) => p.estado === 'recibido' && p.pagos[id] && devuelve(p, id));
  const falta = cobros.filter((p) => p.pagos[id] !== 'llego');
  return (
    <Pantalla titulo={nombreFinca(estado, id)} sub="Lo que ofreces cada semana" volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} fondo={C.azul}
      pie={<Boton onPress={() => router.push('/ofrecer')}>{ofertas.length ? 'Ofrecer otro producto' : 'Ofrecer un producto'}</Boton>}>
      {conPedidos.map((s) => {
        const pedidos = pedidosDe(estado, s.id), { sale, minimo } = cuentas(estado, s.id), va = !noVa(estado, s.id, ahora), lleva = s.transportador && estado.personas[s.transportador], suma: Record<string, { q: number; t: string }> = {};
        for (const i of pedidos.flatMap((p) => p.items)) if (i.finca === id && i.estado !== 'parado') (suma[i.oferta] ??= { q: 0, t: `${i.nombre}|${i.medida}` }).q += i.cantidad;
        return <Caja key={s.id} aviso={va}>
          <T t={20} p={800}>{va ? 'Esto vendiste' : `No cortes para el ${elDia(s.id)}`}</T>
          {va ? <><T p={lleva ? 500 : 700}>{lleva ? `Alístalo para el ${elDia(s.id)}. Corta solo esto:` : `Es para el ${elDia(s.id)}. Espera para cortar: falta quien lo lleve.`}</T>{Object.entries(suma).map(([k, { q, t }]) => <Entre key={k} a={t.split('|')[0]} b={cuanto(q, t.split('|')[1])} fuerte />)}
            {viene[s.id]?.km !== undefined ? <T t={18} p={800}>{viene[s.id].km ? `Viene a ${viene[s.id].km} km` : 'Ya casi llega'}</T> : null}{lleva ? <Contacto celular={lleva.celular} nombre={lleva.nombre} /> : null}</>
            : <T>{sale ? 'Nadie lo pudo llevar ese día.' : `El viaje no sale: hubo ${pedidos.length} pedidos y hacían falta ${minimo}.`}</T>}
        </Caja>;
      })}
      {malos.map(({ p, i }) => <Reclamo key={p.id + i.oferta} quien={estado.personas[p.comprador].nombre} item={i}>
        <Boton suave onPress={() => hacer({ tipo: 'responder', pedido: p.id, oferta: i.oferta, causa: 'finca' })}>Salió así de la finca</Boton><T>Si no fue así, lo revisa el promotor.</T></Reclamo>)}
      {reponen.map(({ s, valor }) => { const t = estado.personas[estado.salidas[s].transportador!]; return <Caja key={s}><Entre a={`${t.nombre} te debe por lo dañado`} b={plata(valor)} fuerte /><T>{`Viaje del ${elDia(s)}.`}</T>
        <Contacto celular={t.celular} /><Boton onPress={() => hacer({ tipo: 'repuesto', salida: s, valor })}>Ya me llegó</Boton></Caja>; })}
      {devolver.map((p) => <Caja key={p.id} aviso><Entre a={`Devuélvele a ${estado.personas[p.comprador].nombre}`} b={plata(devuelve(p, id))} fuerte /><T>Ya te había pagado lo que salió malo. Se cierra cuando confirme.</T><Contacto celular={estado.personas[p.comprador].celular} /></Caja>)}
      <Ir titulo="Días que entregas" sub={yo.dias && yo.dias.length < 7 ? [...yo.dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => SEMANA[d]).join(', ') : 'Cualquier día que alguien baje'} onPress={() => router.push('/entrego')} />
      <Ir titulo="Dónde queda la finca" sub={yo.lugar ? 'Ya está marcada' : 'Falta marcarla'} onPress={() => router.push('/ubicar')} />
      {falta.length ? <View style={{ gap: 12 }}>
        <T t={22} p={800}>{`Te falta recibir ${plata(falta.reduce((s, p) => s + debe(p, id), 0))}`}</T>
        {falta.map((p) => <Caja key={p.id}>
          <Entre a={estado.personas[p.comprador].nombre} b={plata(debe(p, id))} fuerte />
          <T>{p.pagos[id] === 'dicho' ? 'Dice que ya te pagó. ¿Te llegó la plata?' : p.pagos[id] === 'no llego' ? 'Dijiste que no te había llegado.' : 'Todavía no dice que pagó.'}</T>
          <Boton onPress={() => hacer({ tipo: 'cobrar', pedido: p.id, llego: true, de: 'producto' })}>Sí me llegó</Boton>
          {p.pagos[id] === 'dicho' ? <Boton suave onPress={() => hacer({ tipo: 'cobrar', pedido: p.id, llego: false, de: 'producto' })}>No me ha llegado</Boton> : null}
        </Caja>)}
      </View> : null}
      {recibido ? <Entre a="Ya recibiste" b={plata(recibido)} fuerte /> : null}
      {ofertas.length ? <View>{ofertas.map((o) => <Ir key={o.id} titulo={[o.producto, o.variedad].filter(Boolean).join(', ')} antes={<T t={30}>{DIBUJO[buscar(o.producto)?.grupo.id ?? '']}</T>}
        sub={o.parada ? `Parado: ${o.parada[0].toLowerCase()}${o.parada.slice(1)}. El promotor puede volver a abrirlo` : `${plata(o.precio)} por ${o.medida}. ${!o.cantidad ? 'No lo estás ofreciendo' : o.hasta && o.hasta < hoy(ahora) ? 'Se acabó la cosecha' : !semanas.some((s) => enFecha(o, s)) ? `Lista desde el ${elDia(o.desde ?? hoy(ahora))}` : `De ${o.cantidad} quedan ${semanas.filter((s) => enFecha(o, s)).map((s) => `${quedan(estado, o.id, s)} para la semana del ${elDia(s)}`).join(' y ')}`}`}
        onPress={() => router.push({ pathname: '/ofrecer/producto', params: { oferta: o.id } })} />)}</View>
        : <T t={18}>Escoge de la lista lo que tienes. Solo cortas lo que ya esté vendido.</T>}
    </Pantalla>
  );
}
