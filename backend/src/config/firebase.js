const { initializeApp, cert } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');

const requiredEnvironmentVariables = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY'
];
const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
  name => !process.env[name]?.trim()
);

if (missingEnvironmentVariables.length > 0) {
  throw new Error(
    `Firebase Admin configuration is missing required environment variable(s): ${missingEnvironmentVariables.join(', ')}`
  );
}

const firebaseApp = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
  })
});

const messaging = getMessaging(firebaseApp);

console.log('Firebase Admin initialized successfully');

module.exports = {
  firebaseApp,
  messaging
};