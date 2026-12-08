import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Use a dedicated named app instance to prevent conflicts with [DEFAULT] apps from other tools
const app = getApps().find(a => a.name === 'precifique-bordado') || 
            initializeApp(firebaseConfig, 'precifique-bordado');

export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);

/**
 * Chave do backup local de orçamentos (localStorage), separada por usuário
 * do Firebase: cada conta vê só os próprios orçamentos salvos no navegador.
 * Sem login, usa a chave de antes (os dados de convidado ficam no navegador,
 * como antes, e não somem). No Firestore os orçamentos já são separados por
 * usuário (userId) e as regras só deixam cada um ler os seus.
 */
export function localQuotesKey(uid?: string | null): string {
  return uid ? `precifique_bordado_quotes_${uid}` : 'precifique_bordado_quotes';
}
