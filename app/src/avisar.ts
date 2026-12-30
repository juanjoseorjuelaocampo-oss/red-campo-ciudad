// Los recordatorios los pone el propio celular: no hay que pagar ni tener internet.
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as SQLite from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import * as TaskManager from 'expo-task-manager';
import { AppState } from 'react-native';
import { avisoDeViaje, esNuevo, type Recordatorio } from './recordatorios.ts';
import { hoy } from './reglas.ts';
import { SERVIDOR, leerLlave, sincronizar, usarComunidad, type Cuenta, type Viene } from './red.ts';

const CANAL = 'viajes';
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

let antes = '', cola: Promise<unknown> = Promise.resolve();
/** Deja listo el canal y dice si se puede avisar. Con la app cerrada no se puede pedir permiso. */
async function puede() {
  await Notifications.setNotificationChannelAsync(CANAL, { name: 'Tus viajes y pedidos', importance: Notifications.AndroidImportance.HIGH });
  const p = await Notifications.getPermissionsAsync();
  return p.granted || (p.canAskAgain && AppState.currentState === 'active' && (await Notifications.requestPermissionsAsync()).granted);
}
/** Cambia todos los recordatorios por estos. Pide permiso solo cuando ya hay algo que recordar. */
export function programar(lista: Recordatorio[]) {
  const esta = JSON.stringify(lista);
  if (esta === antes) return;
  antes = esta;
  cola = cola.then(async () => {
    if (esta !== antes) return;
    if (lista.length && !(await puede())) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { ts, texto } of lista) await Notifications.scheduleNotificationAsync({ content: { title: 'Red Campo-Ciudad', body: texto }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: ts, channelId: CANAL } });
  }).catch(() => { antes = ''; }); // Sin recordatorios la app sigue igual; se intenta en el próximo cambio.
}

let turno: Promise<unknown> = Promise.resolve();
/** Avisa por dónde viene lo que se espera. Uno por viaje: el nuevo reemplaza al anterior. */
export const avisarViaje = (viene: Record<string, Viene>) => (turno = turno.then(async () => {
  for (const [salida, v] of Object.entries(viene)) {
    const a = avisoDeViaje(v), clave = `avisado:${salida}`;
    // Una posición vieja no dice que ya viene.
    if (!a || Date.now() - v.ts > 15 * 60000 || !esNuevo(a.paso, await Storage.getItem(clave)) || !(await puede())) continue;
    await Notifications.scheduleNotificationAsync({ identifier: `viaje:${salida}`, content: { title: 'Red Campo-Ciudad', body: a.texto }, trigger: { channelId: CANAL } });
    await Storage.setItem(clave, a.paso);
  }
}).catch(() => {}));

const REVISAR = 'por-donde-viene', ESPERO = 'espero';
// Con la app cerrada, Android deja mirar más o menos cada 15 minutos. Solo pregunta: no guarda ni manda nada.
TaskManager.defineTask(REVISAR, async () => {
  try {
    const dias: string[] = JSON.parse((await Storage.getItem(ESPERO)) ?? '[]');
    if (!SERVIDOR || !dias.some((d) => d === hoy(Date.now()) || d === hoy(Date.now() - 86400000))) return BackgroundTask.BackgroundTaskResult.Success;
    const db = await SQLite.openDatabaseAsync('campo.db'), cuentas: Cuenta[] = [];
    for (const { id } of await db.getAllAsync<{ id: string }>('SELECT id FROM mias')) { const llave = await leerLlave(id); if (llave) cuentas.push({ id, llave }); }
    const version = (await db.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'version'`))?.v;
    const comunidad = (await db.getFirstAsync<{ v: string }>(`SELECT v FROM ajustes WHERE k = 'comunidad'`))?.v;
    // Con la app cerrada, nadie más ha dicho a cuál se le pregunta.
    if (comunidad) usarComunidad(JSON.parse(comunidad).id);
    if (cuentas.length) await avisarViaje((await sincronizar(cuentas, [], version)).viene ?? {});
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});

/** Deja anotado qué días se espera algo. Sin nada que esperar, el celular no se despierta. */
export const esperar = (dias: string[]) => (turno = turno.then(async () => {
  await Storage.setItem(ESPERO, JSON.stringify(dias));
  const ya = await TaskManager.isTaskRegisteredAsync(REVISAR);
  if (dias.length && !ya) await BackgroundTask.registerTaskAsync(REVISAR, { minimumInterval: 15 });
  if (!dias.length && ya) await BackgroundTask.unregisterTaskAsync(REVISAR);
}).catch(() => {}));
