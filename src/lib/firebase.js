import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCTMl90VLchju5XmIiw8JIfQ6k9nq4QEZQ",
  authDomain: "react-time-chat-app-5f134.firebaseapp.com",
  projectId: "react-time-chat-app-5f134",
  storageBucket: "react-time-chat-app-5f134.firebasestorage.app",
  messagingSenderId: "701805290616",
  appId: "1:701805290616:web:5870610ee9aa750a63b98d",
  measurementId: "G-5PC5FWSR9M"
};
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)