// Abrir y cerrar los sobres que llevan los vecinos: AES-256-GCM con WebCrypto. caja = base64 de iv (12) + cifrado + sello (16).
const bytes = (t: string) => new TextEncoder().encode(t);
const clave = async (texto: string) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', bytes(texto)), 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Lanza si la caja no es de esa clave, o si la tocaron a ella o a su sello. */
export async function abrir(texto: string, sello: string, caja: string) {
  const b = Uint8Array.from(atob(caja), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: bytes(sello) }, await clave(texto), b.subarray(12)));
}

export async function cerrar(texto: string, sello: string, claro: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(sello) }, await clave(texto), bytes(claro)));
  let s = '';
  for (const b of [iv, cifrado]) for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
}
