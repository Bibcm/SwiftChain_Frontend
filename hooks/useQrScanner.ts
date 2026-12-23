import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { qrScannerService } from '@/services/qrScannerService';
import {
  cameraAccessService,
  classifyCameraError,
  type CameraAccessErrorKind,
  type CameraPermissionHelp,
} from '@/services/cameraAccessService';

interface QrScannerHookResult {
  error: string | null;
  /** Why the camera could not start; drives which fallback the scanner renders. */
  errorKind: CameraAccessErrorKind | null;
  /** Browser-specific instructions for re-enabling a denied camera permission. */
  permissionHelp: CameraPermissionHelp | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isCameraActive: boolean;
  verifyMutation: ReturnType<typeof useMutation<unknown, Error, string>>;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  
}

export function useQrScanner(): QrScannerHookResult {
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<CameraAccessErrorKind | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = useCallback(async () => {
    try {
      setError(null);
      setErrorKind(null);
      const stream = await cameraAccessService.requestCameraStream();
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        // Need to add this for Safari iOS compatibility
        videoRef.current.setAttribute('playsinline', 'true'); 
        await videoRef.current.play();
        setIsCameraActive(true);
      }
    } catch (caught) {
      const err = classifyCameraError(caught);
      setIsCameraActive(false);
      setErrorKind(err.kind);
      setError(err.message);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const verifyMutation = useMutation({
    mutationFn: (qrData: string) => qrScannerService.verifyQrCode(qrData),
  });

  const permissionHelp = useMemo(
    () => (errorKind === 'permission-denied' ? cameraAccessService.getPermissionHelp() : null),
    [errorKind],
  );

  return {
    error,
    errorKind,
    permissionHelp,
    videoRef,
    isCameraActive,
    verifyMutation,
    startCamera,
    stopCamera,
  };
}
