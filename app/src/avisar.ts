// Los recordatorios los pone el propio celular: no hay que pagar ni tener internet.
import * as Notifications from 'expo-notifications';
import type { Recordatorio } from './recordatorios.ts';

const CANAL = 'viajes';
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

let antes = '', cola: Promise<unknown> = Promise.resolve();
/** Cambia todos los recordatorios por estos. Pide permiso solo cuando ya hay algo que recordar. */
export function programar(lista: Recordatorio[]) {
  const esta = JSON.stringify(lista);
  if (esta === antes) return;
  antes = esta;
  cola = cola.then(async () => {
    if (esta !== antes) return;
    if (lista.length) {
      await Notifications.setNotificationChannelAsync(CANAL, { name: 'Tus viajes y pedidos', importance: Notifications.AndroidImportance.HIGH });
      const p = await Notifications.getPermissionsAsync();
      if (!p.granted && !(p.canAskAgain && (await Notifications.requestPermissionsAsync()).granted)) return;
    }
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { ts, texto } of lista) await Notifications.scheduleNotificationAsync({ content: { title: 'Red Campo-Ciudad', body: texto }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: ts, channelId: CANAL } });
  }).catch(() => { antes = ''; }); // Sin recordatorios la app sigue igual; se intenta en el próximo cambio.
}
