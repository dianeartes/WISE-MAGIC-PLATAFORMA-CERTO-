import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Use a dedicated named app instance to prevent conflicts with [DEFAULT] apps from other tools
const app = getApps().find(a => a.name === 'precifique-bordado') || 
            initializeApp(firebaseConfig, 'precifique-bordado');

export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);
