/** Talks to the Android screen bridge when Ultron runs inside Capacitor. */

export function isNativeApp(): boolean {
  const cap = (window as any)?.Capacitor;
  return !!cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform();
}

export async function nativeScreenCall(method: string, args: Record<string, any> = {}): Promise<any> {
  const cap = (window as any)?.Capacitor;
  const plugin = cap?.Plugins?.UltronScreen;
  if (!plugin || typeof plugin[method] !== 'function') {
    throw new Error('Screen tools are available in the Android app only.');
  }
  return plugin[method](args);
}

export async function openAccessibilitySettings(): Promise<void> {
  await nativeScreenCall('openAccessibilitySettings');
}

export async function getScreenSnapshot(): Promise<string> {
  const res = await nativeScreenCall('getScreenSnapshot');
  return String(res?.snapshot || res?.text || 'No screen data.');
}