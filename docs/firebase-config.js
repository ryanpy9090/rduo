// Firebase web config — Rduo
// Project: rduo-qa8k2m2v (fresh "Rduo" project, not rmeet)
// Web app: Rduo (1:877391978283:web:42a34878bcb56cd820af6e)
// apiKey is public-by-design (client-side config).
export const firebaseConfig = {
  apiKey: 'AIzaSyC03L3NiOviuJ6MaRelwmrO1WTMUdgQ_EU',
  authDomain: 'rduo-qa8k2m2v.firebaseapp.com',
  projectId: 'rduo-qa8k2m2v',
  storageBucket: 'rduo-qa8k2m2v.firebasestorage.app',
  messagingSenderId: '877391978283',
  appId: '1:877391978283:web:42a34878bcb56cd820af6e',
  projectNumber: '877391978283',
  version: '2',
};

export function isFirebaseConfigured() {
  return !!(firebaseConfig.apiKey && !firebaseConfig.apiKey.includes('YOUR_') && firebaseConfig.apiKey.length === 39);
}
