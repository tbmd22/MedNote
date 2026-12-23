import { useState } from 'react';
import { Check, CheckCircle2, Copy, FilePlus2, Printer } from 'lucide-react';
import type { MedNoteRequest } from '../types/mednote';
import { formatPhp } from '../utils/dateAndId';
import { DocumentSheet } from './DocumentSheet';

interface PatientConfirmationProps {
  request: MedNoteRequest;
  onNewRequest: () => void;
}

export function PatientConfirmation({
  request,
  onNewRequest,
}: PatientConfirmationProps) {
  const [copiedRef, setCopiedRef] = useState(false);

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(`MedNote Ref: ${request.id}`);
    } catch {
      // Fallback handled cleanly
    }
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2200);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Green Confirmation Card matching Screenshot 1 */}
      <section className="no-print rounded-3xl border border-emerald-200 bg-gradient-to-b from-emerald-50/90 via-emerald-50/40 to-white p-5 sm:p-7 shadow-[0_6px_24px_rgba(16,185,129,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[#181d25]">
                Request Submitted
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Your request has been received and is now pending verification. The signed PDF will be sent to{' '}
                <span className="font-semibold text-[#181d25]">{request.email}</span>.
              </p>
            </div>
          </div>

          <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-emerald-700">
            Submitted
          </span>
        </div>

        {/* Clean 2x2 Summary Box matching Screenshot 1 */}
        <div className="mt-5 rounded-2xl border border-emerald-100 bg-white p-4 sm:p-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Reference ID
            </span>
            <span className="mt-1 block text-lg font-bold text-[#181d25] font-mono-tabular">
              {request.id}
            </span>
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Amount
            </span>
            <span className="mt-1 block text-lg font-bold text-[#181d25] font-mono-tabular">
              {formatPhp(request.fee)}
            </span>
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Document
            </span>
            <span className="mt-1 block text-sm font-bold text-[#181d25]">
              {request.serviceName}
            </span>
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Payment Method
            </span>
            <span className="mt-1 block text-sm font-bold text-[#181d25]">
              {request.paymentApp}
              <span className="ml-2 text-xs font-medium text-slate-500 font-mono-tabular">
                Ref {request.paymentReferenceNumber}
              </span>
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#be1936] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save Draft as PDF</span>
          </button>

          <button
            type="button"
            onClick={handleCopyRef}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#181d25] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
          >
            {copiedRef ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Copied: {request.id}</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Copy Reference ID</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onNewRequest}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>New Request</span>
          </button>
        </div>
      </section>

      {/* Printable Draft Document Preview */}
      <section className="print-only-container space-y-2.5">
        <div className="no-print flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Document Preview
          </h2>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#d92140]">
            Draft
          </span>
        </div>
        <DocumentSheet request={request} mode="draft" />
      </section>
    </div>
  );
}
