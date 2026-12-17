const GITHUB_REPO = 'FHfanshu/shuatipwa';

export async function fetchLatestVersion(): Promise<string | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/tags?per_page=1`, {
      headers: { 'Accept': 'application/vnd.github.v3+json' },
    });
    if (!res.ok) return null;
    const tags = await res.json();
    const latest = tags[0]?.name?.replace(/^v/, '') || '';
    return latest || null;
  } catch {
    return null;
  }
}

export function isNewerVersion(remote: string, current: string): boolean {
  const parse = (v: string) => v.replace(/^v/i, '').split('.').map(n => Number.parseInt(n, 10) || 0);
  const r = parse(remote);
  const c = parse(current);
  const len = Math.max(r.length, c.length);
  for (let i = 0; i < len; i++) {
    const diff = (r[i] ?? 0) - (c[i] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

export async function applyUpdate(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.update();
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    }
  } catch {
    // fall through to reload
  }
  window.location.reload();
}
