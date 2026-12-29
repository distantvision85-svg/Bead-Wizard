import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.distantvision.beadwizard',
  appName: 'Bead Wizard',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#023c40',
    allowMixedContent: false,
  },
};

export default config;
