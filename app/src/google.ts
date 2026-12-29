import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { SERVIDOR } from './red.ts';

const CLIENTE = process.env.EXPO_PUBLIC_GOOGLE ?? '';
/** Sin servidor o sin el número de cliente de Google no hay con qué revisar la cuenta: el botón no sale. */
export const HAY_GOOGLE = !!SERVIDOR && !!CLIENTE;
if (HAY_GOOGLE) GoogleSignin.configure({ webClientId: CLIENTE });

/** Pide escoger una cuenta. Sin respuesta si la persona se arrepiente. */
export async function pedirGoogle(): Promise<{ permiso: string; nombre: string } | undefined> {
  await GoogleSignin.hasPlayServices();
  // Un celular lo usan varias personas: siempre se pregunta cuál cuenta.
  await GoogleSignin.signOut();
  const r = await GoogleSignin.signIn();
  if (!isSuccessResponse(r)) return;
  if (!r.data.idToken) throw new Error('Google no mandó el permiso.');
  return { permiso: r.data.idToken, nombre: r.data.user.name ?? '' };
}
