
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback
} from "react";

import { onAuthStateChanged, signOut } from "firebase/auth";

import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "./firebase";

// Keep this temporarily for the remaining backend features.
// We will migrate these API calls in the next phase.

export async function api(path, { method = "GET", body } = {}) {
  try {
    const r = await fetch("/api" + path, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });

    if (!r.ok) {
      throw new Error(
        `Backend error ${r.status}: ${path}`
      );
    }

    return await r.json();

  } catch (error) {
    console.error("API Error:", error);

    throw new Error(
      `Cannot connect to the old backend (${path}). Your Express API is not running or is unavailable on this hosting service.`
    );
  }
}


const Ctx = createContext(null);

export const useAuth = () => useContext(Ctx);

export async function loadFirebaseUser(firebaseUser) {
  if (!firebaseUser) return null;

  const userRef = doc(db, "users", firebaseUser.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) return null;

  const userData = userSnap.data();

  let tenant = null;

  if (userData.tenantId) {
    const tenantRef = doc(db, "tenants", userData.tenantId);
    const tenantSnap = await getDoc(tenantRef);

    if (tenantSnap.exists()) {
      tenant = {
        id: tenantSnap.id,
        ...tenantSnap.data()
      };
    }
  }

  return {
    user: {
      id: firebaseUser.uid,
      name: userData.name || firebaseUser.displayName || "",
      email: firebaseUser.email,
      role: userData.role
    },
    tenant
  };
}

export function AuthProvider({ children }) {
  const [me, setMe] = useState(undefined);

  const load = useCallback(async () => {
    const result = await loadFirebaseUser(auth.currentUser);
    setMe(result);
    return result;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        try {
          const result = await loadFirebaseUser(firebaseUser);
          setMe(result);
        } catch (error) {
          console.error("Firebase profile error:", error);
          setMe(null);
        }
      }
    );

    return unsubscribe;
  }, []);

  async function logout() {
    await signOut(auth);
    setMe(null);
  }

  return (
    <Ctx.Provider value={{ me, setMe, load, logout }}>
      {children}
    </Ctx.Provider>
  );
}

// Retained for pages that still use the old Express API.
// These pages must be migrated before the backend can be removed.
export function useApi(path) {
  const [s, set] = useState({
    data: null,
    loading: true,
    error: null
  });

  const load = useCallback(() => {
    return api(path)
      .then(data =>
        set({ data, loading: false, error: null })
      )
      .catch(e =>
        set({ data: null, loading: false, error: e.message })
      );
  }, [path]);

  useEffect(() => {
    set(x => ({ ...x, loading: true }));
    load();
  }, [load]);

  return { ...s, reload: load };
}
