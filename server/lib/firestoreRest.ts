import { getFirebaseConfig } from './firebaseAuth.js';

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export const SERVER_TIMESTAMP = Symbol('SERVER_TIMESTAMP');

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined && v !== SERVER_TIMESTAMP) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function decodeDocument<T>(doc: FirestoreDocument): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out as T;
}

function encodeFields(data: Record<string, unknown>): {
  fields: Record<string, FirestoreValue>;
  serverTimeFields: string[];
} {
  const fields: Record<string, FirestoreValue> = {};
  const serverTimeFields: string[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (v === SERVER_TIMESTAMP) {
      serverTimeFields.push(k);
    } else if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return { fields, serverTimeFields };
}

export interface CommitWrite {
  collection: string;
  docId: string;
  data: Record<string, unknown>;
  mode: 'create' | 'update' | 'upsert';
}

export class FirestoreRestClient {
  private readonly projectId: string;
  private readonly databaseId: string;
  private readonly apiKey: string;
  private readonly bearerToken?: string;

  constructor(bearerToken?: string) {
    const cfg = getFirebaseConfig();
    this.projectId = cfg.projectId;
    this.databaseId = cfg.firestoreDatabaseId || '(default)';
    this.apiKey = cfg.apiKey;
    this.bearerToken = bearerToken;
  }

  private get baseUrl(): string {
    return `https://firestore.googleapis.com/v1/projects/${this.projectId}/databases/${this.databaseId}/documents`;
  }

  private docResourceName(collection: string, docId: string): string {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents/${collection}/${docId}`;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.bearerToken) {
      h.Authorization = `Bearer ${this.bearerToken}`;
    }
    return h;
  }

  private withKey(url: string): string {
    if (this.bearerToken) return url;
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}key=${encodeURIComponent(this.apiKey)}`;
  }

  async getDoc<T>(collection: string, docId: string): Promise<T | null> {
    const url = this.withKey(`${this.baseUrl}/${collection}/${encodeURIComponent(docId)}`);
    const res = await fetch(url, { headers: this.headers() });
    if (res.status === 404) return null;
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore getDoc(${collection}/${docId}) failed (${res.status}): ${text}`);
    }
    const doc = (await res.json()) as FirestoreDocument;
    return decodeDocument<T>(doc);
  }

  async queryCollection<T>(
    collection: string,
    options?: {
      where?: Array<{ field: string; op: 'EQUAL' | 'IN'; value: string | boolean | number | string[] }>;
      limit?: number;
    }
  ): Promise<T[]> {
    const filters = (options?.where || []).map((w) => {
      if (w.op === 'IN' && Array.isArray(w.value)) {
        return {
          fieldFilter: {
            field: { fieldPath: w.field },
            op: 'IN',
            value: toFirestoreValue(w.value),
          },
        };
      }
      return {
        fieldFilter: {
          field: { fieldPath: w.field },
          op: 'EQUAL',
          value: toFirestoreValue(w.value),
        },
      };
    });

    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId: collection }],
      limit: options?.limit ?? 200,
    };

    if (filters.length === 1) {
      structuredQuery.where = filters[0];
    } else if (filters.length > 1) {
      structuredQuery.where = {
        compositeFilter: {
          op: 'AND',
          filters,
        },
      };
    }

    const url = this.withKey(`${this.baseUrl}:runQuery`);
    const res = await fetch(url, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ structuredQuery }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore queryCollection(${collection}) failed (${res.status}): ${text}`);
    }

    const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
    return rows
      .filter((r) => Boolean(r.document))
      .map((r) => decodeDocument<T>(r.document!));
  }

  async commitWrites(writes: CommitWrite[]): Promise<void> {
    if (writes.length === 0) return;
    const url = this.withKey(
      `https://firestore.googleapis.com/v1/projects/${this.projectId}/databases/${this.databaseId}/documents:commit`
    );

    const formattedWrites = writes.map((w) => {
      const { fields, serverTimeFields } = encodeFields(w.data);
      const writeObj: Record<string, unknown> = {
        update: {
          name: this.docResourceName(w.collection, w.docId),
          fields,
        },
      };
      if (w.mode === 'create') {
        writeObj.currentDocument = { exists: false };
      } else if (w.mode === 'update') {
        writeObj.currentDocument = { exists: true };
      }
      if (serverTimeFields.length > 0) {
        writeObj.updateTransforms = serverTimeFields.map((fieldPath) => ({
          fieldPath,
          setToServerValue: 'REQUEST_TIME',
        }));
      }
      return writeObj;
    });

    const res = await fetch(url, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ writes: formattedWrites }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore commitWrites failed (${res.status}): ${text}`);
    }
  }

  async deleteDoc(collection: string, docId: string): Promise<void> {
    const url = this.withKey(`${this.baseUrl}/${collection}/${encodeURIComponent(docId)}`);
    const res = await fetch(url, {
      method: 'DELETE',
      headers: this.headers(),
    });
    if (!res.ok && res.status !== 404) {
      const text = await res.text();
      throw new Error(`Firestore deleteDoc(${collection}/${docId}) failed (${res.status}): ${text}`);
    }
  }
}
