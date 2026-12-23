import { useState } from 'react';
import {
  ArrowRight,
  FileCheck2,
  FileSearch,
  FileText,
  FlaskConical,
  Lock,
} from 'lucide-react';
import {
  CLINIC_INFO,
  CLINIC_LOGO_PATH,
  MEDNOTE_LOGO_PATH,
  OFFICIAL_SERVICE_DISCLAIMERS,
} from '../config/mednoteConfig';
import type { ServiceId } from '../types/mednote';
import { formatPhp, getServiceById } from '../utils/dateAndId';

type SampleServiceId = Exclude<ServiceId, 'pregnancy_lab'>;

interface SampleDocumentsSectionProps {
  onSelectService: (serviceId: SampleServiceId) => void;
}

interface SampleDocContent {
  id: SampleServiceId;
  tabLabel: string;
  refId: string;
  dateLabel: string;
  patientName: string;
  ageSex: string;
  introText?: string;
  labsHeading?: string;
  labs?: string[];
  findingsLabel: string;
  findingsText: string;
  statusLabel?: string;
  statusText?: string;
  remarksLabel: string;
  remarksText: string;
}

const SAMPLE_DOCS: SampleDocContent[] = [
  {
    id: 'medcert',
    tabLabel: 'Medical Certificate',
    refId: 'MN-SAMPLE01',
    dateLabel: 'Sample Date',
    patientName: 'Dela Cruz, Juan S. (Sample)',
    ageSex: '29 / Male',
    introText:
      'This is to certify that the patient named above underwent an asynchronous written clinical assessment via MedNote based on submitted clinical history and symptom evaluation.',
    findingsLabel: 'Clinical Findings / Impression',
    findingsText: 'Acute Viral Upper Respiratory Tract Infection (URI)',
    statusLabel: 'Work / School Recommendation',
    statusText: 'Advised two (2) days of rest to recover and avoid transmission.',
    remarksLabel: 'Recommendations & Remarks',
    remarksText:
      'Advised adequate rest, oral hydration, and symptomatic care for fever. Seek prompt in-person evaluation if high persistent fever, shortness of breath, or chest pain develops.',
  },
  {
    id: 'fit_to_work',
    tabLabel: 'Fit-to-Work',
    refId: 'MN-SAMPLE02',
    dateLabel: 'Sample Date',
    patientName: 'Reyes, Maria L. (Sample)',
    ageSex: '32 / Female',
    introText:
      'This is to certify that the patient named above underwent an asynchronous written clinical review via MedNote based on self-reported recovery and clinical history.',
    findingsLabel: 'Clinical Findings / Impression',
    findingsText:
      'Resolved Acute Gastroenteritis; clinically stable, afebrile, and tolerating regular oral intake.',
    statusLabel: 'Medical Clearance Statement',
    statusText: 'Physically FIT TO RETURN TO WORK effective immediately.',
    remarksLabel: 'Recommendations & Remarks',
    remarksText:
      'No contagious gastrointestinal symptoms reported at time of evaluation. Continue proper hydration and balanced nutrition. For safety-sensitive roles, correlate with mandatory in-person exam if required by employer.',
  },
  {
    id: 'lab_request',
    tabLabel: 'Lab Request',
    refId: 'MN-SAMPLE03',
    dateLabel: 'Sample Date',
    patientName: 'Santos, Carlo M. (Sample)',
    ageSex: '36 / Male',
    labsHeading: 'Requested Laboratory & Diagnostic Examinations',
    labs: [
      'Complete Blood Count (CBC)',
      'Urinalysis',
      'Fasting Blood Sugar (FBS)',
      'Lipid Profile',
      'Creatinine / BUN',
      'SGPT (ALT) / SGOT (AST)',
    ],
    findingsLabel: 'Clinical Indication / Impression',
    findingsText: 'Routine Annual Wellness & General Health Screening',
    remarksLabel: 'Preparation & Physician Remarks',
    remarksText:
      'Please fast for 8–10 hours overnight (plain water allowed) before blood extraction for FBS and Lipid Profile. Submit official results for typewritten interpretation.',
  },
  {
    id: 'lab_interpretation',
    tabLabel: 'Lab Interpretation',
    refId: 'MN-SAMPLE04',
    dateLabel: 'Sample Date',
    patientName: 'Garcia, Ana P. (Sample)',
    ageSex: '41 / Female',
    introText:
      'This typewritten laboratory result interpretation was prepared asynchronously by a PRC-licensed physician (no face-to-face visit or video consultation conducted) based on the submitted results and clinical history.',
    labsHeading: 'Reviewed Laboratory / Diagnostic Categories',
    labs: ['Complete Blood Count (CBC)', 'Urinalysis', 'Blood Sugar (FBS / HbA1c)', 'Lipid Profile'],
    findingsLabel: 'Summary of Findings / Key Lab Values',
    findingsText:
      'CBC and Urinalysis are within standard reference limits. Fasting Blood Sugar (FBS) and LDL cholesterol are mildly above target values compared with laboratory reference ranges.',
    statusLabel: 'Overall Interpretation Status',
    statusText: 'Mild metabolic elevation — lifestyle changes & follow-up advised.',
    remarksLabel: 'Clinical Explanation, Recommendations & Next Steps',
    remarksText:
      'Limit refined sugars, sweetened drinks, and fried foods; aim for 150 minutes of brisk activity weekly. Repeat FBS, HbA1c, and Lipid Profile in 3 months, or consult a physician in person if you wish to discuss further evaluation.',
  },
];

const SAMPLE_ICONS: Record<SampleServiceId, typeof FileText> = {
  medcert: FileText,
  fit_to_work: FileCheck2,
  lab_request: FlaskConical,
  lab_interpretation: FileSearch,
};

export function SampleDocumentsSection({
  onSelectService,
}: SampleDocumentsSectionProps) {
  const [activeId, setActiveId] = useState<SampleServiceId>('medcert');

  const activeDoc =
    SAMPLE_DOCS.find((doc) => doc.id === activeId) ?? SAMPLE_DOCS[0];
  const service = getServiceById(activeDoc.id);

  const handleRequestThis = () => {
    onSelectService(activeDoc.id);
    const el = document.getElementById('service-selector');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="sample-documents"
      aria-labelledby="sample-documents-heading"
      className="no-print scroll-mt-16 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d92140]">
            Sample Format Preview
          </div>
          <h2
            id="sample-documents-heading"
            className="text-base sm:text-lg font-bold text-[#181d25] text-balance"
          >
            Examples of each document you&apos;ll receive
          </h2>
          <p className="text-xs text-slate-500">
            Fictional patient entries with physician name, signature, and PRC license redacted for privacy.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRequestThis}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-[#fff1f3] px-4 py-2 text-xs font-semibold text-[#be1936] transition-colors hover:bg-[#ffe4e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] sm:self-auto whitespace-nowrap"
        >
          <span>Request {activeDoc.tabLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 4-Document Segmented Tab Selector */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 sm:grid-cols-4"
        role="tablist"
        aria-label="Sample document types"
      >
        {SAMPLE_DOCS.map((doc) => {
          const Icon = SAMPLE_ICONS[doc.id];
          const isActive = doc.id === activeId;
          return (
            <button
              key={doc.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(doc.id)}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] ${
                isActive
                  ? 'bg-white text-[#181d25] shadow-xs'
                  : 'text-slate-600 hover:text-[#181d25]'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive ? 'text-[#d92140]' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{doc.tabLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Framed Redacted Document Paper Showcase */}
      <div className="rounded-2xl bg-[#f3f4f7] p-3 sm:p-6">
        <article
          className="mx-auto w-full max-w-[720px] rounded-2xl border border-slate-200 bg-white p-5 sm:p-9 text-[#181d25] shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
          aria-label={`Redacted sample of ${service.title}`}
        >
          {/* Letterhead */}
          <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src={CLINIC_LOGO_PATH}
                  alt={CLINIC_INFO.clinicName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-lg border border-slate-200 object-cover"
                />
                <div>
                  <div className="text-sm sm:text-base font-bold tracking-tight text-[#181d25]">
                    {CLINIC_INFO.clinicName}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span>Powered by</span>
                    <img
                      src={MEDNOTE_LOGO_PATH}
                      alt={CLINIC_INFO.brandName}
                      referrerPolicy="no-referrer"
                      className="h-3.5 w-auto object-contain"
                    />
                  </div>
                </div>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Republic of the Philippines · Asynchronous Written Clinical Review
              </p>
            </div>

            <div className="text-left sm:text-right text-[11px] text-slate-500">
              <div className="font-semibold text-[#181d25]">
                {service.shortTitle} · {formatPhp(service.fee)}
              </div>
              <div className="mt-0.5 font-mono-tabular">
                Ref. <span className="font-bold text-[#181d25]">{activeDoc.refId}</span>
              </div>
              <div className="mt-0.5">
                Redacted Sample Copy
              </div>
            </div>
          </header>

          {/* Document Title */}
          <div className="my-5 text-center space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#d92140]">
              Sample Example · Physician Details Redacted
            </div>
            <h3 className="font-doc-serif text-lg sm:text-xl font-semibold tracking-tight text-[#181d25]">
              {service.documentTitle}
            </h3>
            <div className="mx-auto h-0.5 w-16 rounded-full bg-[#d92140]" aria-hidden="true" />
          </div>

          {/* Patient Metadata Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#fbfbfc] divide-y divide-slate-200 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-0.5">
              <span className="sm:col-span-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Patient Name
              </span>
              <span className="sm:col-span-8 font-bold text-[#181d25]">
                {activeDoc.patientName}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-0.5">
              <span className="sm:col-span-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Age / Sex
              </span>
              <span className="sm:col-span-8 font-medium text-[#181d25]">
                {activeDoc.ageSex}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 px-3.5 py-2 gap-0.5">
              <span className="sm:col-span-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Contact
              </span>
              <span className="sm:col-span-8 font-mono-tabular text-slate-500">
                09XX ••• XXXX · sample@email.com
              </span>
            </div>
          </div>

          {/* Document Body */}
          <div className="mt-4 space-y-3.5 text-xs sm:text-[13px] leading-relaxed text-slate-700">
            {activeDoc.introText && (
              <p>
                {activeDoc.id === 'medcert' || activeDoc.id === 'fit_to_work' ? (
                  <>
                    <span className="block font-doc-serif text-sm text-[#181d25] mb-1.5">
                      To Whom It May Concern:
                    </span>
                    {activeDoc.introText}
                  </>
                ) : (
                  activeDoc.introText
                )}
              </p>
            )}

            {activeDoc.labs && activeDoc.labs.length > 0 && (
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {activeDoc.labsHeading}
                </h4>
                {activeDoc.id === 'lab_request' ? (
                  <ol className="grid grid-cols-1 gap-1 sm:grid-cols-2 pl-4 list-decimal text-xs text-[#181d25]">
                    {activeDoc.labs.map((lab) => (
                      <li key={lab} className="leading-snug pr-2">
                        {lab}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 pl-4 list-disc text-xs text-[#181d25]">
                    {activeDoc.labs.map((lab) => (
                      <li key={lab}>{lab}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                {activeDoc.findingsLabel}
              </h4>
              <p className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-[13px] text-[#181d25]">
                {activeDoc.findingsText}
              </p>
            </div>

            {activeDoc.statusLabel && activeDoc.statusText && (
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {activeDoc.statusLabel}
                </h4>
                <p className="rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold text-[#181d25]">
                  {activeDoc.statusText}
                </p>
              </div>
            )}

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                {activeDoc.remarksLabel}
              </h4>
              <p className="text-xs sm:text-[13px] text-slate-700">
                {activeDoc.remarksText}
              </p>
            </div>
          </div>

          {/* Standard Official Disclaimer */}
          <div className="mt-5 rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2.5 text-[10px] leading-relaxed text-slate-600">
            <span className="font-bold uppercase tracking-wider text-slate-700">
              Disclaimer:{' '}
            </span>
            {OFFICIAL_SERVICE_DISCLAIMERS[activeDoc.id]}
          </div>

          {/* Redacted Signature Footer */}
          <footer className="mt-5 border-t border-slate-200 pt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xs text-[10px] leading-relaxed text-slate-500 space-y-1">
              <div className="inline-flex items-center gap-1 font-semibold text-slate-600">
                <Lock className="h-3 w-3 text-[#d92140]" aria-hidden="true" />
                <span>Clinician details hidden in public sample</span>
              </div>
              <p>
                Official issued copies carry the attending physician&apos;s verified name, signature, PRC license number, and unique Reference ID.
              </p>
            </div>

            <div className="min-w-[220px] space-y-1.5 text-left sm:text-right">
              {/* Redacted Signature Block */}
              <div className="flex h-10 items-end sm:justify-end">
                <span
                  aria-label="Physician signature redacted"
                  className="inline-flex h-7 w-36 items-center justify-center rounded-md bg-slate-800 px-2 text-[9px] font-mono-tabular font-semibold uppercase tracking-widest text-slate-200 select-none"
                >
                  Signature Redacted
                </span>
              </div>

              <div className="border-t border-slate-800 pt-1.5 space-y-1">
                {/* Redacted Physician Name */}
                <div className="flex items-center sm:justify-end gap-1.5">
                  <span
                    aria-label="Attending physician name redacted"
                    className="inline-flex h-4 w-44 items-center rounded bg-slate-800 px-1.5 text-[9px] font-mono-tabular font-medium tracking-wider text-slate-200 select-none"
                  >
                    DR. [NAME REDACTED], MD
                  </span>
                </div>
                {/* Redacted PRC License Number */}
                <div className="flex items-center sm:justify-end gap-1.5 text-[10px] text-slate-600 font-mono-tabular">
                  <span>PRC License No.:</span>
                  <span
                    aria-label="PRC license number redacted"
                    className="inline-flex h-4 w-20 items-center justify-center rounded bg-slate-700 px-1 text-[9px] font-semibold tracking-widest text-slate-100 select-none"
                  >
                    REDACTED
                  </span>
                </div>
              </div>
            </div>
          </footer>
        </article>
      </div>
    </section>
  );
}
