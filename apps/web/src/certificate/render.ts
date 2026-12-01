// Draws the certificate on a canvas: A4 landscape at 300 dpi (3508 × 2480).
// The same drawing is used for the live preview, the PNG and the PDF, so
// Cyrillic names come out right everywhere (the site fonts are web fonts here, with Cyrillic).
import QRCode from 'qrcode';
import config from '@content/config.json';
import partnersFile from '@content/partners.json';
import type { Lang } from '../i18n';
import { DICTS } from '../i18n';
import { BADGES, type BadgeId } from '../progress/badges';

export const CERT_W = 3508;
export const CERT_H = 2480;

// sdev.codes palette (Paper & Ink).
const C = { green: '#0A714E', lime: '#CDFF29', ink: '#13161B', paper: '#F7F6F2', muted: '#545964', line: '#DBD8D1' };
const DISPLAY = '"SDEV Display", "Geist", Arial, sans-serif';
const BODY = '"Geist", Arial, sans-serif';
const SERIF = '"SDEV Serif", Georgia, serif';
const LABEL = '"Geist Mono", "JetBrains Mono", monospace';

export interface CertData {
  name: string;
  id: string | null;
  /** YYYY-MM-DD */
  date: string;
  lang: Lang;
  /** The person's own earned badges (printed as medals). */
  badges?: BadgeId[];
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
    document.fonts.load('800 200px "SDEV Display"', 'Аа Learned'),
    document.fonts.load('italic 400 90px "SDEV Serif"', 'Основи on'),
    document.fonts.load('400 60px "Geist"', 'Аа'),
    document.fonts.load('700 60px "Geist"', 'Аа'),
    document.fonts.load('500 40px "Geist Mono"', 'SDEV-2026 Аа'),
  ]).catch(() => {});
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight: number, family = DISPLAY): number {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px ${family}`;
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

  // Paper, hairline frame, dotted texture — the sdev.codes look.
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, CERT_W, CERT_H);
  ctx.fillStyle = 'rgba(19, 22, 27, 0.07)';
  for (let y = 60; y < CERT_H; y += 66) for (let x = 60; x < CERT_W; x += 66) ctx.fillRect(x, y, 5, 5);
  ctx.fillStyle = C.paper;
  ctx.fillRect(170, 200, CERT_W - 340, CERT_H - 380);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 5;
  ctx.strokeRect(170, 200, CERT_W - 340, CERT_H - 380);

  // Logo: ink "S." tile + "sdev".
  const tile = 140;
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(M, 320, tile, tile, 30); else ctx.rect(M, 320, tile, tile);
  ctx.fill();
  ctx.fillStyle = C.paper;
  ctx.font = `800 66px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S.', M + tile / 2, 320 + tile / 2 + 4);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.font = `800 96px ${DISPLAY}`;
  ctx.fillText('sdev', M + tile + 36, 320 + tile / 2 + 4);

  // Eyebrow, top right (mono, spaced, like the site's section labels).
  ctx.textAlign = 'right';
  ctx.font = `500 40px ${LABEL}`;
  ctx.fillStyle = C.muted;
  const eyebrow = (data.lang === 'bg' ? config.eventName.bg : config.eventName.en).toUpperCase();
  ctx.letterSpacing = '6px';
  ctx.fillText(eyebrow, CERT_W - M, 390);
  ctx.letterSpacing = '0px';
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(M, 520); ctx.lineTo(CERT_W - M, 520); ctx.stroke();

  // Title: display + serif-italic accent.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.ink;
  ctx.letterSpacing = '-9px';
  ctx.font = `800 220px ${DISPLAY}`;
  ctx.fillText('Learned SDEV Basics', M - 10, 800);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = C.green;
  ctx.font = `italic 400 120px ${SERIF}`;
  ctx.fillText(t.certTitleBg, M, 950);

  // Name with a lime underline.
  const name = data.name.trim() || (data.lang === 'bg' ? 'Твоето име' : 'Your name');
  ctx.letterSpacing = '-6px';
  fitText(ctx, name, CERT_W - 2 * M, 230, 800);
  const nameW = ctx.measureText(name).width;
  ctx.fillStyle = C.lime;
  ctx.fillRect(M - 10, 1235, Math.min(CERT_W - 2 * M, Math.max(600, nameW + 30)), 70);
  ctx.fillStyle = data.name.trim() ? C.ink : '#A9ACB2';
  ctx.fillText(name, M - 6, 1285);
  ctx.letterSpacing = '0px';

  // Attendance line.
  ctx.fillStyle = C.ink;
  ctx.font = `400 64px ${BODY}`;
  const event = data.lang === 'bg' ? config.eventName.bg : config.eventName.en;
  const line = t.certAttended.replace('{event}', event).replace('{date}', formatDate(data.date, data.lang));
  wrap(ctx, line, CERT_W - 2 * M - 760).forEach((l, i) => ctx.fillText(l, M, 1500 + i * 88));

  // Earned badges: lime medals with their glyphs.
  const earned = BADGES.filter((b) => data.badges?.includes(b.id));
  if (earned.length) {
    ctx.font = `500 34px ${LABEL}`;
    ctx.fillStyle = C.muted;
    ctx.letterSpacing = '5px';
    ctx.fillText(`${data.lang === 'bg' ? 'ЗНАЧКИ' : 'BADGES'} · ${earned.length}/${BADGES.length}`, M, 1700);
    ctx.letterSpacing = '0px';
    const r = 44;
    earned.forEach((b, i) => {
      const cx = M + r + i * (r * 2 + 18);
      const cy = 1790;
      ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fillStyle = C.ink; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = C.lime; ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = `600 ${b.glyph.length > 2 ? 24 : 32}px ${LABEL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.glyph, cx, cy + 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    });
  }

  // Signature.
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(M, 1950); ctx.lineTo(M + 900, 1950); ctx.stroke();
  ctx.font = `700 70px ${BODY}`;
  ctx.fillText(config.author, M, 2040);
  ctx.font = `italic 400 64px ${SERIF}`;
  ctx.fillStyle = C.green;
  ctx.fillText(t.certAuthor, M, 2115);

  // Footer note: issued by SDEV, not an official document.
  ctx.font = `500 36px ${LABEL}`;
  ctx.fillStyle = C.muted;
  ctx.fillText(t.certIssuedBy, M, 2230);

  // Partner (only with written consent — configured in content/partners.json).
  const p = partners[0];
  if (p) {
    const logo = await loadImage(p.logo);
    const x = M + 1250;
    ctx.fillStyle = C.muted;
    ctx.font = `400 44px ${BODY}`;
    ctx.fillText(p.text ? (data.lang === 'en' && p.text.en ? p.text.en : p.text.bg) : t.certSupportedBy, x, 1925);
    if (logo) {
      const h = 140;
      const w = Math.min(560, (logo.width / logo.height) * h);
      ctx.drawImage(logo, x, 1960, w, h);
    } else {
      ctx.fillStyle = C.ink;
      ctx.font = `700 60px ${BODY}`;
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
  ctx.font = `600 56px ${LABEL}`;
  ctx.fillText(data.id ?? 'SDEV-····-····', CERT_W - M, qy + qrSize + 90);
  ctx.font = `400 36px ${LABEL}`;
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
