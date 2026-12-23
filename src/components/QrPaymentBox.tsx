import { useState } from 'react';
import { QrCode } from 'lucide-react';
import { PAYMENT_APPS, QR_PAYMENT_IMAGE_PATH } from '../config/mednoteConfig';
import type { PaymentApp } from '../types/mednote';
import { formatPhp } from '../utils/dateAndId';

interface QrPaymentBoxProps {
  selectedServiceName: string;
  fee: number;
  paymentApp: PaymentApp;
  referenceNumber: string;
  onPaymentAppChange: (app: PaymentApp) => void;
  onReferenceNumberChange: (ref: string) => void;
}

export function QrPaymentBox({
  selectedServiceName,
  fee,
  paymentApp,
  referenceNumber,
  onPaymentAppChange,
  onReferenceNumberChange,
}: QrPaymentBoxProps) {
  const [qrImageError, setQrImageError] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5">
      {/* Header matching Screenshot 2 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div>
          <h3 className="text-base font-bold text-[#181d25]">Payment</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Scan QR to pay · {selectedServiceName}
          </p>
        </div>
        <div className="inline-flex items-baseline gap-1.5 rounded-xl bg-[#d92140] px-3.5 py-2 text-white whitespace-nowrap shrink-0">
          <span className="text-sm font-bold font-mono-tabular">
            {formatPhp(fee)}
          </span>
          <span className="text-[11px] font-medium opacity-90">Total Fee</span>
        </div>
      </div>

      {/* Centered QR Frame with viewfinder corners — displays ONLY QR code + MedNote */}
      <div className="flex flex-col items-center justify-center">
        <div className="relative rounded-2xl border border-slate-200/80 bg-[#fbfbfc] p-4 sm:p-5">
          {/* Viewfinder corner marks */}
          <span className="pointer-events-none absolute left-2 top-2 h-4 w-4 rounded-tl-lg border-l-2 border-t-2 border-slate-300" aria-hidden="true" />
          <span className="pointer-events-none absolute right-2 top-2 h-4 w-4 rounded-tr-lg border-r-2 border-t-2 border-slate-300" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-2 left-2 h-4 w-4 rounded-bl-lg border-b-2 border-l-2 border-slate-300" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-2 right-2 h-4 w-4 rounded-br-lg border-b-2 border-r-2 border-slate-300" aria-hidden="true" />

          {!qrImageError ? (
            <img
              src={QR_PAYMENT_IMAGE_PATH}
              alt="MedNote payment QR code"
              referrerPolicy="no-referrer"
              onError={() => setQrImageError(true)}
              className="h-44 w-44 sm:h-48 sm:w-48 rounded-lg object-contain bg-white"
            />
          ) : (
            <div
              className="flex h-44 w-44 flex-col items-center justify-center rounded-lg border border-dashed border-[#fecdd6] bg-[#fff1f3] p-3"
              aria-label="MedNote QR Code"
            >
              <QrCode className="h-16 w-16 text-[#d92140]" aria-hidden="true" />
              <span className="mt-1.5 text-[11px] font-semibold text-[#be1936]">
                QR Code
              </span>
            </div>
          )}
        </div>
        <div className="mt-2.5 text-sm font-bold tracking-tight text-[#181d25]">
          MedNote
        </div>
      </div>

      {/* Segmented Payment App selector */}
      <div className="space-y-3">
        <div>
          <span className="block text-xs font-semibold text-[#181d25] mb-1.5">
            Payment App Used <span className="text-[#d92140]">*</span>
          </span>
          <div
            className="grid grid-cols-1 gap-1.5 rounded-xl bg-slate-100 p-1 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Payment App Used"
          >
            {PAYMENT_APPS.map((app) => {
              const selected = paymentApp === app;
              const shortLabel = app === 'Bank Transfer (QR Ph)' ? 'QR Ph / Bank' : app;
              return (
                <button
                  key={app}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onPaymentAppChange(app)}
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] ${
                    selected
                      ? 'bg-white text-[#181d25] shadow-xs'
                      : 'text-slate-600 hover:text-[#181d25]'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="payment-ref"
            className="block text-xs font-semibold text-[#181d25] mb-1.5"
          >
            Transaction Reference Number <span className="text-[#d92140]">*</span>
          </label>
          <input
            id="payment-ref"
            type="text"
            required
            maxLength={100}
            value={referenceNumber}
            onChange={(e) => onReferenceNumberChange(e.target.value)}
            placeholder="e.g., 9041827519032"
            className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2 text-sm text-[#181d25] font-mono-tabular placeholder:font-sans placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Double-check your reference number before submitting so your payment is verified without delay.
          </p>
        </div>
      </div>
    </div>
  );
}
