// firebase.js — connects the website and the CRM to your Firebase project.
//
// The values come from .env (on your computer) — see .env.example.
// They are not secret: Firebase sends them to every visitor's browser.
// What protects your data is firestore.rules.

import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

const env = import.meta.env

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

// False until the VITE_FIREBASE_... values are filled in
export const firebaseReady = Boolean(config.apiKey && config.projectId)

const app = initializeApp(firebaseReady ? config : { apiKey: 'missing', projectId: 'missing-project' })
export const db = getFirestore(app)
export const auth = getAuth(app)

// npm run dev:local → use the local Firebase emulators instead of the real project
if (env.VITE_USE_EMULATORS === 'true') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
}
