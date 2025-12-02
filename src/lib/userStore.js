import { doc, getDoc, setDoc } from "firebase/firestore";
import { create } from "zustand";
import { auth, db } from "./firebase";

export const useUserStore = create((set, get) => ({
  currentUser: null,
  isLoading: true,

  setUserInfo: (userInfo) => {
    console.log("setUserInfo called with:", userInfo);
    set({ currentUser: userInfo, isLoading: false });
  },

  fetchUserInfo: async (uid) => {
    console.log("fetchUserInfo called with uid:", uid);

    if (!uid) {
      console.log("No UID provided, logging out");
      set({ currentUser: null, isLoading: false });
      localStorage.removeItem("userToken");
      return;
    }

    try {
      set({ isLoading: true });

      const docRef = doc(db, "users", uid);
      const docSnap = await getDoc(docRef);

      console.log("Firestore document exists:", docSnap.exists());

      if (docSnap.exists()) {
        const userData = { ...docSnap.data(), id: uid };
        console.log("User data fetched:", userData);

        set({ currentUser: userData, isLoading: false });
        localStorage.setItem("userToken", uid);
        console.log("User successfully logged in!");

      } else {
        console.log("No user document found, creating one...");

        // Create a fallback user document
        const fallbackUser = {
          id: uid,
          email: auth.currentUser?.email || "user@example.com",
          username: auth.currentUser?.email?.split('@')[0] || 'User',
          avatar: './avatar.png',
          blocked: []
        };

        try {
          await setDoc(doc(db, "users", uid), fallbackUser);
          await setDoc(doc(db, "userchats", uid), { chats: [] });

          set({ currentUser: fallbackUser, isLoading: false });
          localStorage.setItem("userToken", uid);
          console.log("Created user document and logged in!");

        } catch (createErr) {
          console.error("Failed to create user document:", createErr);
          set({ currentUser: null, isLoading: false });
          localStorage.removeItem("userToken");
        }
      }
    } catch (err) {
      console.error("Error fetching user info:", err);
      set({ currentUser: null, isLoading: false });
      localStorage.removeItem("userToken");
    }
  },

  logout: async () => {
    set({ currentUser: null, isLoading: false });
    localStorage.removeItem("userToken");
  },
}));
