import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useYo } from '../datos.tsx';
import { Boton, Dias, Pantalla } from '../ui.tsx';

export default function Entrego() {
  const { yo, hacer } = useYo();
  const [dias, setDias] = useState((yo?.dias ?? [0, 1, 2, 3, 4, 5, 6]).map(String));
  if (yo?.rol !== 'campesino') return <Redirect href="/" />;
  const guardar = async () => { if (await hacer({ tipo: 'dias', dias: dias.map(Number) })) router.back(); };
  return (
    <Pantalla titulo="¿Qué días entregas?" volver="Atrás" pie={<Boton apagado={!dias.length} onPress={guardar}>Listo</Boton>}>
      <Dias varios opciones={[1, 2, 3, 4, 5, 6, 0].map((dia) => ({ v: String(dia), dia }))} valor={dias} onCambio={(d) => setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d])} />
    </Pantalla>
  );
}
