import { router } from 'expo-router';
import { useState } from 'react';
import { useDatos } from '../datos.tsx';
import { Boton, Campo, Pantalla, T } from '../ui.tsx';

export default function Recuperar() {
  const { recuperar } = useDatos();
  const [codigo, setCodigo] = useState(''), [espera, setEspera] = useState(false);
  const abrir = async () => { setEspera(true); if (await recuperar(codigo)) router.replace('/'); else setEspera(false); };
  return (
    <Pantalla titulo="Abre tu cuenta en este celular" volver="Atrás" pie={<Boton apagado={codigo.trim().length !== 8 || espera} onPress={abrir}>Abrir mi cuenta</Boton>}>
      <T t={18}>Busca a un líder de tu comunidad. En persona te da un código que sirve por una hora.</T>
      <Campo titulo="Código del líder" value={codigo} onChangeText={setCodigo} autoCapitalize="characters" autoCorrect={false} maxLength={10} />
      <T>En el celular viejo la cuenta deja de funcionar.</T>
    </Pantalla>
  );
}
