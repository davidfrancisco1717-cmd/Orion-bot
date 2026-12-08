import { auth } from './firebase';

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const { requireAuth = true, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  if (requireAuth) {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('É necessário iniciar sessão para continuar.');
    }
    const token = await user.getIdToken();
    reqHeaders.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...rest,
    headers: reqHeaders,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Erro na operação (${res.status}).`;
    throw new Error(message);
  }

  return data as T;
}

export async function fetchProtectedProofBlobUrl(proofUrl: string): Promise<{
  objectUrl: string;
  contentType: string;
}> {
  if (proofUrl.startsWith('https://')) {
    return { objectUrl: proofUrl, contentType: 'external' };
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Autenticação necessária para visualizar comprovativo.');
  }
  const token = await user.getIdToken();
  const res = await fetch(proofUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Não foi possível carregar o comprovativo.');
  }
  const contentType = res.headers.get('Content-Type') || 'application/octet-stream';
  const blob = await res.blob();
  return {
    objectUrl: URL.createObjectURL(blob),
    contentType,
  };
}
