import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export interface SaveOrShareOptions {
  filename: string;
  content: string;
  mimeType: string;
  isBase64?: boolean;
}

/**
 * Returns true when an error represents the user dismissing the native Share sheet
 * rather than an actual file-write or export failure.
 */
export function isShareCancelError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'string') {
    return /cancel|abort/i.test(err);
  }
  if (typeof err === 'object') {
    const maybeErr = err as { name?: unknown; message?: unknown };
    const name = typeof maybeErr.name === 'string' ? maybeErr.name : '';
    const message = typeof maybeErr.message === 'string' ? maybeErr.message : '';
    return name === 'AbortError' || /share\s+cancel|user\s+cancel|cancel(?:l)?ed|abort/i.test(message);
  }
  return false;
}

/**
 * Save or share an exported file (SVG, PNG, JSON backup).
 * - On native Android (Capacitor): writes to Cache and invokes the Android Share/Save sheet.
 * - On Web / PWA: triggers a Blob download via URL.createObjectURL.
 */
export async function saveOrShareFile(opts: SaveOrShareOptions): Promise<void> {
  const { filename, content, mimeType, isBase64 = false } = opts;

  if (isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: isBase64 ? undefined : Encoding.UTF8,
    });
    try {
      await Share.share({
        title: filename,
        url: written.uri,
        dialogTitle: `Save or Share ${filename}`,
      });
    } catch (err) {
      if (isShareCancelError(err)) {
        return;
      }
      throw err;
    }
    return;
  }

  let blob: Blob;
  if (isBase64) {
    const binary = atob(content);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    blob = new Blob([bytes], { type: mimeType });
  } else {
    blob = new Blob([content], { type: mimeType });
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Register an Android hardware/gesture Back button handler when running inside Capacitor.
 * Return `true` from `onBack` if the back press was handled in-app (e.g., closed a modal
 * or returned to Dashboard); return `false` to minimize the app.
 */
export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }
  let removeFn: (() => Promise<void>) | null = null;
  let cancelled = false;

  void CapApp.addListener('backButton', () => {
    if (!onBack()) {
      void CapApp.minimizeApp();
    }
  }).then((handle) => {
    if (cancelled) {
      void handle.remove();
    } else {
      removeFn = () => handle.remove();
    }
  });

  return () => {
    cancelled = true;
    if (removeFn) {
      void removeFn();
    }
  };
}
