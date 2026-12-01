import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CertService } from '../server/certs';

test('certificates: numbers, limits per device, retention', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'certs-'));
  const svc = new CertService(path.join(dir, 'c.json'), { year: 2026, retentionDays: 365, maxPerDevice: 3, date: () => '2026-12-01', salt: 's' });
  const a = svc.issue('Мария', 'device-1234');
  assert.ok(a.ok && a.cert.id === 'SDEV-2026-0001');
  assert.ok(svc.issue('Иван', 'device-1234').ok);
  assert.ok(svc.issue('Петър', 'device-1234').ok);
  const fourth = svc.issue('Ана', 'device-1234');
  assert.ok(!fourth.ok && fourth.error === 'limit');
  assert.ok(svc.issue('Ана', 'device-5678').ok);
  const rude = svc.issue('fuck', 'device-9999');
  assert.ok(!rude.ok && rude.error === 'name:rude');
  assert.equal(svc.get('sdev-2026-0001')?.name, 'Мария');
  // Retention: everything older than a year is removed.
  assert.equal(svc.purge(Date.now() + 366 * 86_400_000), 4);
  assert.equal(svc.get('SDEV-2026-0001'), null);
  svc.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'c.json'), 'utf8'));
  assert.ok(!JSON.stringify(saved).includes('device-1234'), 'device ids are stored hashed only');
});
