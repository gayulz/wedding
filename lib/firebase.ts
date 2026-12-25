import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { isDemo } from '../config/demo-info';
import { setting } from './settings.mjs';

const config = {
  apiKey: setting(import.meta.env.VITE_FIREBASE_API_KEY),
  projectId: setting(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  appId: setting(import.meta.env.VITE_FIREBASE_APP_ID),
  authDomain: setting(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN)
};
const app = !isDemo && Object.values(config).every(Boolean) ? initializeApp(config) : null;
export const db = app ? getFirestore(app) : null;
export const auth = app ? getAuth(app) : null;
export const setupMessage = '사이트 설정을 마친 뒤 이용할 수 있습니다.';
