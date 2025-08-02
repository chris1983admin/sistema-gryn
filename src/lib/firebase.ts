
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "agua-gryn-control",
  appId: "1:419343516766:web:7d2e77b42c82d7a6b1e0cf",
  storageBucket: "agua-gryn-control.appspot.com",
  apiKey: "AIzaSyD5HA_x_Ttx6N74Ni4QNGj2IvUEeonUBks",
  authDomain: "agua-gryn-control.firebaseapp.com",
  messagingSenderId: "419343516766"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
