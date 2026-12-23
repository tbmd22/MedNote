import { ArrowLeft, Lock } from 'lucide-react';
import {
  CLINIC_INFO,
  CLINIC_LOGO_PATH,
  MEDNOTE_LOGO_PATH,
} from '../config/mednoteConfig';

interface HeaderProps {
  activeView: 'patient' | 'doctor';
  onBackToPatient: () => void;
  onLockPortal: () => void;
}

export function Header({
  activeView,
  onBackToPatient,
  onLockPortal,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 h-14 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-3 sm:px-6">
        {/* Left: Blended Burgo Healthcare Clinic + Red MedNote Logo Lockup */}
        <button
          type="button"
          onClick={onBackToPatient}
          className="flex min-w-0 items-center gap-2 sm:gap-2.5 text-left rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
        >
          <img
            src={CLINIC_LOGO_PATH}
            alt={CLINIC_INFO.clinicName}
            referrerPolicy="no-referrer"
            className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 rounded-lg border border-slate-200 object-cover"
          />
          <span className="text-[12px] sm:text-sm font-bold tracking-tight text-[#181d25] whitespace-nowrap truncate">
            {CLINIC_INFO.clinicName}
          </span>

          <span
            className="mx-0.5 h-5 w-px bg-slate-200 shrink-0"
            aria-hidden="true"
          />

          <img
            src={MEDNOTE_LOGO_PATH}
            alt={CLINIC_INFO.brandName}
            referrerPolicy="no-referrer"
            className="h-5 sm:h-6 w-auto shrink-0 object-contain"
          />
        </button>

        {/* Right: Clean quiet label in Patient View; controls only inside Doctor Portal */}
        <div className="flex items-center gap-2 shrink-0">
          {activeView === 'patient' ? (
            <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
              100% Written Assessment
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={onBackToPatient}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#181d25] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Patient View</span>
              </button>
              <button
                type="button"
                onClick={onLockPortal}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-[#fff1f3] hover:text-[#d92140] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lock</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
