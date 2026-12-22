import {
  CameraAccessError,
  cameraAccessService,
  classifyCameraError,
} from '@/services/cameraAccessService';

function domError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

describe('cameraAccessService', () => {
  const originalMediaDevices = navigator.mediaDevices;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      writable: true,
      value: originalMediaDevices,
    });
  });

  describe('classifyCameraError', () => {
    it.each(['NotAllowedError', 'PermissionDeniedError'])('treats %s as a denied permission', (name) => {
      const error = classifyCameraError(domError(name));
      expect(error).toBeInstanceOf(CameraAccessError);
      expect(error.kind).toBe('permission-denied');
      expect(error.message).toMatch(/^Camera Permission Denied/);
    });

    it.each(['NotFoundError', 'DevicesNotFoundError'])('treats %s as a missing device', (name) => {
      expect(classifyCameraError(domError(name)).kind).toBe('no-device');
    });

    it('treats anything else as the camera being unavailable', () => {
      expect(classifyCameraError(domError('AbortError')).kind).toBe('unavailable');
      expect(classifyCameraError('boom').kind).toBe('unavailable');
    });
  });

  describe('requestCameraStream', () => {
    it('asks for the rear camera and returns the stream', async () => {
      const stream = {} as MediaStream;
      const getUserMedia = jest.fn().mockResolvedValue(stream);
      Object.defineProperty(navigator, 'mediaDevices', { writable: true, value: { getUserMedia } });

      await expect(cameraAccessService.requestCameraStream()).resolves.toBe(stream);
      expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: 'environment' } });
    });

    it('rejects with a classified error when getUserMedia rejects', async () => {
      const getUserMedia = jest.fn().mockRejectedValue(domError('NotAllowedError'));
      Object.defineProperty(navigator, 'mediaDevices', { writable: true, value: { getUserMedia } });

      await expect(cameraAccessService.requestCameraStream()).rejects.toMatchObject({
        kind: 'permission-denied',
      });
    });

    it('rejects as unavailable when the MediaDevices API is missing', async () => {
      Object.defineProperty(navigator, 'mediaDevices', { writable: true, value: undefined });

      await expect(cameraAccessService.requestCameraStream()).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });
  });

  describe('getPermissionHelp', () => {
    it.each([
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
        'Firefox',
      ],
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
        'Safari',
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Chrome',
      ],
    ])('picks the right instructions for %s', (userAgent, browser) => {
      const help = cameraAccessService.getPermissionHelp(userAgent);
      expect(help.browser).toBe(browser);
      expect(help.url).toMatch(/^https:\/\//);
    });
  });
});
