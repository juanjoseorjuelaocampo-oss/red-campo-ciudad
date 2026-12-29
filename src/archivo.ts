// Lo mismo que se pasa de cerca, pero en un archivo: por WhatsApp o por «compartir de cerca» del celular.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { MAX_PAQUETE } from './paquete.ts';

export async function mandarArchivo(texto: string): Promise<void> {
  const f = new File(Paths.cache, 'datos-para-un-vecino.txt');
  f.create({ overwrite: true });
  await f.write(texto);
  // No se borra: Bluetooth y otras lo leen después de volver aquí. Va cerrado y el próximo envío lo reemplaza.
  await Sharing.shareAsync(f.uri, { mimeType: 'text/plain', dialogTitle: 'Mandar en un archivo' });
}

/** undefined si no escogió ninguno. */
export async function abrirArchivo(): Promise<string | undefined> {
  // Cualquier tipo: WhatsApp a veces le cambia el tipo al archivo.
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (r.canceled) return;
  const f = new File(r.assets[0].uri);
  try {
    if (f.size > MAX_PAQUETE) throw new Error('Ese archivo es demasiado grande.');
    return await f.text();
  } finally { f.delete(); } // es la copia que dejó el selector, no el original
}
