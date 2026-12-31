import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useYo } from '../datos.tsx';
import { esLider, nombreFinca, puedeLiderar, type Persona, type Rol } from '../reglas.ts';
import { Icono } from '../icono.tsx';
import { Boton, C, Caja, Cifras, Pantalla, T } from '../ui.tsx';

const TONO: [fondo: string, letra: string][] = [[C.amarillo, C.tinta], [C.cielo, C.tinta], [C.azul, C.blanco]];
type Ficha = { id: string; nombre: string; tono: number };
/** Sus iniciales con el color de lo que hace. El nombre va escrito al lado, en la lista. */
const Letras = ({ nombre, tono, t = 32 }: Omit<Ficha, 'id'> & { t?: number }) => <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: t, height: t, borderRadius: t / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: TONO[tono][0] }}>
  <T t={t > 40 ? 17 : 13} p={800} c={TONO[tono][1]}>{nombre.trim().split(/\s+/).slice(0, 2).map((x) => [...x][0]?.toUpperCase()).join('')}</T></View>;

/** Los vecinos alrededor de la comunidad: dan una vuelta al entrar y se quedan quietos. */
function Ronda({ gente }: { gente: Ficha[] }) {
  const va = useSharedValue(0);
  useEffect(() => { va.value = withTiming(1, { duration: 6000, easing: Easing.out(Easing.cubic) }); }, []);
  return <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: 236, height: 236, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 2, borderColor: C.raya }} />
    <Icono n="casa" t={48} c={C.azul} />{gente.map((p, i) => <Vecino key={p.id} p={p} va={va} donde={(i / gente.length) * 2 * Math.PI - Math.PI / 2} />)}</View>;
}
function Vecino({ p, va, donde }: { p: Ficha; va: SharedValue<number>; donde: number }) {
  const estilo = useAnimatedStyle(() => { const a = donde + va.value * 2 * Math.PI; return { transform: [{ translateX: 90 * Math.cos(a) }, { translateY: 90 * Math.sin(a) }] }; });
  return <Animated.View style={[{ position: 'absolute', left: 92, top: 92 }, estilo]}><Letras nombre={p.nombre} tono={p.tono} t={52} /></Animated.View>;
}

/** Quiénes están. A los compradores solo se les cuenta: su nombre lo ve quien les vende o les lleva. */
export default function Comunidad() {
  const { estado, yo, id } = useYo();
  if (!yo || !estado.comunidad) return <Redirect href="/" />;
  const de = (rol: Rol) => Object.values(estado.personas).filter((p) => p.roles.includes(rol) && !p.fuera), lideres = de('promotor');
  const grupos: [string, Persona[], (p: Persona) => string][] = [['Líderes', lideres, (p) => p.nombre], ['Fincas', de('campesino'), (p) => nombreFinca(estado, p.id)], ['Llevan la carga', de('transportador'), (p) => p.nombre]];
  // Quien hace varias cosas sale una sola vez. Caben ocho; todos están en la lista.
  const ronda = grupos.flatMap(([, gente, nombre], tono) => gente.map((p) => ({ id: p.id, nombre: nombre(p), tono }))).filter((p, i, l) => l.findIndex((x) => x.id === p.id) === i).slice(0, 8);
  return (
    <Pantalla titulo={estado.comunidad.nombre} sub="Tu comunidad" volver="Atrás">
      {ronda.length > 2 ? <Ronda gente={ronda} /> : null}
      <Cifras datos={[[String(de('campesino').length), 'Fincas'], [String(de('transportador').length), 'Llevan'], [String(de('comprador').length), 'Compran']]} />
      {lideres.length ? null : <Caja aviso icono="gente" titulo="No hay líder">{puedeLiderar(estado, yo, Date.now()) ? <><T>Puedes serlo tú.</T><Boton onPress={() => router.push({ pathname: '/papel', params: { id, lider: '1' } })}>Ver de qué se trata</Boton></>
        : <T>Puede serlo quien lleve un mes en la comunidad.</T>}</Caja>}
      {grupos.map(([t, gente, nombre], tono) => gente.length ? <View key={t} style={{ gap: 6 }}><T t={18} p={800} accessibilityRole="header">{t}</T>{gente.map((p) => <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Letras nombre={nombre(p)} tono={tono} /><T style={{ flex: 1 }}>{`${nombre(p)}${p.id === id ? ' (tú)' : ''}`}</T></View>)}</View> : null)}
      {esLider(yo) ? <Boton suave onPress={() => router.push('/promotor/personas')}>Nombrar líderes o sacar a alguien</Boton> : null}
    </Pantalla>
  );
}
