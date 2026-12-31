import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition, ZoomIn, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { buscar, catalogo, DIBUJO, sinTildes } from '../catalogo.ts';
import { useDia, useYo } from '../datos.tsx';
import { verFoto } from '../fotos.ts';
import { Icono } from '../icono.tsx';
import { alertas, conAviso, cuentas, nombreFinca, quedan, repetir, sePuede, CIFRAS, type Oferta, type Pedido } from '../reglas.ts';
import { Agregar, Barra, Boton, C, Caja, Campo, Dias, Dibujo3D, Entre, Mece, Pantalla, Retrato, T, Vacio, comoDia, cuanto, diaCorto, elCierre, elDia, plata } from '../ui.tsx';
import { VerPedido, esViejo, pedidosMios } from './pedidos.tsx';

export default function Compra() {
  const { estado, yo, id, carrito, ponerEnCarrito, viene } = useYo();
  const { dias, dia: salida, elegirDia } = useDia();
  const [grupo, setGrupo] = useState(''), [busca, setBusca] = useState('');
  if (yo?.rol !== 'comprador') return <Redirect href="/" />;
  const v = cuentas(estado, salida);
  const hay = Object.values(estado.ofertas).filter((o) => sePuede(estado, o, id, salida)).map((o) => ({ ...o, g: buscar(o.producto)?.grupo }));
  const pronto = Object.values(estado.ofertas).filter((o) => o.finca !== id && o.desde && o.desde > salida && quedan(estado, o.id, o.desde) > 0).sort((a, b) => (a.desde! < b.desde! ? -1 : 1)).slice(0, 5);
  const grupos = catalogo.filter((g) => hay.some((o) => o.g?.id === g.id)), escogido = grupos.some((g) => g.id === grupo) ? grupo : '';
  const q = sinTildes(busca.trim()), salen = hay.filter((o) => (q ? sinTildes(`${o.producto} ${o.variedad} ${buscar(o.producto)?.producto.t ?? ''}`).includes(q) : !escogido || o.g?.id === escogido));
  const ficha = (id: string, n: string, grande?: boolean) => <Pressable key={id} accessibilityRole="button" aria-selected={id === escogido} onPress={() => setGrupo(id)}
    style={({ pressed }) => [s.grupo, grande && s.grande, { backgroundColor: TONO[id] ?? C.claro }, id === escogido && !grande && { borderColor: C.azul }, pressed && { opacity: 0.6 }]}>
    <Dibujo3D n={DIBUJO[id] ?? 'basket'} t={grande ? 92 : 48} /><T t={grande ? 18 : 14} p={700} style={{ textAlign: 'center' }}>{n}</T></Pressable>;
  // Al entrar, los dos primeros en grande. Después de escoger, todos en una fila: así lo que se vende queda a la vista.
  const grandes = escogido ? [] : grupos.slice(0, 2), fila = grupos.slice(grandes.length);
  const mios = pedidosMios(estado, id);
  // Solo lo que todavía necesita algo; todos están en Cuenta.
  const activos = mios.filter((p) => !esViejo(estado, p));
  const enCamino = activos.filter((p) => p.estado === 'pedido' && p.items.some((i) => estado.salidas[p.salida]?.recogidas.includes(i.finca)));
  const cuantos = Object.keys(carrito).length, otraVez = !cuantos && mios[0] && !mios.some((p) => p.salida === salida) ? repetir(estado, mios[0], salida) : [];
  const total = Object.entries(carrito).reduce((s, [o, q]) => s + (estado.ofertas[o]?.precio ?? 0) * q, 0);
  return (
    <Pantalla titulo={`Llega el ${diaCorto(salida)}`} sub={`Pide hasta el ${elCierre(salida)}`} volver={yo.roles.length > 1 ? 'Cambiar' : 'Cambiar de persona'} fondo={C.amarillo} cuenta
      pie={total || enCamino.length ? <>{enCamino.map((p) => <EnCamino key={p.id} p={p} faltan={viene[p.salida]?.faltan} />)}{total ? <Canasta ofertas={Object.keys(carrito).flatMap((o) => estado.ofertas[o] ?? [])} total={total} /> : null}</> : null}>
      {alertas(estado, id, Date.now()).map((a) => <Caja key={a.pedido + a.oferta} aviso icono="ojo" titulo={a.recibido ? `No consumas: ${a.nombre}` : `Pararon la venta de ${a.nombre}`}>
        <T>{a.recibido ? 'Puede hacer daño. Guarda una muestra y habla con la finca antes de pagar. Si te sientes mal, busca atención médica.' : a.danino ? 'Puede hacer daño. No lo recibas ni lo pagues.' : 'No te va a llegar y no lo pagas.'}</T></Caja>)}
      {activos.length > enCamino.length ? <View>{activos.filter((p) => !enCamino.includes(p)).map((p) => <VerPedido key={p.id} p={p} />)}</View> : null}
      {dias.length > 1 ? <Dias opciones={dias.map(comoDia)} valor={[salida]} onCambio={elegirDia} /> : null}
      {hay.length ? <Campo titulo="Buscar" value={busca} onChangeText={setBusca} placeholder="Huevos, lulo, yuca" autoCorrect={false} returnKeyType="search" /> : null}
      {grupos.length > 1 && !q ? <View style={{ gap: 12 }}>
        {grandes.length ? <View style={{ flexDirection: 'row', gap: 12 }}>{grandes.map((g) => ficha(g.id, g.n, true))}</View> : null}
        {fila.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>{escogido ? ficha('', 'Todo') : null}{fila.map((g) => ficha(g.id, g.n))}</ScrollView> : null}
      </View> : null}
      {q || escogido ? null : <><Caja icono="carro" titulo={v.lleno ? 'Este viaje ya se llenó' : v.sale ? 'El viaje sale' : `${v.n} de ${v.minimo} pedidos`} dato={v.sale && !v.lleno ? plata(v.envio) : undefined}>
        {v.lleno || v.sale ? null : <Barra va={v.n} de={v.minimo} nombre="Pedidos para que salga el viaje" />}
        <T t={15}>{v.lleno ? 'Escoge otro día.' : v.sale ? 'Es el envío. Baja si piden más personas.' : `Al completarlos, sale. Envío máximo ${plata(CIFRAS.envioMaximo)}.`}</T></Caja>
      {otraVez.length ? <Caja icono="repetir" titulo="Lo de la última vez"><T>{otraVez.map((i) => `${estado.ofertas[i.oferta].producto}, ${cuanto(i.cantidad, estado.ofertas[i.oferta].medida)}`).join('. ')}</T>
        <Boton suave onPress={() => { otraVez.forEach((i) => ponerEnCarrito(i.oferta, i.cantidad)); router.push('/pedido'); }}>Pedir lo mismo</Boton></Caja> : null}</>}
      <View style={s.rejilla}>{salen.map((o) => { const ver = () => router.push({ pathname: '/oferta', params: { id: o.id } }), quedo = quedan(estado, o.id, salida); return (
        <View key={o.id} style={s.producto}>
          <Pressable accessibilityRole="button" onPress={ver} style={({ pressed }) => pressed && { opacity: 0.6 }}>
            {o.foto ? <Image source={{ uri: verFoto(o.foto) }} style={s.foto} /> : <View style={s.foto}><Retrato nombre={o.producto} t={52} /></View>}
            <T t={18} p={800} style={{ marginTop: 8 }}>{plata(o.precio)}<T t={14}>{` ${o.medida.replace(/^por /, '')}`}</T></T>
            <T p={700}>{[o.producto, o.variedad].filter(Boolean).join(', ')}</T><T t={14} c={C.gris}>{nombreFinca(estado, o.finca)}</T>
            {o.permiso === false ? <T t={14} p={700}>Sin permiso sanitario</T> : null}{quedo <= 5 ? <T t={14} p={700}>{quedo === 1 ? 'Queda 1' : `Quedan ${quedo}`}</T> : null}
          </Pressable>
          <View style={s.agregar}><Agregar nombre={o.producto} valor={carrito[o.id] ?? 0} max={quedo} onCambio={(n) => (conAviso(o) && !carrito[o.id] ? ver() : ponerEnCarrito(o.id, n))} /></View>
        </View>); })}</View>
      {q && !salen.length ? <Vacio dibujo="basket" texto="Hoy no hay eso. Prueba con otro nombre."><Boton suave onPress={() => setBusca('')}>Ver todo</Boton></Vacio> : null}
      {hay.length ? null : <Vacio dibujo="seedling" texto="Todavía no hay cosecha para ese día. Vuelve a mirar en unos días." />}
      {pronto.length ? <Caja icono="mata" titulo="Viene pronto">{pronto.map((o) => <Entre key={o.id} a={[o.producto, o.variedad].filter(Boolean).join(', ')} b={`Desde el ${elDia(o.desde!)}`} />)}</Caja> : null}
    </Pantalla>
  );
}

/** El pedido que ya viene, siempre a la vista mientras se sigue comprando. */
const EnCamino = ({ p, faltan }: { p: Pedido; faltan?: number }) => (
  <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/mio', params: { id: p.id } })} style={({ pressed }) => [s.viene, pressed && { opacity: 0.75 }]}>
    <Mece x={6}><Dibujo3D n="delivery-truck" t={40} /></Mece>
    <View style={{ flex: 1 }}><T t={17} p={800}>Tu pedido viene</T><T t={15}>{faltan === 1 ? 'Solo falta la tuya' : faltan ? `Le faltan ${faltan} entregas con la tuya` : 'Ver cómo va'}</T></View>
    <Icono n="sigue" c={C.tinta} /></Pressable>);

/** Lo que llevas, a la vista: cada producto en un círculo. Salta un poco cuando cambia, para saber que sí quedó. */
function Canasta({ ofertas, total }: { ofertas: Oferta[]; total: number }) {
  const salto = useSharedValue(1), antes = useRef(total), n = ofertas.length, caben = n > 3 ? 2 : 3;
  useEffect(() => { if (antes.current !== total) salto.value = withSequence(withTiming(1.03, { duration: 90 }), withTiming(1, { duration: 160 })); antes.current = total; }, [total]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: salto.value }] }));
  return <Animated.View entering={FadeInDown.duration(220)}><Animated.View style={estilo}>
    <Boton onPress={() => router.push('/pedido')} antes={<View style={{ flexDirection: 'row', paddingLeft: 10 }}>{ofertas.slice(-caben).map((o) =>
      <Animated.View key={o.id} entering={ZoomIn.duration(200)} layout={LinearTransition.duration(200)} style={s.llevo}>
        {o.foto ? <Image accessible={false} source={{ uri: verFoto(o.foto) }} style={{ width: 32, height: 32 }} /> : <Retrato nombre={o.producto} t={20} />}</Animated.View>)}{n > caben ? <View style={s.llevo}><T t={14} p={800}>{`+${n - caben}`}</T></View> : null}</View>}>
      {`Ver pedido, ${plata(total)}`}</Boton></Animated.View></Animated.View>;
}

// Transparentes: sirven sobre fondo claro y oscuro.
const TONO: Record<string, string> = { frutas: '#FF8A0026', verduras: '#2EA84A26', platano: '#F5C40030', huevos: '#D98A4A26', granos: '#D9A40028', hierbas: '#3DBB6A26', despensa: '#C9752026', lacteos: '#FFC93C30', carnes: '#E5484D22' };
const s = StyleSheet.create({
  grupo: { minWidth: 104, height: 104, borderRadius: 20, paddingHorizontal: 10, gap: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  grande: { flex: 1, height: 156, borderRadius: 26 },
  viene: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.amarillo },
  llevo: { width: 36, height: 36, borderRadius: 18, marginLeft: -10, borderWidth: 2, borderColor: C.azul, backgroundColor: C.claro, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 },
  producto: { width: '48%' },
  foto: { width: '100%', height: 124, borderRadius: 18, backgroundColor: C.claro, alignItems: 'center', justifyContent: 'center' },
  agregar: { position: 'absolute', right: 6, top: 70, borderRadius: 24, backgroundColor: C.blanco },
});
