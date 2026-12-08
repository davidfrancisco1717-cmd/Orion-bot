import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { useAuth } from '../contexts/AuthContext';

function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#070B14] text-white flex flex-col">
      <header className="h-16 px-6 lg:px-10 border-b border-slate-400/15 flex items-center justify-between">
        <Link to="/" className="focus-visible:outline-none">
          <BrandMark />
        </Link>
        <div className="flex items-center gap-6 text-sm">
          <Link to="/plans" className="text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap">
            Planos
          </Link>
          <Link to="/" className="text-[#94A3B8] hover:text-white transition-colors whitespace-nowrap">
            Início
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 orion-ambient-glow">
        <div className="w-full max-w-md orion-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
            <p className="text-sm text-[#94A3B8]">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { firebaseUser, profile, loginWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (firebaseUser && profile) {
    return <Navigate to={profile.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Preencha o email e a palavra-passe.');
      return;
    }
    setSubmitting(true);
    try {
      const synced = await loginWithEmail(email, password);
      navigate(synced.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar sessão.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const synced = await loginWithGoogle();
      navigate(synced.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar com Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Entrar na sua conta"
      subtitle="Aceda ao seu painel de assinaturas e gestão de acesso ao Orion Trader Bot."
    >
      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-sm font-medium text-white">
            Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com"
              className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-sm font-medium text-white">
              Palavra-passe
            </label>
            <Link to="/forgot-password" className="text-xs text-[#00A8FF] hover:underline">
              Recuperar acesso
            </Link>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{submitting ? 'A autenticar...' : 'Entrar'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-400/15" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="px-3 bg-[#101827] text-[#94A3B8]">ou</span>
        </div>
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={handleGoogle}
        className="w-full h-11 rounded-lg bg-white/5 hover:bg-white/10 border border-slate-400/20 text-white text-sm font-medium transition-colors cursor-pointer"
      >
        Continuar com Google
      </button>

      <p className="text-center text-sm text-[#94A3B8]">
        Ainda não tem conta?{' '}
        <Link to="/register" className="text-[#00A8FF] font-medium hover:underline">
          Criar conta
        </Link>
      </p>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { firebaseUser, profile, registerWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (firebaseUser && profile) {
    return <Navigate to={profile.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Introduza o seu nome completo (mínimo 2 caracteres).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Introduza um endereço de email válido.');
      return;
    }
    if (password.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('A confirmação da palavra-passe não coincide.');
      return;
    }
    if (!acceptTerms) {
      setError('É obrigatório aceitar os Termos de Utilização para criar conta.');
      return;
    }

    setSubmitting(true);
    try {
      const synced = await registerWithEmail(fullName, email, password);
      navigate(synced.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    if (!acceptTerms) {
      setError('Aceite os Termos de Utilização antes de continuar.');
      return;
    }
    setSubmitting(true);
    try {
      const synced = await loginWithGoogle();
      navigate(synced.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registar com Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Criar conta ORION ACCESS"
      subtitle="Registe a sua conta pessoal para escolher um plano e gerir a sua assinatura."
    >
      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="block text-sm font-medium text-white">
            Nome completo
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="O seu nome completo"
              className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="block text-sm font-medium text-white">
            Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com"
              className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-sm font-medium text-white">
              Palavra-passe
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-white">
              Confirmar palavra-passe
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a palavra-passe"
              className="w-full h-11 px-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#94A3B8] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            className="mt-0.5 rounded border-slate-500 bg-[#070B14] text-[#1769FF] focus:ring-[#1769FF]"
          />
          <span>
            Aceito os Termos de Utilização e compreendo que a ORION ACCESS gere exclusivamente a minha assinatura de acesso e não solicita credenciais da Broker QX.
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{submitting ? 'A criar conta...' : 'Criar conta'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-400/15" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="px-3 bg-[#101827] text-[#94A3B8]">ou</span>
        </div>
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={handleGoogle}
        className="w-full h-11 rounded-lg bg-white/5 hover:bg-white/10 border border-slate-400/20 text-white text-sm font-medium transition-colors cursor-pointer"
      >
        Criar conta com Google
      </button>

      <p className="text-center text-sm text-[#94A3B8]">
        Já tem conta?{' '}
        <Link to="/login" className="text-[#00A8FF] font-medium hover:underline">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const { sendResetEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Introduza o email associado à sua conta.');
      return;
    }
    setSubmitting(true);
    try {
      await sendResetEmail(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar email de recuperação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Recuperar palavra-passe"
      subtitle="Enviaremos uma ligação segura para redefinir a sua palavra-passe."
    >
      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {sent ? (
        <div className="p-4 rounded-xl bg-[#16C784]/10 border border-[#16C784]/30 space-y-2">
          <div className="flex items-center gap-2 text-[#16C784] font-medium text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Email de recuperação enviado</span>
          </div>
          <p className="text-sm text-[#94A3B8]">
            Verifique a caixa de entrada (e spam) de <strong className="text-white">{email}</strong> para definir uma nova palavra-passe.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-sm font-medium text-white">
              Email da conta
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@exemplo.com"
                className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#070B14] border border-slate-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#1769FF] hover:bg-[#00A8FF] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'A enviar...' : 'Enviar instruções de recuperação'}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-[#94A3B8]">
        Lembrou-se da palavra-passe?{' '}
        <Link to="/login" className="text-[#00A8FF] font-medium hover:underline">
          Voltar ao login
        </Link>
      </p>
    </AuthLayout>
  );
}
