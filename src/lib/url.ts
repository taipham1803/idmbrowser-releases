// Base-aware URL helper. u('/privacy/') -> '/idmbrowser-releases/privacy/'
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export function u(path: string): string {
  if (/^(https?:|mailto:|#)/.test(path)) return path;
  return base + (path.startsWith('/') ? path : '/' + path);
}
