import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { catalogo, DIBUJO, sinTildes } from '../../catalogo.ts';
import { Campo, Dibujo3D, Ir, Pantalla, Retrato, T } from '../../ui.tsx';

export default function Ofrecer() {
  const [busca, setBusca] = useState(''), [abierto, setAbierto] = useState('');
  const q = sinTildes(busca.trim());
  const lista = catalogo.map((g) => ({ ...g, p: q ? g.p.filter((p) => sinTildes(`${p.n} ${p.t}`).includes(q)) : g.p })).filter((g) => g.p.length);
  return (
    <Pantalla titulo="¿Qué quieres ofrecer?" volver="Atrás">
      <Campo titulo="Buscar" value={busca} onChangeText={setBusca} placeholder="Huevos, lulo, yuca" autoCorrect={false} />
      <View>{lista.map((g) => <View key={g.id}>
        {q ? null : <Ir titulo={g.n} antes={<Dibujo3D n={DIBUJO[g.id]} t={38} />} onPress={() => setAbierto(abierto === g.id ? '' : g.id)} />}
        {q || abierto === g.id ? <View style={{ paddingLeft: q ? 0 : 20 }}>{g.p.map((p) => <Ir key={p.n} antes={<Retrato nombre={p.n} t={30} />} titulo={p.n} sub={q ? p.t : undefined} onPress={() => router.push({ pathname: '/ofrecer/producto', params: { nombre: p.n } })} />)}</View> : null}
      </View>)}</View>
      {lista.length ? null : <T>No está en la lista. Prueba con otro nombre.</T>}
    </Pantalla>
  );
}
