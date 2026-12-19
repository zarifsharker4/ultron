import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.zarif.ultron',
  appName: 'Ultron',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#0a0507',
  },
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#0a0507',
  },
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
};

export default config;
