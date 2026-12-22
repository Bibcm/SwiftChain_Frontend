/**
 * cameraAccessService — owns every call to the MediaDevices camera API.
 *
 * Hooks call this service instead of `navigator.mediaDevices` directly so the
 * way a rejected `getUserMedia` request is classified lives in one place.
 */

export type CameraAccessErrorKind = 'permission-denied' | 'no-device' | 'unavailable';

export class CameraAccessError extends Error {
  readonly kind: CameraAccessErrorKind;

  constructor(kind: CameraAccessErrorKind, message: string) {
    super(message);
    this.name = 'CameraAccessError';
    this.kind = kind;
  }
}

export interface CameraPermissionHelp {
  /** Browser the instructions were chosen for, e.g. "Chrome". */
  browser: string;
  /** Vendor documentation describing how to allow camera access again. */
  url: string;
}

const PERMISSION_DENIED_NAMES = new Set(['NotAllowedError', 'PermissionDeniedError']);
const NO_DEVICE_NAMES = new Set(['NotFoundError', 'DevicesNotFoundError']);

const PERMISSION_HELP = {
  firefox: {
    browser: 'Firefox',
    url: 'https://support.mozilla.org/kb/how-manage-your-camera-and-microphone-permissions',
  },
  safari: {
    browser: 'Safari',
    url: 'https://support.apple.com/guide/safari/customize-settings-per-website-ibrw7f78f7fe/mac',
  },
  chrome: {
    browser: 'Chrome',
    url: 'https://support.google.com/chrome/answer/2693767',
  },
} as const satisfies Record<string, CameraPermissionHelp>;

function errorName(caught: unknown): string | undefined {
  if (typeof caught === 'object' && caught !== null && 'name' in caught) {
    const { name } = caught as { name?: unknown };
    return typeof name === 'string' ? name : undefined;
  }
  return undefined;
}

/** Maps a `getUserMedia` rejection to the reason the camera could not start. */
export function classifyCameraError(caught: unknown): CameraAccessError {
  if (caught instanceof CameraAccessError) return caught;

  const name = errorName(caught);
  if (name && PERMISSION_DENIED_NAMES.has(name)) {
    return new CameraAccessError(
      'permission-denied',
      'Camera Permission Denied: Please enable camera access in your browser settings.',
    );
  }
  if (name && NO_DEVICE_NAMES.has(name)) {
    return new CameraAccessError('no-device', 'No camera device found.');
  }
  return new CameraAccessError('unavailable', 'Failed to access camera.');
}

export const cameraAccessService = {
  /**
   * Requests the rear-facing camera. Rejects with a {@link CameraAccessError}
   * whose `kind` says why the stream could not be opened.
   */
  async requestCameraStream(): Promise<MediaStream> {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('MediaDevices API is not available');
      }
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
    } catch (caught) {
      throw classifyCameraError(caught);
    }
  },

  /**
   * Picks the vendor page explaining how to re-enable camera access for a
   * site. Browsers do not let pages open their own settings screens, so the
   * fallback links to these instructions instead.
   */
  getPermissionHelp(userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): CameraPermissionHelp {
    const ua = userAgent.toLowerCase();
    if (ua.includes('firefox/') || ua.includes('fxios/')) return PERMISSION_HELP.firefox;
    const isChromium = ua.includes('chrome/') || ua.includes('chromium/') || ua.includes('crios/') || ua.includes('edg');
    if (ua.includes('safari/') && !isChromium) return PERMISSION_HELP.safari;
    return PERMISSION_HELP.chrome;
  },
};
