import React, { useEffect } from 'react';
import { useQrScanner } from '../../hooks/useQrScanner';
import type { CameraPermissionHelp } from '../../services/cameraAccessService';

interface CameraPermissionFallbackProps {
  message: string;
  help: CameraPermissionHelp | null;
  onRetry: () => void;
}

/**
 * Shown when the browser rejects the camera request. Pages cannot open the
 * browser's own settings screen, so the panel explains the steps and links to
 * the browser vendor's instructions for allowing camera access again.
 */
const CameraPermissionFallback: React.FC<CameraPermissionFallbackProps> = ({ message, help, onRetry }) => (
  <div
    className="bg-amber-50 border-l-4 border-amber-500 p-4 mb-4 w-full max-w-md rounded-r-md"
    role="alert"
    aria-labelledby="qr-camera-permission-message"
    data-testid="qr-camera-permission-fallback"
  >
    <p id="qr-camera-permission-message" className="text-sm font-semibold text-amber-900">
      {message}
    </p>
    <ol className="mt-2 list-decimal pl-5 text-sm text-amber-800 space-y-1">
      <li>Open the site permissions from the icon next to the address bar.</li>
      <li>Set Camera to Allow for this site.</li>
      <li>Come back here and press Retry.</li>
    </ol>
    <div className="mt-4 flex flex-wrap gap-3">
      {help && (
        <a
          href={help.url}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2"
        >
          How to allow camera access in {help.browser}
        </a>
      )}
      <button
        type="button"
        onClick={onRetry}
        className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
      >
        Retry
      </button>
    </div>
  </div>
);

export const QrScanner: React.FC = () => {
  const { error, errorKind, permissionHelp, videoRef, isCameraActive, startCamera, stopCamera } = useQrScanner();
  const permissionDenied = errorKind === 'permission-denied';

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
      
    };
  }, [startCamera, stopCamera]);

  return (
    <div className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-lg shadow-sm border border-gray-200">
      <h2 className="text-xl font-semibold mb-4 text-gray-800">QR Code Scanner</h2>
      
      {error && permissionDenied && (
        <CameraPermissionFallback message={error} help={permissionHelp} onRetry={startCamera} />
      )}

      {error && !permissionDenied && (
        <div 
          className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 w-full max-w-md rounded-r-md" 
          role="alert"
        >
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 font-medium">
                {error}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="relative w-full max-w-md aspect-square bg-black rounded-lg overflow-hidden flex items-center justify-center">
        {!isCameraActive && !error && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
          </div>
        )}
        <video 
          ref={videoRef}
          className={`w-full h-full object-cover ${!isCameraActive ? 'opacity-0' : 'opacity-100'}`}
          data-testid="qr-video-element"
        />
        {isCameraActive && (
          <div className="absolute inset-0 border-2 border-green-500 opacity-50 m-8 rounded"></div>
        )}
      </div>
      
      <div className="mt-6 flex gap-4">
        {!isCameraActive && !error && (
          <button 
            onClick={startCamera}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            Start Camera
          </button>
        )}
        {error && !permissionDenied && (
          <button 
            onClick={startCamera}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
};
