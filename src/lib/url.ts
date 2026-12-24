/** Prefix a site-relative path with the deployment base (e.g. /tellaboutthis/). */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const p = path.replace(/^\//, '');
  if (!p) return base + '/';
  const [pathname, rest = ''] = p.split(/(?=[?#])/);
  const withSlash = /\.[a-z0-9]+$/i.test(pathname) || pathname.endsWith('/') ? pathname : pathname + '/';
  return `${base}/${withSlash}${rest}`;
}
