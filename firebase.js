
import { initializeApp } from "firebase/app";

import {
  getAuth,
  GoogleAuthProvider
} from "firebase/auth";

import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyByibTAdk_hps0xry7NZY3cdj6vYvv1CUo",
  authDomain: "billmeter-34bcc.firebaseapp.com",
  projectId: "billmeter-34bcc",
  storageBucket: "billmeter-34bcc.firebasestorage.app",
  messagingSenderId: "274191944620",
  appId: "1:274191944620:web:ceda1a6d5def9dec20c809"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account"
});
