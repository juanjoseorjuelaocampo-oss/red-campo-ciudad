import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

const DE_GOOGLE = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** El número fijo de esa cuenta de Google. Lanza error si el permiso no lo firmó Google, no es para esta app o ya venció. */
export async function quienEs(permiso: string, cliente: string, llaves: JWTVerifyGetKey = DE_GOOGLE): Promise<string> {
  const { payload } = await jwtVerify(permiso, llaves, { audience: cliente, issuer: ['https://accounts.google.com', 'accounts.google.com'], algorithms: ['RS256'], requiredClaims: ['exp', 'sub'] });
  return payload.sub!;
}
