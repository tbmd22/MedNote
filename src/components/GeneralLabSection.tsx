import {
  Activity,
  Droplets,
  FlaskConical,
  ScanLine,
  TestTube2,
} from 'lucide-react';
import {
  DEFAULT_SELECTED_GENERAL_LABS,
  GENERAL_MEDICINE_LABS,
  type GeneralLabOption,
} from '../config/mednoteConfig';
import type { LabRequestDetails } from '../types/mednote';

interface GeneralLabSectionProps {
  value: LabRequestDetails;
  onChange: (next: LabRequestDetails) => void;
}

function getCategoryIcon(category: GeneralLabOption['category']) {
  switch (category) {
    case 'Blood':
      return Droplets;
    case 'Urine & Stool':
      return TestTube2;
    case 'Imaging & Heart':
      return ScanLine;
    case 'Thyroid & Electrolytes':
      return Activity;
    case 'Metabolic':
    default:
      return FlaskConical;
  }
}

export function GeneralLabSection({ value, onChange }: GeneralLabSectionProps) {
  const toggleLab = (labName: string) => {
    const exists = value.selectedLabs.includes(labName);
    const nextLabs = exists
      ? value.selectedLabs.filter((item) => item !== labName)
      : [...value.selectedLabs, labName];
    onChange({ selectedLabs: nextLabs });
  };

  const handleSelectCommon = () => {
    onChange({ selectedLabs: [...DEFAULT_SELECTED_GENERAL_LABS] });
  };

  const handleSelectAll = () => {
    onChange({ selectedLabs: GENERAL_MEDICINE_LABS.map((l) => l.name) });
  };

  const handleClearAll = () => {
    onChange({ selectedLabs: [] });
  };

  return (
    <div className="space-y-4 pt-2">
      {/* Header matching MedNote crimson aesthetic */}
      <div className="space-y-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d92140]">
          General Medicine Lab Request
        </div>
        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#181d25]">
          Select your laboratory &amp; diagnostic tests
        </h3>
        <p className="text-xs text-slate-600">
          Toggle the tests you need below. If a test is not listed, you can mention it in the notes field right below.
        </p>
      </div>

      {/* Tests List with Crimson Toggle Switches */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#181d25]">Available Tests &amp; Scans</span>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-[#d92140] font-mono-tabular">
              {value.selectedLabs.length} selected
            </span>
            <button
              type="button"
              onClick={handleSelectCommon}
              className="font-medium text-slate-600 hover:text-[#d92140] underline-offset-2 hover:underline"
            >
              Common panel
            </button>
            {value.selectedLabs.length < GENERAL_MEDICINE_LABS.length && (
              <button
                type="button"
                onClick={handleSelectAll}
                className="font-medium text-slate-600 hover:text-[#d92140] underline-offset-2 hover:underline"
              >
                Select all
              </button>
            )}
            {value.selectedLabs.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="font-medium text-slate-500 hover:text-[#be1936] underline-offset-2 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {GENERAL_MEDICINE_LABS.map((lab) => {
            const checked = value.selectedLabs.includes(lab.name);
            const Icon = getCategoryIcon(lab.category);
            return (
              <button
                key={lab.name}
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => toggleLab(lab.name)}
                className={`flex min-h-[62px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] ${
                  checked
                    ? 'border-[#fecdd6] bg-[#fffafb]'
                    : 'border-slate-200/80 bg-[#f8f9fb] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      checked
                        ? 'bg-[#fff1f3] text-[#d92140]'
                        : 'bg-slate-200/60 text-slate-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-semibold text-[#181d25] leading-snug">
                      {lab.name}
                    </div>
                    <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                      {lab.note}
                    </div>
                  </div>
                </div>

                {/* Crimson iOS-style toggle switch */}
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
                    checked ? 'bg-[#d92140]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      checked ? 'translate-x-[22px]' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
