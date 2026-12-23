import { useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  FileCheck,
  FileUp,
  Lock,
  Trash2,
} from 'lucide-react';
import { LAB_RESULT_CATEGORIES } from '../config/mednoteConfig';
import type { LabRequestDetails, UploadedSignedDocument } from '../types/mednote';
import { prepareSignedCertificateFile } from '../utils/fileCompression';

interface LabInterpretationSectionProps {
  value: LabRequestDetails;
  uploadedFile: UploadedSignedDocument | null;
  onChange: (next: LabRequestDetails) => void;
  onFileChange: (file: UploadedSignedDocument | null) => void;
}

export function LabInterpretationSection({
  value,
  uploadedFile,
  onChange,
  onFileChange,
}: LabInterpretationSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const toggleCategory = (name: string) => {
    const exists = value.selectedLabs.includes(name);
    const nextLabs = exists
      ? value.selectedLabs.filter((item) => item !== name)
      : [...value.selectedLabs, name];
    onChange({ selectedLabs: nextLabs });
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    try {
      const prepared = await prepareSignedCertificateFile(file);
      onFileChange(prepared);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Could not process your lab result file. Please try a smaller PDF or clear photo.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-4 pt-2">
      {/* Header & No-Face-to-Face / No-Camera Assurance */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d92140]">
          Typewritten Lab Result Interpretation
        </div>
        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#181d25]">
          Upload your lab results for typewritten doctor review
        </h3>
        <p className="rounded-2xl border border-[#fecdd6] bg-[#fff5f7] px-4 py-3 text-xs leading-relaxed text-[#9f1239]">
          <strong className="font-semibold">100% Typewritten · No Face-to-Face · No Camera Needed:</strong>{' '}
          A PRC-licensed physician will review your uploaded or typed laboratory results and send back a clear, typewritten interpretation report via email and your MedNote download link.
        </p>
      </div>

      {/* Private Lab Result Upload Box */}
      <div className="rounded-2xl border border-dashed border-[#fda4b4] bg-[#fbfbfc] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff1f3] text-[#d92140]">
              <FileUp className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#181d25]">
                Upload Lab Result (PDF or Photo)
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                PDF (&le;5 MB) or clear JPG/PNG photo (auto-compressed). Optional if you type your values in the notes box below.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d92140] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#be1936] disabled:opacity-65 shrink-0"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isProcessing
                ? 'Processing...'
                : uploadedFile
                  ? 'Replace File'
                  : 'Choose File'}
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {uploadError && (
          <p role="alert" className="text-xs font-medium text-[#be1936]">
            {uploadError}
          </p>
        )}

        {uploadedFile && (
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="font-semibold text-[#181d25] truncate">
                  {uploadedFile.fileName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onFileChange(null)}
                className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
            {uploadedFile.mimeType.startsWith('image/') && (
              <img
                src={uploadedFile.dataUrl}
                alt="Preview of uploaded lab result"
                className="max-h-48 w-auto rounded-lg border border-slate-200 object-contain"
              />
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            Encrypted upload accessible only to your reviewing clinic physician (RA 10173).
          </span>
        </div>
      </div>

      {/* Optional Category Selection */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#181d25]">
            Which test result(s) are included?
          </span>
          <span className="text-xs font-semibold text-[#d92140] font-mono-tabular">
            {value.selectedLabs.length} selected
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {LAB_RESULT_CATEGORIES.map((category) => {
            const checked = value.selectedLabs.includes(category);
            return (
              <button
                key={category}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleCategory(category)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] ${
                  checked
                    ? 'border-[#d92140] bg-[#fff5f7] text-[#be1936]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#fecdd6]'
                }`}
              >
                <span className="leading-snug">{category}</span>
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    checked
                      ? 'border-[#d92140] bg-[#d92140] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {checked && <Check className="h-3 w-3 stroke-[2.75]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
