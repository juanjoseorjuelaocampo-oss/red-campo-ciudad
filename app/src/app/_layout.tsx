import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { Datos } from '../datos.tsx';

export default function Raiz() {
  const [letra, sinLetra] = useFonts({ Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold });
  if (!letra && !sinLetra) return null;
  return (
    <Datos cargando={(error) => <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}><Text style={{ fontSize: 18 }}>{error ? `No se pudo abrir lo guardado en el celular. ${error}` : 'Abriendo…'}</Text></View>}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#fff' } }} />
    </Datos>
  );
}
