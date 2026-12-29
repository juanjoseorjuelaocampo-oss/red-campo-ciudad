import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { quienEs } from './google.ts';

test('solo entra un permiso firmado por Google, para esta app y sin vencer', async () => {
  const buena = await generateKeyPair('RS256'), otra = await generateKeyPair('RS256');
  const llaves = createLocalJWKSet({ keys: [{ ...await exportJWK(buena.publicKey), alg: 'RS256' }] });
  const permiso = ({ iss = 'https://accounts.google.com', aud = 'app', vence = '1h', con = buena.privateKey } = {}) =>
    new SignJWT({}).setProtectedHeader({ alg: 'RS256' }).setSubject('123').setIssuer(iss).setAudience(aud).setExpirationTime(vence).sign(con);
  assert.equal(await quienEs(await permiso(), 'app', llaves), '123');
  for (const malo of [{ iss: 'https://otro.com' }, { aud: 'otra-app' }, { vence: '-1h' }, { con: otra.privateKey }]) await assert.rejects(quienEs(await permiso(malo), 'app', llaves), JSON.stringify(Object.keys(malo)));
  await assert.rejects(quienEs('nada', 'app', llaves));
});
