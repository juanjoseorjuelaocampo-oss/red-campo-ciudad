import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { useYo } from '../datos.tsx';
import { esLider, nombreFinca, puedeLiderar, type Persona, type Rol } from '../reglas.ts';
import { Boton, Caja, Cifras, Pantalla, T } from '../ui.tsx';

/** Quiénes están. A los compradores solo se les cuenta: su nombre lo ve quien les vende o les lleva. */
export default function Comunidad() {
  const { estado, yo, id } = useYo();
  if (!yo || !estado.comunidad) return <Redirect href="/" />;
  const de = (rol: Rol) => Object.values(estado.personas).filter((p) => p.roles.includes(rol) && !p.fuera), lideres = de('promotor');
  const grupos: [string, Persona[], (p: Persona) => string][] = [['Líderes', lideres, (p) => p.nombre], ['Fincas', de('campesino'), (p) => nombreFinca(estado, p.id)], ['Llevan la carga', de('transportador'), (p) => p.nombre]];
  return (
    <Pantalla titulo={estado.comunidad.nombre} sub="Tu comunidad" volver="Atrás">
      <Cifras datos={[[String(de('campesino').length), 'Fincas'], [String(de('transportador').length), 'Llevan'], [String(de('comprador').length), 'Compran']]} />
      {lideres.length ? null : <Caja aviso icono="gente" titulo="No hay líder">{puedeLiderar(estado, yo, Date.now()) ? <><T>Puedes serlo tú.</T><Boton onPress={() => router.push({ pathname: '/papel', params: { id, lider: '1' } })}>Ver de qué se trata</Boton></>
        : <T>Puede serlo quien lleve un mes en la comunidad.</T>}</Caja>}
      {grupos.map(([t, gente, nombre]) => gente.length ? <View key={t} style={{ gap: 6 }}><T t={18} p={800} accessibilityRole="header">{t}</T>{gente.map((p) => <T key={p.id}>{`${nombre(p)}${p.id === id ? ' (tú)' : ''}`}</T>)}</View> : null)}
      {esLider(yo) ? <Boton suave onPress={() => router.push('/promotor/personas')}>Nombrar líderes o sacar a alguien</Boton> : null}
    </Pantalla>
  );
}
