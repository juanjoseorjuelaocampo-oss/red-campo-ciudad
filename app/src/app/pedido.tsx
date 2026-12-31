import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { nuevoId, useDia, useYo } from '../datos.tsx';
import { CIUDAD, Mapa } from '../mapa.tsx';
import { CIFRAS, cuentas, enFecha, quedan, type Lugar } from '../reglas.ts';
import { Agregar, Barra, Boton, Caja, Campo, Entre, Pantalla, T, cuanto, elDia, plata } from '../ui.tsx';

export default function Confirmar() {
  const { estado, yo, id, carrito, ponerEnCarrito, vaciarCarrito, hacer } = useYo();
  const antes = Object.values(estado.pedidos).filter((p) => p.comprador === id);
  const [direccion, setDireccion] = useState(antes.at(-1)?.direccion ?? '');
  const [lugar, setLugar] = useState(antes.at(-1)?.lugar), [marca, setMarca] = useState<{ l?: Lugar }>();
  const { dia: salida } = useDia();
  const [enviando, setEnviando] = useState(false);
  const items = Object.entries(carrito).filter(([o]) => estado.ofertas[o]);
  if (yo?.rol !== 'comprador' || (!items.length && !enviando)) return <Redirect href={yo?.rol === 'comprador' ? '/compra' : '/'} />;
  const v = cuentas(estado, salida);
  const nuevo = !antes.some((p) => p.estado === 'entregado' || p.estado === 'recibido');
  const pedir = async () => {
    setEnviando(true);
    const nuevoPedido = nuevoId();
    // El código lo dice el comprador al recibir; así se sabe que llegó a sus manos.
    const codigo = String(1000 + (parseInt(nuevoPedido.slice(0, 8), 16) % 9000));
    if (await hacer({ tipo: 'pedido', salida, direccion, ...(lugar && { lugar }), codigo, items: items.map(([oferta, cantidad]) => ({ oferta, cantidad })) }, id, nuevoPedido)) {
      router.dismissTo('/compra'); router.push({ pathname: '/mio', params: { id: nuevoPedido, nuevo: '1' } }); vaciarCarrito();
    } else setEnviando(false);
  };
  if (marca) return (
    <Pantalla titulo="Toca dónde queda tu casa" volver="Tu pedido" onVolver={() => setMarca(undefined)} pie={<Boton apagado={!marca.l} onPress={() => { setLugar(marca.l); setMarca(undefined); }}>Aquí es</Boton>}
      mapa={(abajo, arriba) => <Mapa abajo={abajo} arriba={arriba} leyenda="Mapa para marcar tu casa" onPunto={(l) => setMarca({ l })} puntos={marca.l ? [{ lugar: marca.l, icono: 'casa', nombre: 'Tu casa' }] : [CIUDAD]} />}>
      <T>Mueve el mapa con un dedo. Con dos, acércalo o gíralo.</T><T>Solo la ve quien te lleva el pedido.</T>
      {lugar ? <Boton enlace onPress={() => { setLugar(undefined); setMarca(undefined); }}>Quitar el punto</Boton> : null}
    </Pantalla>
  );
  return (
    <Pantalla titulo="Tu pedido" sub={`Llega el ${elDia(salida)}`} volver="Seguir comprando" pie={<Boton apagado={!direccion.trim() || enviando || v.lleno} onPress={pedir}>Pedir</Boton>}>
      {items.map(([id, q]) => { const o = estado.ofertas[id]; return <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><T p={700}>{[o.producto, o.variedad].filter(Boolean).join(', ')}</T><T>{`${cuanto(q, o.medida)}, ${plata(o.precio * q)}`}</T></View>
        <Agregar nombre={o.producto} valor={q} max={enFecha(o, salida) ? quedan(estado, id, salida) : 0} onCambio={(n) => ponerEnCarrito(id, n)} /></View>; })}
      <Entre a="Producto" b={plata(items.reduce((s, [o, q]) => s + estado.ofertas[o].precio * q, 0))} fuerte />
      <Entre a="Envío" b={`máximo ${plata(CIFRAS.envioMaximo)}`} />
      <Caja icono="carro" titulo={v.lleno ? 'Este viaje ya se llenó' : v.sale ? 'El viaje sale' : `${v.n} de ${v.minimo} pedidos`}>
        {v.lleno || v.sale ? null : <Barra va={v.n} de={v.minimo} nombre="Pedidos para que salga el viaje" />}<T t={15}>{v.lleno ? 'Escoge otro día.' : v.sale ? 'Si nadie lo puede llevar, no pagas nada.' : 'Si no sale, no pagas nada.'}</T></Caja>
      {/* Otra dirección es otro sitio: el punto viejo mandaría el carro a donde no es. */}
      <Campo titulo="¿Dónde recibes?" value={direccion} onChangeText={(v) => { setDireccion(v); setLugar(undefined); }} placeholder="Dirección y señas" maxLength={120} />
      <Boton suave icono={lugar ? 'listo' : 'punto'} onPress={() => setMarca({ l: lugar })}>{lugar ? 'Tu casa está marcada' : 'Marcarla en el mapa'}</Boton>
      <Caja aviso icono="plata" titulo="Revisa primero, paga después"><T>{nuevo ? 'Es tu primer pedido: no pagas nada hoy. Cuando llegue lo revisas y ahí pagas.' : 'El producto lo pagas al recibir. El envío, cuando el viaje sea seguro.'}</T></Caja>
    </Pantalla>
  );
}
