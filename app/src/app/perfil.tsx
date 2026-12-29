import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useYo } from '../datos.tsx';
import { Boton, Campo, Pantalla } from '../ui.tsx';

export default function Perfil() {
  const { yo, hacer } = useYo();
  const [nombre, setNombre] = useState(yo?.nombre ?? ''), [finca, setFinca] = useState(yo?.finca ?? ''), [celular, setCelular] = useState(yo?.celular ?? '');
  if (!yo || yo.borrada) return <Redirect href="/" />;
  const falta = !nombre.trim() || (yo.finca && !finca.trim()), igual = nombre === yo.nombre && finca === (yo.finca ?? '') && celular === yo.celular;
  const guardar = async () => { if (await hacer({ tipo: 'perfil', nombre, celular, ...(yo.finca && { finca }) })) router.back(); };
  return (
    <Pantalla titulo="Editar perfil" volver="Atrás" pie={<Boton apagado={!!falta || igual} onPress={guardar}>Guardar</Boton>}>
      {/* Quien nació como finca tiene el nombre de la finca en `nombre`. */}
      <Campo titulo={yo.roles.includes('campesino') && !yo.finca ? 'Nombre de la finca' : 'Tu nombre'} value={nombre} onChangeText={setNombre} maxLength={40} />
      {yo.finca ? <Campo titulo="Nombre de la finca" value={finca} onChangeText={setFinca} maxLength={40} /> : null}
      <Campo titulo="Celular, si quieres" value={celular} onChangeText={setCelular} keyboardType="phone-pad" maxLength={15} placeholder="300 000 0000" />
    </Pantalla>
  );
}
