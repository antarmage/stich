import * as SecureStore from "expo-secure-store";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import React, { createContext, useContext, useEffect, useState } from "react";

const TOKEN_KEY = "sf_auth_token";
const USER_KEY = "sf_auth_user";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  tenantId: number;
  tenantName?: string | null;
  trialEndsAt?: string | null;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  isLoaded: boolean;
  setAuth: (token: string, user: AuthUser) => Promise<void>;
  clearAuth: () => Promise<void>;
}

const defaultAuthContextValue: AuthContextValue = {
  token: null,
  user: null,
  isLoaded: false,
  setAuth: async () => {},
  clearAuth: async () => {},
};

const AuthContext = createContext<AuthContextValue>(defaultAuthContextValue);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setAuthTokenGetter(() => token);
  }, [token]);

  useEffect(() => {
    async function load() {
      try {
        const [storedToken, storedUser] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(USER_KEY),
        ]);
        if (storedToken) {
          setToken(storedToken);
          setUser(storedUser ? (JSON.parse(storedUser) as AuthUser) : null);
        }
      } catch {
        // ignore
      } finally {
        setIsLoaded(true);
      }
    }
    void load();
  }, []);

  const setAuth = async (newToken: string, newUser: AuthUser) => {
    await SecureStore.setItemAsync(TOKEN_KEY, newToken);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const clearAuth = async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, isLoaded, setAuth, clearAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
