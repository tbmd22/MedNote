import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { Eraser, PenTool, Sparkles, Type, Upload } from 'lucide-react';
import { DEFAULT_PHYSICIAN_SIGNATURE_PATH } from '../config/mednoteConfig';
import { prepareSignatureImageDataUrl } from '../utils/fileCompression';

interface SignaturePadProps {
  mode: 'typed' | 'drawn';
  typedSignature: string;
  drawnSignatureDataUrl: string;
  onModeChange: (mode: 'typed' | 'drawn') => void;
  onTypedChange: (val: string) => void;
  onDrawnChange: (dataUrl: string) => void;
}

export function SignaturePad({
  mode,
  typedSignature,
  drawnSignatureDataUrl,
  onModeChange,
  onTypedChange,
  onDrawnChange,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // If the current drawn signature is a static file URL or uploaded image, show crisp preview
  const isImageAssetOrUpload =
    mode === 'drawn' &&
    Boolean(drawnSignatureDataUrl) &&
    (drawnSignatureDataUrl.startsWith('/assets/') ||
      drawnSignatureDataUrl.startsWith('data:image/jpeg') ||
      drawnSignatureDataUrl.startsWith('data:image/webp'));

  useEffect(() => {
    if (mode !== 'drawn' || isImageAssetOrUpload) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (drawnSignatureDataUrl) {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
        const drawW = img.width * ratio;
        const drawH = img.height * ratio;
        const offsetX = (canvas.width - drawW) / 2;
        const offsetY = (canvas.height - drawH) / 2;
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      };
      img.src = drawnSignatureDataUrl;
    }
  }, [mode, drawnSignatureDataUrl, isImageAssetOrUpload]);

  const getCoordinates = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCoordinates(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    onDrawnChange(canvas.toDataURL('image/png'));
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onDrawnChange('');
  };

  const handleUseSavedSignature = () => {
    onModeChange('drawn');
    onDrawnChange(DEFAULT_PHYSICIAN_SIGNATURE_PATH);
  };

  const handleStartBlankDraw = () => {
    onModeChange('drawn');
    onDrawnChange('');
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await prepareSignatureImageDataUrl(file);
      onModeChange('drawn');
      onDrawnChange(dataUrl);
    } catch {
      // Ignore malformed image uploads
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-800">
          Physician Signature
        </span>
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={handleUseSavedSignature}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'drawn' && drawnSignatureDataUrl === DEFAULT_PHYSICIAN_SIGNATURE_PATH
                ? 'bg-white text-[#d92140] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Saved</span>
          </button>
          <button
            type="button"
            onClick={handleStartBlankDraw}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'drawn' &&
              drawnSignatureDataUrl !== DEFAULT_PHYSICIAN_SIGNATURE_PATH &&
              !isImageAssetOrUpload
                ? 'bg-white text-[#d92140] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="h-3 w-3" aria-hidden="true" />
            <span>Draw</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-[#d92140]"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>Upload</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('typed')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'typed'
                ? 'bg-white text-[#d92140] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Type className="h-3 w-3" aria-hidden="true" />
            <span>Type</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>

      {mode === 'typed' ? (
        <input
          type="text"
          value={typedSignature}
          onChange={(e) => onTypedChange(e.target.value)}
          placeholder="Type signature (e.g., Juan D. Santos, MD)"
          className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-doc-serif italic text-base text-slate-900 placeholder:font-sans placeholder:not-italic placeholder:text-xs placeholder:text-slate-400 focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
        />
      ) : isImageAssetOrUpload ? (
        <div className="space-y-1.5">
          <div className="flex h-28 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
            <img
              src={drawnSignatureDataUrl}
              alt="Saved physician signature"
              referrerPolicy="no-referrer"
              className="max-h-20 w-auto object-contain mix-blend-multiply"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11px] text-slate-500">
              {drawnSignatureDataUrl === DEFAULT_PHYSICIAN_SIGNATURE_PATH
                ? 'Saved clinic signature active'
                : 'Uploaded signature active'}
            </span>
            <button
              type="button"
              onClick={handleClearCanvas}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-[#d92140]"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
            <canvas
              ref={canvasRef}
              width={460}
              height={120}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="h-28 w-full touch-none cursor-crosshair"
            />
            {!drawnSignatureDataUrl && !isDrawing && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                Sign here with finger/mouse, or click Saved above
              </span>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClearCanvas}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#d92140]"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear signature</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
