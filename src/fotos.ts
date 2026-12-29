import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { SERVIDOR } from './red.ts';

const enNavegador = new Map<string, string>();
const archivo = (id: string) => new File(Paths.document, `${id}.jpg`);

/** La achica y la vuelve a escribir: pesa menos y no lleva escondida la ubicación de la finca. */
export async function guardarFoto(uri: string, id: string) {
  const chica = await (await ImageManipulator.manipulate(uri).resize({ width: 900 }).renderAsync()).saveAsync({ compress: 0.5, format: SaveFormat.JPEG });
  if (Platform.OS === 'web') enNavegador.set(id, chica.uri);
  else await new File(chica.uri).copy(archivo(id));
}
/** Abre la cámara y guarda la foto con ese id. Si la persona se arrepiente, no pasa nada. */
export async function tomarFoto(id: string): Promise<{ ok?: true; aviso?: string }> {
  try {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return { aviso: 'Falta el permiso de la cámara. Actívalo en los ajustes del celular.' };
    const r = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (r.canceled) return {};
    await guardarFoto(r.assets[0].uri, id);
    return { ok: true };
  } catch { return { aviso: 'No se pudo tomar la foto. Intenta otra vez.' }; }
}
export const verFoto = (id: string) =>
  Platform.OS === 'web' ? enNavegador.get(id) ?? `${SERVIDOR}/foto/${id}` : archivo(id).exists ? archivo(id).uri : `${SERVIDOR}/foto/${id}`;
export function borrarFoto(id: string) { if (Platform.OS === 'web') enNavegador.delete(id); else if (archivo(id).exists) archivo(id).delete(); }
export async function bytesFoto(id: string): Promise<ArrayBuffer | undefined> {
  if (Platform.OS === 'web') { const u = enNavegador.get(id); return u ? (await fetch(u)).arrayBuffer() : undefined; }
  return archivo(id).exists ? archivo(id).arrayBuffer() : undefined;
}
