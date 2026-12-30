import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useYo } from '../../datos.tsx';
import { SERVIDOR } from '../../red.ts';
import { esLider } from '../../reglas.ts';
import { Boton, Caja, Campo, Contacto, Ir, Pantalla, Seguro, T } from '../../ui.tsx';

const ES = { comprador: 'Compra', campesino: 'Finca', transportador: 'Transportador', promotor: 'Líder' };

export default function Personas() {
  const { estado, yo, hacer, codigoPara } = useYo();
  const [busca, setBusca] = useState(''), [abierta, setAbierta] = useState<string>(), [codigo, setCodigo] = useState<string>(), [espera, setEspera] = useState(false);
  if (yo?.rol !== 'promotor') return <Redirect href="/" />;
  const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = Object.values(estado.personas).filter((p) => p.id !== yo.id && !p.borrada && plano(`${p.nombre} ${p.finca ?? ''} ${p.celular}`).includes(plano(busca.trim()))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const sacar = async (id: string) => { setEspera(true); setCodigo(await codigoPara(id)); setEspera(false); };
  return (
    <Pantalla titulo="Personas" volver="Atrás">
      <Campo titulo="Buscar por nombre o celular" value={busca} onChangeText={setBusca} autoCorrect={false} />
      <View style={{ gap: 8 }}>{lista.map((p) => <View key={p.id} style={{ gap: 12 }}>
        <Ir titulo={p.nombre} sub={`${p.roles.map((r) => (r === 'campesino' && p.finca ? `Finca: ${p.finca}` : ES[r])).join(', ')}${p.fuera ? '. Fuera de la comunidad' : p.nombrado ? '. Falta que acepte ser líder' : ''}${p.celular ? `. ${p.celular}` : '. Sin celular anotado'}`} onPress={() => { setCodigo(undefined); setAbierta(abierta === p.id ? undefined : p.id); }} />
        {abierta === p.id ? <Caja><Contacto celular={p.celular} />
          {!SERVIDOR || (estado.comunidad && esLider(p) && estado.comunidad.fundador !== yo.id) ? null : codigo ? <><T>Que lo escriba ya en su celular nuevo, en «Ya tenía cuenta en otro celular». Sirve por una hora y una sola vez.</T><T t={34} p={800} selectable>{codigo}</T></>
            : <><T>¿Perdió o cambió el celular? Solo si la tienes al frente y sabes quién es:</T><Boton apagado={espera} onPress={() => sacar(p.id)}>Pasar su cuenta a otro celular</Boton></>}
          {esLider(p) || p.nombrado ? (estado.comunidad?.fundador === yo.id ? <Seguro pregunta={`¿${p.nombre} deja de ser líder?`} si="Quitarle el liderazgo" onSi={() => hacer({ tipo: 'nombrar', persona: p.id, si: false })}>Quitarle el liderazgo</Seguro> : null)
            : p.fuera ? null : <Seguro pregunta={`${p.nombre} va a ver los nombres, celulares y pagos de todos. ¿Es de confianza?`} si="Nombrarlo líder" onSi={() => hacer({ tipo: 'nombrar', persona: p.id, si: true })}>Nombrar líder</Seguro>}
          {esLider(p) ? null : p.fuera ? <Boton suave onPress={() => hacer({ tipo: 'sacar', persona: p.id, si: false })}>Dejar que vuelva</Boton>
            : <Seguro pregunta={`${p.nombre} no podrá pedir, vender ni llevar nada nuevo. Lo que ya está andando se termina.`} si="Sacar" onSi={() => hacer({ tipo: 'sacar', persona: p.id, si: true })}>Sacar de la comunidad</Seguro>}</Caja> : null}
      </View>)}</View>
      {lista.length ? null : <T t={18}>No hay nadie con ese nombre.</T>}
    </Pantalla>
  );
}
