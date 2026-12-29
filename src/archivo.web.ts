// En el navegador: se descarga y se escoge con el selector de archivos.
import * as DocumentPicker from 'expo-document-picker';
import { MAX_PAQUETE } from './paquete.ts';

export async function mandarArchivo(texto: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
  Object.assign(document.createElement('a'), { href: url, download: 'datos-para-un-vecino.txt' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** undefined si no escogió ninguno. */
export async function abrirArchivo(): Promise<string | undefined> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', base64: false });
  const f = r.canceled ? undefined : r.assets[0].file;
  if (!f) return;
  if (f.size > MAX_PAQUETE) throw new Error('Ese archivo es demasiado grande.');
  return f.text();
}
