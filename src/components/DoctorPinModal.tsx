import { useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';
import { DEMO_PIN } from '../config/mednoteConfig';

interface DoctorPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function DoctorPinModal({
  isOpen,
  onClose,
  onSuccess,
}: DoctorPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.trim() === DEMO_PIN) {
      setPin('');
      setError('');
      onSuccess();
    } else {
      setError('Incorrect PIN.');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doctor-pin-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff1f3] text-[#d92140]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="doctor-pin-title" className="text-base font-bold text-[#181d25]">
                Authorized Access
              </h2>
              <p className="text-xs text-slate-500">
                Clinic staff verification
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#181d25]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="portal-pin-input"
              className="block text-xs font-semibold text-[#181d25] mb-1.5"
            >
              Enter Portal PIN
            </label>
            <input
              id="portal-pin-input"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              placeholder="••••"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2 text-base tracking-widest text-[#181d25] font-mono-tabular focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-[#d92140]" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#181d25]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#d92140] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#be1936] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
            >
              Access Portal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
