// Stub for the IDE's '@/lib/utils' (only `slugify` is used by the vendored code).
export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}
export function cn(...c: unknown[]): string {
  return c.filter(Boolean).join(' ');
}
