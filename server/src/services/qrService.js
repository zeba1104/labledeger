import QRCode from 'qrcode';
import { getCollection, updateCollection } from '../models/dbAdapter.js';

/**
 * Sample QR codes contain a direct link to the sample's page:
 *
 *     <APP_URL>/samples/LAB-2026-0042
 *
 * so any phone camera opens the sample in LabLedger (after sign-in if needed),
 * and the in-app scanner reads the ID out of the same link.
 *
 * APP_URL comes from the CLIENT_URL environment variable (the address where the
 * client app is served, e.g. https://labledeger.vercel.app). It falls back to
 * http://localhost:3000 for local development.
 */
const DEFAULT_APP_URL = 'http://localhost:3000';

export function appBaseUrl() {
  const raw = String(process.env.CLIENT_URL || '').trim();
  return (raw || DEFAULT_APP_URL).replace(/\/+$/, '');
}

export function sampleLink(sampleId, base = appBaseUrl()) {
  return `${base}/samples/${encodeURIComponent(sampleId)}`;
}

/** Returns { qrCodeData (PNG data URL), qrUrl (the encoded link) } for a sample ID. */
export async function generateSampleQr(sampleId, base = appBaseUrl()) {
  const qrUrl = sampleLink(sampleId, base);
  const qrCodeData = await QRCode.toDataURL(qrUrl, {
    errorCorrectionLevel: 'M',   // a URL needs more data than a bare ID; M keeps the code easy to scan
    width: 320,
    margin: 2,
    color: { dark: '#991B1B', light: '#FFFFFF' }, // LabLedger crimson on white (high contrast, scans well)
  });
  return { qrCodeData, qrUrl };
}

/**
 * Makes sure every sample's stored QR code points at its link on the current
 * APP_URL. Runs at server start-up: samples whose code is missing, uses the old
 * JSON / plain-text format, or points at a different address get a new code.
 * Returns the number of samples that were updated.
 */
export async function ensureSampleQrCodes() {
  const base = appBaseUrl();
  const samples = getCollection('samples');
  let changed = 0;
  for (const s of samples) {
    if (!s?.sampleId) continue;
    const expected = sampleLink(s.sampleId, base);
    if (s.qrUrl === expected && s.qrCodeData) continue;
    const { qrCodeData, qrUrl } = await generateSampleQr(s.sampleId, base);
    s.qrCodeData = qrCodeData;
    s.qrUrl = qrUrl;
    changed++;
  }
  if (changed > 0) updateCollection('samples', samples);
  return changed;
}
