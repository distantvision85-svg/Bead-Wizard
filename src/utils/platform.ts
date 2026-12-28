export interface PlatformInfo {
  isMobile: boolean;
  os: 'iOS' | 'Android' | 'Windows' | 'Mac' | 'Linux' | 'Unknown';
  isTouch: boolean;
}

export function detectPlatform(): PlatformInfo {
  const win = window as Window & { opera?: string; MSStream?: unknown };
  const userAgent = navigator.userAgent || navigator.vendor || win.opera || '';
  let os: 'iOS' | 'Android' | 'Windows' | 'Mac' | 'Linux' | 'Unknown' = 'Unknown';

  if (/Windows/i.test(userAgent)) os = 'Windows';
  else if (/Macintosh/i.test(userAgent)) os = 'Mac';
  else if (/iPad|iPhone|iPod/.test(userAgent) && !win.MSStream) os = 'iOS';
  else if (/Android/.test(userAgent)) os = 'Android';
  else if (/Linux/i.test(userAgent)) os = 'Linux';

  const isMobile = os === 'iOS' || os === 'Android' || /Mobile/.test(userAgent);
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  return { isMobile, os, isTouch };
}
