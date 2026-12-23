import { useMemo, useState, type FormEvent } from 'react';
import { FileCheck, FileDown, FileText, Loader2, Printer, Search } from 'lucide-react';
import { formatFirebaseQuotaOrPermissionMessage } from '../firebase';
import {
  lookupPatientReleaseById,
  refreshLocalRequestsFromCloud,
} from '../services/mednoteFirestore';
import type { MedNoteRequest } from '../types/mednote';
import { formatClinicalDate, formatPhp } from '../utils/dateAndId';
import { DocumentSheet } from './DocumentSheet';

interface PatientLookupProps {
  requests: MedNoteRequest[];
  onStartNewRequest: () => void;
  onSyncLocalRequests?: (updated: MedNoteRequest[]) => void;
}

const REFERENCE_ID_PATTERN = /^[A-Za-z0-9_-]{4,32}$/;

export function PatientLookup({
  requests,
  onStartNewRequest,
  onSyncLocalRequests,
}: PatientLookupProps) {
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cloudResults, setCloudResults] = useState<MedNoteRequest[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const matches = useMemo(() => {
    const q = submittedQuery.trim().toLowerCase();
    if (q.length < 2) return [];

    const combined = new Map<string, MedNoteRequest>();
    for (const item of requests) {
      combined.set(item.id, item);
    }
    for (const item of cloudResults) {
      const existing = combined.get(item.id);
      combined.set(item.id, existing ? { ...existing, ...item } : item);
    }

    return Array.from(combined.values()).filter((req) => {
      const idMatch = req.id.toLowerCase() === q || req.id.toLowerCase().includes(q);
      const nameMatch = req.fullName.toLowerCase().includes(q);
      return idMatch || nameMatch;
    });
  }, [requests, cloudResults, submittedQuery]);

  const activeDocument = useMemo(() => {
    if (matches.length === 0) return null;
    if (selectedId) {
      return matches.find((m) => m.id === selectedId) ?? matches[0];
    }
    return matches[0];
  }, [matches, selectedId]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    setSubmittedQuery(cleaned);
    setSelectedId(null);
    setSearchError('');

    if (cleaned.length < 2) {
      return;
    }

    setIsSearching(true);
    try {
      const nextCloudResults: MedNoteRequest[] = [];

      // Exact Reference ID lookup across devices (e.g., MN-48K9P2)
      if (REFERENCE_ID_PATTERN.test(cleaned)) {
        const remote = await lookupPatientReleaseById(cleaned);
        if (remote) {
          nextCloudResults.push(remote);
        }
      }

      // Refresh any matching locally submitted requests so status/issued docs stay up to date
      const qLower = cleaned.toLowerCase();
      const localMatches = requests.filter(
        (req) =>
          req.id.toLowerCase().includes(qLower) ||
          req.fullName.toLowerCase().includes(qLower)
      );

      if (localMatches.length > 0) {
        const refreshed = await refreshLocalRequestsFromCloud(localMatches);
        for (const item of refreshed) {
          if (!nextCloudResults.some((c) => c.id === item.id)) {
            nextCloudResults.push(item);
          }
        }
        if (onSyncLocalRequests) {
          const refreshedMap = new Map(refreshed.map((r) => [r.id, r]));
          onSyncLocalRequests(requests.map((r) => refreshedMap.get(r.id) ?? r));
        }
      }

      setCloudResults(nextCloudResults);
    } catch (error) {
      setSearchError(formatFirebaseQuotaOrPermissionMessage(error));
    } finally {
      setIsSearching(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const uploadedFile =
    activeDocument?.status === 'Issued' ? activeDocument.uploadedSignedDocument : undefined;

  return (
    <div className="space-y-6">
      {/* Search Card (hidden on print) */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs space-y-5">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#181d25]">
            Download Your Certificate or Request
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Enter your reference number (e.g.,{' '}
            <span className="font-mono-tabular font-medium text-[#181d25]">MN-48K9P2</span>) to check live status and download your PDF from any device, or search by name on this browser.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter MN-XXXXXX reference number or full name"
              aria-label="Reference number or full name"
              className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-[#181d25] placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#be1936] disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] whitespace-nowrap shrink-0"
          >
            {isSearching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Searching...</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Find Document</span>
              </>
            )}
          </button>
        </form>

        {searchError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            {searchError}
          </div>
        )}

        {/* Search Results */}
        {submittedQuery.trim().length > 0 && submittedQuery.trim().length < 2 && (
          <p className="text-xs font-medium text-rose-600">
            Please enter at least 2 characters of your reference number or name.
          </p>
        )}

        {!isSearching && submittedQuery.trim().length >= 2 && matches.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-2.5">
            <p className="text-sm font-semibold text-[#181d25]">
              No matching request or certificate found
            </p>
            <p className="mx-auto max-w-md text-xs text-slate-600 leading-relaxed">
              Double-check your reference code (
              <span className="font-mono-tabular">MN-XXXXXX</span>). If you submitted on a different phone or browser, enter your exact Reference Number for privacy protection under RA 10173.
            </p>
            <button
              type="button"
              onClick={onStartNewRequest}
              className="mt-1 inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#fecdd6] bg-white px-4 py-2 text-xs font-semibold text-[#d92140] hover:bg-[#fff1f3]"
            >
              Submit a New Request
            </button>
          </div>
        )}

        {matches.length > 0 && (
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Found <strong className="text-[#181d25]">{matches.length}</strong>{' '}
                {matches.length === 1 ? 'record' : 'records'}
              </span>
              <span>Select a record below to preview or download</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {matches.map((req) => {
                const isSelected = activeDocument?.id === req.id;
                const isIssued = req.status === 'Issued';
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedId(req.id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? 'border-[#d92140] bg-[#fff5f7] ring-1 ring-[#d92140]/20'
                        : 'border-slate-200 bg-white hover:border-[#fda4b4]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs font-bold text-[#d92140] font-mono-tabular">
                        {req.id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          isIssued
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isIssued ? 'Issued · Signed PDF Ready' : 'Pending Review (Draft)'}
                      </span>
                    </div>

                    <div className="text-sm font-bold text-[#181d25]">
                      {req.fullName}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-600 w-full">
                      <span>{req.serviceName}</span>
                      <span className="font-mono-tabular font-semibold text-[#181d25]">
                        {formatPhp(req.fee)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Submitted {formatClinicalDate(req.createdAt)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Selected Document Preview & Download CTA */}
      {activeDocument && (
        <div className="space-y-4">
          {uploadedFile ? (
            <section className="no-print rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                    <FileCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#181d25]">
                      Signed Certificate Ready for Download
                    </div>
                    <div className="text-xs text-slate-600">
                      {uploadedFile.fileName} · Ref: {activeDocument.id}
                    </div>
                  </div>
                </div>

                <a
                  href={uploadedFile.dataUrl}
                  download={uploadedFile.fileName}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#be1936] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  <span>Download Signed Certificate</span>
                </a>
              </div>

              {uploadedFile.mimeType.startsWith('image/') ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <img
                    src={uploadedFile.dataUrl}
                    alt={`Signed certificate for ${activeDocument.fullName}`}
                    className="mx-auto max-h-[640px] w-auto rounded-lg object-contain"
                  />
                </div>
              ) : uploadedFile.mimeType === 'application/pdf' ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <iframe
                    src={uploadedFile.dataUrl}
                    title={`Signed certificate PDF for ${activeDocument.fullName}`}
                    className="h-[520px] w-full"
                  />
                </div>
              ) : null}
            </section>
          ) : (
            <>
              <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff1f3] text-[#d92140] border border-[#fecdd6]">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#181d25]">
                      {activeDocument.status === 'Issued'
                        ? 'Official Signed Document Ready'
                        : 'Request Draft Preview (Pending Physician Review)'}
                    </div>
                    <div className="text-xs text-slate-600">
                      {activeDocument.status === 'Issued'
                        ? 'Your verified document includes physician credentials and signature.'
                        : 'Once reviewed and issued by a physician, your official signed copy will appear here.'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#be1936] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                >
                  {activeDocument.status === 'Issued' ? (
                    <>
                      <FileDown className="h-4 w-4" aria-hidden="true" />
                      <span>Download / Print Official PDF</span>
                    </>
                  ) : (
                    <>
                      <Printer className="h-4 w-4" aria-hidden="true" />
                      <span>Download / Print Request Draft</span>
                    </>
                  )}
                </button>
              </div>

              <section className="print-only-container">
                <DocumentSheet
                  request={activeDocument}
                  mode={activeDocument.status === 'Issued' ? 'official' : 'draft'}
                />
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
