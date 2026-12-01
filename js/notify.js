// Notificaciones locales de MigBuddy (sin servidor).
// Solo pueden mostrarse mientras la app está abierta o recién minimizada.
// En iPhone requieren iOS 16.4+ y la app instalada en la pantalla de inicio.

export function notifySupport() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

// Debe llamarse dentro de un toque del usuario (iOS lo exige).
export async function askPermission() {
  if (notifySupport() !== 'default') return notifySupport();
  try { return await Notification.requestPermission(); } catch { return notifySupport(); }
}

export async function showNotification(title, { body, url, tag }) {
  if (notifySupport() !== 'granted') return false;
  const opts = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url }, requireInteraction: true };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, opts); return true; }
    new Notification(title, opts);
    return true;
  } catch (e) {
    console.warn('No se pudo mostrar la notificación', e);
    return false;
  }
}
