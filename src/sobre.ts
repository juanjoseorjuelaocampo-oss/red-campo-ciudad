// Cierra y abre lo que viaja en el celular de un vecino. La forma está explicada en paquete.ts.
import { AESEncryptionKey, AESSealedData, CryptoDigestAlgorithm, aesDecryptAsync, aesEncryptAsync, digestStringAsync } from 'expo-crypto';
import { textoClave } from './paquete.ts';

const utf8 = (t: string) => new TextEncoder().encode(t);
const sha = (t: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, t);
const clave = async (llave: string) => AESEncryptionKey.import(await sha(textoClave(await sha(llave))), 'hex');

export const cerrar = async (llave: string, texto: string, sellado: string): Promise<string> =>
  (await aesEncryptAsync(utf8(texto), await clave(llave), { additionalData: utf8(sellado) })).combined('base64');
/** Falla si la caja, la llave o el sello no son los mismos. */
export const abrir = async (llave: string, caja: string, sellado: string) =>
  new TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(caja), await clave(llave), { additionalData: utf8(sellado) }));
