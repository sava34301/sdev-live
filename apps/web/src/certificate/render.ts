// Draws the certificate on a canvas: A4 landscape at 300 dpi (3508 × 2480).
// The same drawing is used for the live preview, the PNG and the PDF, so
// Cyrillic names come out right everywhere (Inter Tight is a web font here).
import QRCode from 'qrcode';
import config from '@content/config.json';
import partnersFile from '@content/partners.json';
import type { Lang } from '../i18n';
import { DICTS } from '../i18n';

export const CERT_W = 3508;
export const CERT_H = 2480;

const C = { blue: '#2F5BFF', yellow: '#FFD23F', green: '#1DB36B', ink: '#141414', paper: '#FAFAF7', muted: '#5B5F66' };

export interface CertData {
  name: string;
  id: string | null;
  /** YYYY-MM-DD */
  date: string;
  lang: Lang;
}

interface Partner { name: string; logo: string; text?: { bg: string; en?: string } }
const partners = (partnersFile as { partners: Partner[] }).partners ?? [];

export function formatDate(iso: string, lang: Lang): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'bg' ? 'bg-BG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

export async function ensureFonts(): Promise<void> {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load('800 200px "Inter Tight"', 'Аа Learned'),
    document.fonts.load('400 60px "Inter Tight"', 'Аа'),
    document.fonts.load('700 60px "JetBrains Mono"', 'SDEV-2026'),
  ]).catch(() => {});
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight: number, family = 'Inter Tight'): number {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px "${family}", Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 6;
  } while (size > 40);
  return size;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

export async function drawCertificate(canvas: HTMLCanvasElement, data: CertData): Promise<void> {
  await ensureFonts();
  canvas.width = CERT_W;
  canvas.height = CERT_H;
  const ctx = canvas.getContext('2d')!;
  const t = DICTS[data.lang];
  const M = 230;

  // Paper + colour bands in the presentation's palette.
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, CERT_W, CERT_H);
  const band = 44;
  ctx.fillStyle = C.blue; ctx.fillRect(0, 0, CERT_W / 3, band);
  ctx.fillStyle = C.yellow; ctx.fillRect(CERT_W / 3, 0, CERT_W / 3, band);
  ctx.fillStyle = C.green; ctx.fillRect((2 * CERT_W) / 3, 0, CERT_W / 3 + 1, band);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(120, 160, CERT_W - 240, CERT_H - 280);

  // Logo: blue "S." tile + "sdev".
  const tile = 150;
  ctx.fillStyle = C.blue;
  ctx.beginPath();
  ctx.roundRect?.(M, 290, tile, tile, 30) ?? ctx.rect(M, 290, tile, tile);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.font = '900 76px "Inter Tight", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S.', M + tile / 2, 290 + tile / 2 + 4);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.font = '800 100px "Inter Tight", Arial, sans-serif';
  ctx.fillText('sdev', M + tile + 40, 290 + tile / 2 + 4);

  // Event, top right.
  ctx.textAlign = 'right';
  ctx.font = '700 56px "Inter Tight", Arial, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.fillText(data.lang === 'bg' ? config.eventName.bg : config.eventName.en, CERT_W - M, 365);

  // Title.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.ink;
  ctx.font = '800 230px "Inter Tight", Arial, sans-serif';
  ctx.fillText('Learned SDEV Basics', M - 8, 790);
  ctx.fillStyle = C.blue;
  ctx.font = '700 92px "Inter Tight", Arial, sans-serif';
  ctx.fillText(t.certTitleBg, M, 930);

  // Name.
  const name = data.name.trim() || (data.lang === 'bg' ? 'Твоето име' : 'Your name');
  ctx.fillStyle = data.name.trim() ? C.ink : '#B9BCC2';
  fitText(ctx, name, CERT_W - 2 * M, 250, 800);
  ctx.fillText(name, M - 6, 1290);
  ctx.fillStyle = C.yellow;
  ctx.fillRect(M, 1345, Math.min(CERT_W - 2 * M, Math.max(600, ctx.measureText(name).width)), 22);

  // Attendance line.
  ctx.fillStyle = C.ink;
  ctx.font = '400 66px "Inter Tight", Arial, sans-serif';
  const event = data.lang === 'bg' ? config.eventName.bg : config.eventName.en;
  const line = t.certAttended.replace('{event}', event).replace('{date}', formatDate(data.date, data.lang));
  wrap(ctx, line, CERT_W - 2 * M - 760).forEach((l, i) => ctx.fillText(l, M, 1530 + i * 88));

  // Signature.
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(M, 1950); ctx.lineTo(M + 900, 1950); ctx.stroke();
  ctx.font = '800 70px "Inter Tight", Arial, sans-serif';
  ctx.fillText(config.author, M, 2040);
  ctx.font = '400 56px "Inter Tight", Arial, sans-serif';
  ctx.fillStyle = C.muted;
  ctx.fillText(t.certAuthor, M, 2110);

  // Footer note: issued by SDEV, not an official document.
  ctx.font = '400 44px "Inter Tight", Arial, sans-serif';
  ctx.fillText(t.certIssuedBy, M, 2250);

  // Partner (only with written consent — configured in content/partners.json).
  const p = partners[0];
  if (p) {
    const logo = await loadImage(p.logo);
    const x = M + 1250;
    ctx.fillStyle = C.muted;
    ctx.font = '400 44px "Inter Tight", Arial, sans-serif';
    ctx.fillText(p.text ? (data.lang === 'en' && p.text.en ? p.text.en : p.text.bg) : t.certSupportedBy, x, 1925);
    if (logo) {
      const h = 140;
      const w = Math.min(560, (logo.width / logo.height) * h);
      ctx.drawImage(logo, x, 1960, w, h);
    } else {
      ctx.fillStyle = C.ink;
      ctx.font = '700 60px "Inter Tight", Arial, sans-serif';
      ctx.fillText(p.name, x, 2040);
    }
  }

  // QR + number → verification page.
  const qrSize = 560;
  const qx = CERT_W - M - qrSize;
  const qy = 1500;
  const url = `${config.certVerifyBase}${data.id ?? 'SDEV-0000-0000'}`;
  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size;
  const cell = qrSize / (n + 4);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qx, qy, qrSize, qrSize);
  ctx.fillStyle = data.id ? C.ink : '#D5D7DB';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.modules.get(y, x)) ctx.fillRect(qx + (x + 2) * cell, qy + (y + 2) * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = C.ink;
  ctx.font = '700 58px "JetBrains Mono", monospace';
  ctx.fillText(data.id ?? 'SDEV-····-····', CERT_W - M, qy + qrSize + 90);
  ctx.font = '400 38px "JetBrains Mono", monospace';
  ctx.fillStyle = C.muted;
  ctx.fillText(url.replace(/^https?:\/\//, ''), CERT_W - M, qy + qrSize + 150);
  ctx.textAlign = 'left';
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
}

export async function makePdf(png: Blob, title: string): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor('SDEV');
  doc.setCreator('SDEV Live');
  const img = await doc.embedPng(await png.arrayBuffer());
  const page = doc.addPage([841.89, 595.28]); // A4 landscape, points
  page.drawImage(img, { x: 0, y: 0, width: 841.89, height: 595.28 });
  const bytes = await doc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}
