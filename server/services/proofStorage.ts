import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const PROOFS_DIR = path.resolve(process.cwd(), 'data', 'proofs');
const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

function ensureProofsDir(): void {
  if (!fs.existsSync(PROOFS_DIR)) {
    fs.mkdirSync(PROOFS_DIR, { recursive: true });
  }
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

export interface StoredProof {
  proofId: string;
  proofUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export function saveValidatedProofBase64(
  paymentId: string,
  userId: string,
  mimeType: string,
  base64Data: string
): StoredProof {
  const ext = ALLOWED_MIME_TYPES[mimeType];
  if (!ext) {
    throw new Error('Formato de comprovativo não suportado. Utilize PNG, JPG, WEBP ou PDF.');
  }

  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  if (!cleanBase64 || cleanBase64.length > Math.ceil(MAX_PROOF_BYTES * 1.4)) {
    throw new Error('O ficheiro do comprovativo excede o limite máximo de 5 MB.');
  }

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_PROOF_BYTES) {
    throw new Error('O tamanho do comprovativo é inválido ou excede 5 MB.');
  }

  if (!matchesMagicBytes(buffer, mimeType)) {
    throw new Error('O conteúdo do ficheiro não corresponde ao tipo declarado.');
  }

  ensureProofsDir();
  const proofId = `prf_${crypto.randomBytes(12).toString('hex')}`;
  const fileName = `${proofId}.${ext}`;
  const resolvedPath = path.resolve(PROOFS_DIR, fileName);

  if (!resolvedPath.startsWith(PROOFS_DIR + path.sep)) {
    throw new Error('Caminho de armazenamento inválido.');
  }

  const metaPath = path.resolve(PROOFS_DIR, `${proofId}.json`);
  if (!metaPath.startsWith(PROOFS_DIR + path.sep)) {
    throw new Error('Caminho de metadados inválido.');
  }

  fs.writeFileSync(resolvedPath, buffer);
  fs.writeFileSync(
    metaPath,
    JSON.stringify({
      proofId,
      paymentId,
      userId,
      mimeType,
      fileName,
      sizeBytes: buffer.length,
      uploadedAt: new Date().toISOString(),
    })
  );

  return {
    proofId,
    proofUrl: `/api/proofs/${proofId}`,
    mimeType,
    sizeBytes: buffer.length,
  };
}

export interface LoadedProofFile {
  filePath: string;
  mimeType: string;
  userId: string;
  paymentId: string;
}

export function loadProofForAuthorizedRead(proofId: string): LoadedProofFile | null {
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(proofId)) {
    return null;
  }
  ensureProofsDir();
  const metaPath = path.resolve(PROOFS_DIR, `${proofId}.json`);
  if (!metaPath.startsWith(PROOFS_DIR + path.sep) || !fs.existsSync(metaPath)) {
    return null;
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as {
    fileName: string;
    mimeType: string;
    userId: string;
    paymentId: string;
  };

  const filePath = path.resolve(PROOFS_DIR, path.basename(meta.fileName));
  if (!filePath.startsWith(PROOFS_DIR + path.sep) || !fs.existsSync(filePath)) {
    return null;
  }

  return {
    filePath,
    mimeType: meta.mimeType,
    userId: meta.userId,
    paymentId: meta.paymentId,
  };
}
