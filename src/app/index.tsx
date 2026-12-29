import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useDatos, useDia } from '../datos.tsx';
import { SERVIDOR } from '../red.ts';
import { cuentas, nombreFinca, type Rol } from '../reglas.ts';
import { Boton, C, Caja, Ir, Pantalla, T, elDia, plata } from '../ui.tsx';

export const INICIO = { comprador: '/compra', campesino: '/finca', transportador: '/viaje', promotor: '/promotor' } as const;
const HACE: Record<Rol, string> = { comprador: 'Compra', campesino: 'Tiene una finca', transportador: 'Lleva la carga', promotor: 'Ayuda en la vereda' };

export default function Inicio() {
  const { estado, mias, entrar } = useDatos();
  const personas = mias.map((id) => estado.personas[id]).filter((p) => p && !p.nombre.startsWith('Ejemplo'));
  return (
    <Pantalla titulo={personas.length ? '¿Quién va a usar la app?' : 'Del campo a tu casa, con quien ya va a bajar'} sub={personas.length ? undefined : 'Funciona aunque no haya señal.'}
      pie={<Boton suave={personas.length > 0} onPress={() => router.push('/nueva')}>{personas.length ? 'Agregar otra persona' : 'Empezar'}</Boton>}>
      <View>{personas.map((p) => {
        const ir = (rol: Rol) => { entrar(p.id, rol); router.push(INICIO[rol]); };
        if (p.borrada) return <T key={p.id} p={700} style={{ paddingVertical: 14 }}>Una cuenta se borra cuando haya señal.</T>;
        return <View key={p.id}>
          {p.roles.length > 1 ? <><T t={20} p={800} accessibilityRole="header" style={{ marginTop: 12 }}>{p.nombre}</T>
            {p.roles.map((r) => <Ir key={r} titulo={r === 'comprador' ? 'Comprar' : r === 'campesino' ? `Mi finca: ${nombreFinca(estado, p.id)}` : 'Llevar la carga'} onPress={() => ir(r)} />)}</>
            : <Ir titulo={p.nombre} sub={HACE[p.rol]} onPress={() => ir(p.rol)} />}
          {p.roles.includes('promotor') || p.roles.length >= 3 ? null : <Pressable accessibilityRole="button" accessibilityLabel={`Quiero hacer otra cosa, ${p.nombre}`} onPress={() => router.push({ pathname: '/papel', params: { id: p.id } })} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <T t={15} p={700} c={C.azul}>Quiero hacer otra cosa</T></Pressable>}
        </View>;
      })}</View>
      {SERVIDOR && personas.length ? <Ir titulo="Pasar datos a un vecino" sub="Sin internet" onPress={() => router.push('/vecino')} /> : null}
      {SERVIDOR ? null : <T t={15}>Todo queda guardado en este celular. Todavía no se comparte con otros celulares.</T>}
      {SERVIDOR ? <Boton suave onPress={() => router.push('/recuperar')}>Ya tenía cuenta en otro celular</Boton> : null}
      {personas.length ? <Ir titulo="Qué hacemos con tus datos" onPress={() => router.push('/privacidad')} /> : null}
      {SERVIDOR && personas.some((p) => !p.borrada) ? <Ir titulo="Borrar una cuenta" onPress={() => router.push('/borrar')} /> : null}
      {__DEV__ && personas.length > 0 ? <Prueba /> : null}
    </Pantalla>
  );
}

/** Solo aparece mientras se construye la app: permite vivir la semana completa en unos minutos. */
function Prueba() {
  const { estado, mias, invitacion, registrar, hacer, borrarTodo } = useDatos();
  const { dia: salida } = useDia(), { n, envio } = cuentas(estado, salida);
  const alguien = mias[0];
  const llenar = async () => {
    const oferta = Object.values(estado.ofertas).find((o) => o.cantidad > 0);
    for (let i = 0; oferta && i < 9; i++) {
      const id = await registrar({ tipo: 'persona', nombre: `Ejemplo ${i + 1}`, celular: '', rol: 'comprador', condiciones: 1 }, invitacion);
      if (!id || !await hacer({ tipo: 'pedido', salida, direccion: `Calle de ejemplo ${i + 1}`, codigo: '1234', items: [{ oferta: oferta.id, cantidad: 1 }] }, id)) return;
    }
  };
  return (
    <Caja>
      <T p={800} t={18}>Para probar</T>
      <T t={15}>{`Pedidos para el ${elDia(salida)}: ${n}${n ? `. Envío: ${plata(envio)}` : ''}`}</T>
      <Boton suave onPress={llenar}>Agregar 9 pedidos de ejemplo</Boton>
      <Boton suave onPress={() => hacer({ tipo: 'cerrar', salida }, alguien)}>Cerrar los pedidos ya</Boton>
      <Boton suave onPress={borrarTodo}>Borrar lo de este celular</Boton>
    </Caja>
  );
}
