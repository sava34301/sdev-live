// Certificate numbers. Only number, name and date are stored — nothing else
// about the person. Entries are deleted after `retentionDays`.
import crypto from 'node:crypto';
import { JsonFile } from './store.ts';
import { checkName, cleanName } from '../apps/web/src/shared/names.ts';

export interface CertRecord {
  id: string;
  name: string;
  /** Date printed on the certificate (YYYY-MM-DD). */
  date: string;
  issuedAt: number;
}
interface CertDb {
  seq: number;
  certs: Record<string, CertRecord>;
  /** Number of certificates per device (salted hash → count). Not personal data. */
  devices: Record<string, number>;
}

export class CertService {
  private db: JsonFile<CertDb>;
  private salt: string;

  constructor(file: string, private opts: { year: number; retentionDays: number; maxPerDevice: number; date: () => string; salt: string }) {
    this.db = new JsonFile<CertDb>(file, { seq: 0, certs: {}, devices: {} });
    this.salt = opts.salt;
    this.purge();
  }

  purge(now = Date.now()): number {
    const cutoff = now - this.opts.retentionDays * 86_400_000;
    let removed = 0;
    for (const [id, c] of Object.entries(this.db.data.certs)) {
      if (c.issuedAt < cutoff) {
        delete this.db.data.certs[id];
        removed++;
      }
    }
    if (removed) this.db.save();
    return removed;
  }

  private deviceKey(device: string): string {
    return crypto.createHash('sha256').update(this.salt + device).digest('hex').slice(0, 24);
  }

  issue(rawName: string, device: string): { ok: true; cert: CertRecord } | { ok: false; error: string } {
    const problem = checkName(rawName);
    if (problem) return { ok: false, error: `name:${problem}` };
    if (typeof device !== 'string' || device.length < 8 || device.length > 64) return { ok: false, error: 'device' };
    const dk = this.deviceKey(device);
    const used = this.db.data.devices[dk] ?? 0;
    if (used >= this.opts.maxPerDevice) return { ok: false, error: 'limit' };
    const seq = ++this.db.data.seq;
    const id = `SDEV-${this.opts.year}-${String(seq).padStart(4, '0')}`;
    const cert: CertRecord = { id, name: cleanName(rawName), date: this.opts.date(), issuedAt: Date.now() };
    this.db.data.certs[id] = cert;
    this.db.data.devices[dk] = used + 1;
    this.db.save();
    return { ok: true, cert };
  }

  get(id: string): CertRecord | null {
    return this.db.data.certs[id.toUpperCase()] ?? null;
  }

  count(): number {
    return Object.keys(this.db.data.certs).length;
  }

  flush(): void {
    this.db.flush();
  }
}
