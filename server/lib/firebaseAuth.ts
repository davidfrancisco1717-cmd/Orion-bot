import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { DecodedIdToken, getAuth } from 'firebase-admin/auth';
import type { Request } from 'express';
import fs from 'fs';
import path from 'path';

export interface FirebaseConfigJson {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

let cachedConfig: FirebaseConfigJson | null = null;

export function getFirebaseConfig(): FirebaseConfigJson {
  if (cachedConfig) return cachedConfig;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as FirebaseConfigJson;
  cachedConfig = parsed;
  return parsed;
}

function getAdminAuth() {
  const config = getFirebaseConfig();
  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: config.projectId });
  return getAuth(app);
}

export interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  token: string;
  decoded: DecodedIdToken;
}

export async function verifyBearerToken(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    return null;
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      token,
      decoded,
    };
  } catch {
    return null;
  }
}

export function isConfiguredAdminEmail(email: string, emailVerified: boolean): boolean {
  if (!email || !emailVerified) return false;
  const normalized = email.trim().toLowerCase();
  const envAdmin = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  if (envAdmin && normalized === envAdmin) {
    return true;
  }
  // Bootstrapped owner email from project provisioning
  return normalized === 'davidfrancisco1717@gmail.com';
}
