import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { X, Camera, AlertCircle } from 'lucide-react';

export default function QRScannerModal({ onScan, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setError('');
    const constraints = { video: { facingMode: 'environment' } };
    const stream = await navigator.mediaDevices.getUserMedia(constraints).catch(() => {
      setError('Camera access denied. Please allow camera permission and try again.');
      return null;
    });
    if (!stream) return;
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play();
      setScanning(true);
      startScanning();
    }
  };

  const startScanning = () => {
    intervalRef.current = setInterval(() => {
      scanFrame();
    }, 300);
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const ctx = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Use BarcodeDetector if available
    if ('BarcodeDetector' in window) {
      const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39'] });
      detector.detect(canvas).then(codes => {
        if (codes.length > 0) {
          const val = codes[0].rawValue;
          if (val) {
            stopCamera();
            onScan(val);
          }
        }
      }).catch(() => {});
    }
  };

  const stopCamera = () => {
    clearInterval(intervalRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
    }
    setScanning(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90">
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-bold tracking-wider flex items-center gap-2">
            <Camera className="w-5 h-5 text-primary" /> QR SCANNER
          </h2>
          <button onClick={() => { stopCamera(); onClose(); }} className="text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <AlertCircle className="w-10 h-10 text-red-400" />
            <p className="text-sm text-red-400 font-heading">{error}</p>
            <Button onClick={startCamera} className="font-heading tracking-wider text-xs">RETRY</Button>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden bg-black aspect-square">
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            <canvas ref={canvasRef} className="hidden" />
            {/* Scanning overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 border-2 border-primary rounded-xl relative">
                <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-primary rounded-tl" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-primary rounded-tr" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-primary rounded-bl" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-primary rounded-br" />
                {scanning && (
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-primary animate-bounce" style={{ animationDuration: '1.5s' }} />
                )}
              </div>
            </div>
          </div>
        )}
        <p className="text-center text-xs text-muted-foreground font-heading mt-3 tracking-wider">
          {scanning ? 'POINT CAMERA AT QR CODE OR BARCODE' : 'INITIALIZING CAMERA...'}
        </p>
      </div>
    </div>
  );
}