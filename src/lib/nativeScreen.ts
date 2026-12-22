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

export async function accessibilityEnabled(): Promise<boolean> {
  const res = await nativeScreenCall('accessibilityEnabled');
  return res?.enabled === true;
}

export async function tapText(text: string, dryRun = false): Promise<boolean> {
  const res = await nativeScreenCall('tapText', { text, dryRun });
  return res?.ok === true;
}

export async function tapAt(x: number, y: number): Promise<boolean> {
  const res = await nativeScreenCall('tapAt', { x, y });
  return res?.ok === true;
}

export async function swipe(x1: number, y1: number, x2: number, y2: number, duration = 300): Promise<boolean> {
  const res = await nativeScreenCall('swipe', { x1, y1, x2, y2, duration });
  return res?.ok === true;
}

export async function pressBack(): Promise<boolean> {
  const res = await nativeScreenCall('pressBack');
  return res?.ok === true;
}

export async function pressHome(): Promise<boolean> {
  const res = await nativeScreenCall('pressHome');
  return res?.ok === true;
}

export async function typeText(text: string): Promise<boolean> {
  const res = await nativeScreenCall('typeText', { text });
  return res?.ok === true;
}

export async function openApp(packageName: string): Promise<boolean> {
  const res = await nativeScreenCall('openApp', { package: packageName });
  return res?.ok === true;
}

export async function startWidget(text = 'Ultron is ready'): Promise<void> {
  await nativeScreenCall('startWidget', { text });
}

export async function stopWidget(): Promise<void> {
  await nativeScreenCall('stopWidget');
}

export async function updateWidget(text: string): Promise<void> {
  await nativeScreenCall('updateWidget', { text });
}

export async function canDrawOverlays(): Promise<boolean> {
  const res = await nativeScreenCall('canDrawOverlays');
  return res?.ok === true;
}

export async function openOverlaySettings(): Promise<void> {
  await nativeScreenCall('openOverlaySettings');
}
