import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../lib/apiClient';
import { auth, googleProvider } from '../lib/firebase';
import type { UserProfile } from '../types/domain';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  syncError: string | null;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este endereço de email já possui uma conta registada.';
    case 'auth/invalid-email':
      return 'O endereço de email introduzido não é válido.';
    case 'auth/weak-password':
      return 'A palavra-passe deve ter pelo menos 6 caracteres.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email ou palavra-passe incorretos.';
    case 'auth/too-many-requests':
      return 'Demasiadas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
    case 'auth/popup-closed-by-user':
      return 'A janela de autenticação Google foi fechada antes da conclusão.';
    case 'auth/operation-not-allowed':
      return 'O método Email/Palavra-passe ainda não foi ativado na Consola Firebase deste projeto (Authentication > Sign-in method). Pode ativá-lo na consola ou entrar com Google.';
    default:
      return error instanceof Error ? error.message : 'Ocorreu um erro na autenticação.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const syncServerProfile = useCallback(async (user: User, fullName?: string): Promise<UserProfile> => {
    const token = await user.getIdToken();
    const res = await fetch('/api/auth/sync-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(fullName ? { fullName } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.profile) {
      throw new Error(data.error || 'Não foi possível carregar o perfil da conta.');
    }
    setProfile(data.profile as UserProfile);
    setSyncError(null);
    return data.profile as UserProfile;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setSyncError(null);
        setAuthReady(true);
        return;
      }
      try {
        await syncServerProfile(user);
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Erro ao sincronizar conta.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [syncServerProfile]);

  const loginWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return await syncServerProfile(cred.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const registerWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<UserProfile> => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      await sendEmailVerification(cred.user).catch(() => undefined);
      return await syncServerProfile(cred.user, fullName.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const loginWithGoogle = async (): Promise<UserProfile> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return await syncServerProfile(cred.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const sendResetEmail = async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const resendVerificationEmail = async (): Promise<void> => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const refreshProfile = async (): Promise<UserProfile | null> => {
    if (!auth.currentUser) return null;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setFirebaseUser(auth.currentUser);
    return await syncServerProfile(auth.currentUser);
  };

  const logout = async (): Promise<void> => {
    await signOut(auth);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        syncError,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        sendResetEmail,
        resendVerificationEmail,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
