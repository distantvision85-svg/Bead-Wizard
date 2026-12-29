export const GITHUB_RELEASES_API =
  'https://api.github.com/repos/distantvision85-svg/Bead-Wizard/releases/latest';
export const GITHUB_RELEASES_PAGE =
  'https://github.com/distantvision85-svg/Bead-Wizard/releases';

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'offline' | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  apkUrl?: string;
  message?: string;
}

function parseSemverTuple(raw: string): [number, number, number] {
  const cleaned = String(raw || '0.0.0').trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.').map((p) => parseInt(p, 10));
  return [
    Number.isFinite(parts[0]) ? parts[0] : 0,
    Number.isFinite(parts[1]) ? parts[1] : 0,
    Number.isFinite(parts[2]) ? parts[2] : 0,
  ];
}

/**
 * Returns true if `latest` is strictly newer than `current` by semantic version.
 */
export function isNewerVersion(latest: string, current: string): boolean {
  const [lMaj, lMin, lPat] = parseSemverTuple(latest);
  const [cMaj, cMin, cPat] = parseSemverTuple(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export async function checkForAppUpdate(currentVersion: string): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      currentVersion,
      message: 'You are currently offline. Connect to check for updates.',
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 8000) : null;

  try {
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal,
    });
    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        releaseUrl: GITHUB_RELEASES_PAGE,
        message: `Could not reach GitHub Releases (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json()) as GitHubReleaseResponse;
    const latestTag = (data.tag_name || '').replace(/^v/i, '');
    const releaseUrl = data.html_url || GITHUB_RELEASES_PAGE;
    const apkAsset = (data.assets || []).find(
      (a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk') && a.browser_download_url
    );

    if (latestTag && isNewerVersion(latestTag, currentVersion)) {
      return {
        status: 'update-available',
        currentVersion,
        latestVersion: latestTag,
        releaseUrl,
        apkUrl: apkAsset?.browser_download_url,
        message: `Version v${latestTag} is available.`,
      };
    }

    return {
      status: 'up-to-date',
      currentVersion,
      latestVersion: latestTag || currentVersion,
      releaseUrl,
      apkUrl: apkAsset?.browser_download_url,
      message: `You are running the latest version (v${currentVersion}).`,
    };
  } catch {
    return {
      status: 'error',
      currentVersion,
      releaseUrl: GITHUB_RELEASES_PAGE,
      message: 'Unable to check for updates right now. Check your connection and try again.',
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}
