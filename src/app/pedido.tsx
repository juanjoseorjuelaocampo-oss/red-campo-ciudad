import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { nuevoId, useDia, useYo } from '../datos.tsx';
import { CIFRAS, cuentas } from '../reglas.ts';
import { Boton, Caja, Campo, Entre, Pantalla, T, cuanto, elDia, plata, van } from '../ui.tsx';

export default function Confirmar() {
  const { estado, yo, id, carrito, vaciarCarrito, hacer } = useYo();
  const antes = Object.values(estado.pedidos).filter((p) => p.comprador === id);
  const [direccion, setDireccion] = useState(antes.at(-1)?.direccion ?? '');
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
    if (await hacer({ tipo: 'pedido', salida, direccion, codigo, items: items.map(([oferta, cantidad]) => ({ oferta, cantidad })) }, id, nuevoPedido)) {
      router.dismissTo('/compra'); router.push({ pathname: '/mio', params: { id: nuevoPedido } }); vaciarCarrito();
    } else setEnviando(false);
  };
  return (
    <Pantalla titulo="Tu pedido" sub={`Llega el ${elDia(salida)}`} volver="Seguir comprando" pie={<Boton apagado={!direccion.trim() || enviando || v.lleno} onPress={pedir}>Pedir</Boton>}>
      {items.map(([o, q]) => <Entre key={o} a={`${[estado.ofertas[o].producto, estado.ofertas[o].variedad].filter(Boolean).join(', ')}, ${cuanto(q, estado.ofertas[o].medida)}`} b={plata(estado.ofertas[o].precio * q)} />)}
      <Entre a="Producto" b={plata(items.reduce((s, [o, q]) => s + estado.ofertas[o].precio * q, 0))} fuerte />
      <Entre a="Envío" b={`máximo ${plata(CIFRAS.envioMaximo)}`} />
      <T>{v.lleno ? 'Este viaje ya se llenó. Escoge otro día.' : `${van(v.n)}. El viaje sale con ${v.minimo}; si no sale, no pagas nada.`}</T>
      <Campo titulo="¿Dónde recibes?" value={direccion} onChangeText={setDireccion} placeholder="Dirección y señas" maxLength={120} />
      <Caja aviso><T t={18} p={700}>Revisa primero, paga después</T><T>{nuevo ? 'Es tu primer pedido: no pagas nada hoy. Cuando llegue lo revisas y ahí pagas.' : 'El producto lo pagas al recibir. El envío, cuando el viaje sea seguro.'}</T></Caja>
    </Pantalla>
  );
}
