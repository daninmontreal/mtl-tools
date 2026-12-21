import type { CapacitorConfig } from '@capacitor/cli';

// Step 1: the app shell loads the live website directly.
// A later step can bundle the site locally into www/ instead.
const config: CapacitorConfig = {
  appId: 'com.daninmontreal.mtltools',
  appName: 'MTL Tools',
  webDir: 'www',
  server: {
    url: 'https://daninmontreal.github.io/mtl-tools/',
    cleartext: false,
    // Local fallback page (www/index.html) shown if the site can't load.
    errorPath: 'index.html',
    // Keep the site's external service links inside the app instead of
    // bouncing out to Safari.
    allowNavigation: [
      'activitymessenger.com',
      '*.activitymessenger.com',
      'appointmentaccess.telushealth.com',
      'www.rvsq.gouv.qc.ca',
      'www.youtube.com',
      'gaa.qc.ca',
      'mathkangaroo.ca',
      'lamagiedesmaths.ulaval.ca',
      'cms.math.ca',
      'outreach.phas.ubc.ca',
      'uwaterloo.ca',
    ],
  },
  ios: {
    backgroundColor: '#0b1220',
  },
};

export default config;
