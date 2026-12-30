import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Bienvenida } from '../bienvenida.tsx';
import { Datos } from '../datos.tsx';
import { Boton, C, T } from '../ui.tsx';

export default function Raiz() {
  const [letra, sinLetra] = useFonts({ Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold });
  const [vez, setVez] = useState(0);
  const [visto, setVisto] = useState<boolean>();
  // Si no se puede leer, se sigue sin la bienvenida: Datos es quien avisa que algo falla.
  useEffect(() => { Storage.getItem('bienvenida').then((x) => setVisto(!!x), () => setVisto(true)); }, []);
  if ((!letra && !sinLetra) || visto === undefined) return null;
  if (!visto) return <Bienvenida onListo={() => { setVisto(true); Storage.setItem('bienvenida', '1').catch(() => {}); }} />;
  return (
    <GestureHandlerRootView><Datos key={vez} cargando={(error) => <View style={{ flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: C.blanco }}><T t={18}>{error ? `No se pudo abrir lo guardado en el celular. ${error}` : 'Abriendo…'}</T>{error ? <Boton onPress={() => setVez(vez + 1)}>Intentar otra vez</Boton> : null}</View>}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.blanco } }} />
    </Datos></GestureHandlerRootView>
  );
}
