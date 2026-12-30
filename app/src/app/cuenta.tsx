import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useYo } from '../datos.tsx';
import { Icono, type Dibujo } from '../icono.tsx';
import { SERVIDOR } from '../red.ts';
import { C, Ir, Juntos, Pantalla, T } from '../ui.tsx';
import { pedidosMios } from './pedidos.tsx';

const Acceso = ({ icono, titulo, onPress }: { icono: Dibujo; titulo: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.acceso, pressed && { opacity: 0.6 }]}>
    <Icono n={icono} t={34} c={C.azul} /><T t={15} p={700} style={{ textAlign: 'center' }}>{titulo}</T></Pressable>
);

/** Lo de la persona y no de su trabajo. Lo que ya está en el inicio de su papel no se repite aquí. */
export default function Cuenta() {
  const { estado, yo, id } = useYo();
  if (!yo || yo.borrada) return <Redirect href="/" />;
  const iniciales = yo.nombre.split(/\s+/).slice(0, 2).map((x) => [...x][0]).join('').toUpperCase();
  return (
    <Pantalla titulo="Cuenta" volver="Atrás">
      <Pressable accessibilityRole="button" accessibilityLabel={`Editar perfil, ${yo.nombre}`} onPress={() => router.push('/perfil')} style={({ pressed }) => [s.perfil, pressed && { opacity: 0.6 }]}>
        <View style={s.circulo}><T t={24} p={800} c={C.azul}>{iniciales}</T></View>
        <View style={{ flex: 1 }}><T t={22} p={800}>{yo.nombre}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T c={C.gris}>Editar perfil</T><Icono n="sigue" t={18} c={C.gris} /></View></View>
      </Pressable>
      <Juntos>
        {yo.rol === 'comprador' && pedidosMios(estado, id).length ? <Acceso icono="caja" titulo="Pedidos" onPress={() => router.push('/pedidos')} /> : null}
        {yo.fuera || yo.roles.filter((x) => x !== 'promotor').length >= 3 ? null : <Acceso icono="mas" titulo="Hacer otra cosa" onPress={() => router.push({ pathname: '/papel', params: { id } })} />}
        {SERVIDOR ? <Acceso icono="pasar" titulo="Pasar datos a un vecino" onPress={() => router.push('/vecino')} /> : null}
      </Juntos>
      {estado.comunidad ? <Ir icono="gente" titulo={estado.comunidad.nombre} sub="Tu comunidad" onPress={() => router.push('/comunidad')} /> : null}
      <View><T t={18} p={800} accessibilityRole="header">Tus datos</T>
        <Ir icono="candado" titulo="Qué hacemos con tus datos" onPress={() => router.push('/privacidad')} />
        {SERVIDOR ? <Ir icono="celular" titulo="Ya tenía cuenta en otro celular" onPress={() => router.push('/recuperar')} /> : null}
        {SERVIDOR ? <Ir icono="borrar" titulo="Borrar la cuenta" onPress={() => router.push('/borrar')} /> : null}</View>
    </Pantalla>
  );
}

const s = StyleSheet.create({
  perfil: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76 },
  circulo: { width: 76, height: 76, borderRadius: 38, backgroundColor: C.cielo, alignItems: 'center', justifyContent: 'center' },
  acceso: { flexGrow: 1, minHeight: 116, borderRadius: 18, padding: 10, gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: C.claro },
});
