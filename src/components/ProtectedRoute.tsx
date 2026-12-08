import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { ReactNode } from 'react';

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#070B14] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#1769FF] border-t-transparent animate-spin" />
        <p className="text-sm text-[#94A3B8]">A validar sessão...</p>
      </div>
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { authReady, firebaseUser, profile, syncError } = useAuth();
  const location = useLocation();

  if (!authReady) return <LoadingScreen />;
  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (!profile && !syncError) return <LoadingScreen />;

  if (syncError) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-6">
        <div className="orion-card rounded-xl p-6 max-w-md w-full space-y-3">
          <h2 className="text-lg font-semibold text-white">Erro ao carregar conta</h2>
          <p className="text-sm text-[#EF4444]">{syncError}</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { authReady, firebaseUser, profile } = useAuth();
  const location = useLocation();

  if (!authReady) return <LoadingScreen />;
  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (!profile) return <LoadingScreen />;
  if (profile.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
