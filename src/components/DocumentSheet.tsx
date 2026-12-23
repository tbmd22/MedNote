import { Info } from 'lucide-react';
import {
  CLINIC_INFO,
  CLINIC_LOGO_PATH,
  MEDNOTE_LOGO_PATH,
  OFFICIAL_SERVICE_DISCLAIMERS,
} from '../config/mednoteConfig';
import type { DoctorIssuanceData, MedNoteRequest } from '../types/mednote';
import { formatClinicalDate, getServiceById } from '../utils/dateAndId';

interface DocumentSheetProps {
  request: MedNoteRequest;
  mode: 'draft' | 'official';
  doctorDataOverride?: DoctorIssuanceData;
}

export function DocumentSheet({
  request,
  mode,
  doctorDataOverride,
}: DocumentSheetProps) {
  const service = getServiceById(request.serviceId);
  const doctorData = doctorDataOverride ?? request.doctorData;
  const isOfficial = mode === 'official';
  const displayDate =
    isOfficial && doctorData?.issuedAt
      ? formatClinicalDate(doctorData.issuedAt)
      : formatClinicalDate(request.createdAt);

  const isLabRequest =
    request.serviceId === 'lab_request' || request.serviceId === 'pregnancy_lab';
  const isLabInterpretation = request.serviceId === 'lab_interpretation';

  const selectedLabs =
    request.labRequest?.selectedLabs ?? request.prenatal?.selectedLabs ?? [];

  return (
    <div className="space-y-3">
      <article
        className="print-document-sheet mx-auto w-full max-w-[780px] rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 text-[#181d25] shadow-[0_4px_24px_rgba(15,23,42,0.05)]"
        aria-label={isOfficial ? 'Official Signed Medical Document' : 'Patient Draft Preview'}
      >
        {/* Letterhead with Burgo Healthcare Clinic + Red MedNote Logo */}
        <header className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <img
                src={CLINIC_LOGO_PATH}
                alt={CLINIC_INFO.clinicName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-lg border border-slate-200 object-cover"
              />
              <div>
                <div className="text-base font-bold tracking-tight text-[#181d25]">
                  {CLINIC_INFO.clinicName}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span>Powered by</span>
                  <img
                    src={MEDNOTE_LOGO_PATH}
                    alt={CLINIC_INFO.brandName}
                    referrerPolicy="no-referrer"
                    className="h-4 w-auto object-contain"
                  />
                </div>
              </div>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {CLINIC_INFO.subtitle}
            </p>
            {isOfficial && (
              <p className="mt-0.5 text-[11px] text-slate-500">
                Republic of the Philippines · Asynchronous Written Clinical Review
              </p>
            )}
          </div>

          <div className="text-left sm:text-right">
            <div className="text-xs font-semibold text-[#181d25]">
              {service.shortTitle}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono-tabular">
              Ref. <span className="font-bold text-[#181d25]">{request.id}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Date: <span className="font-medium text-[#181d25]">{displayDate}</span>
            </div>
          </div>
        </header>

        {/* Centered Document Title with Crimson Accent Underline */}
        <div className="my-6 text-center space-y-2">
          {!isOfficial && (
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d92140]">
              Unverified Patient Draft · For Reference Only
            </div>
          )}
          <h2 className="font-doc-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#181d25]">
            {service.documentTitle}
          </h2>
          <div className="mx-auto h-0.5 w-20 rounded-full bg-[#d92140]" aria-hidden="true" />
        </div>

        {/* Clinical Body */}
        {isOfficial ? (
          <section className="space-y-5 text-sm leading-relaxed text-slate-800">
            {/* Patient Data Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#fbfbfc] divide-y divide-slate-200 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-2.5 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Patient Name
                </span>
                <span className="sm:col-span-8 font-bold text-[#181d25]">{request.fullName}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-2.5 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Age / Sex
                </span>
                <span className="sm:col-span-8 font-semibold text-[#181d25]">{request.ageSex}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-2.5 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Contact
                </span>
                <span className="sm:col-span-8 font-medium text-[#181d25] font-mono-tabular break-all">
                  {request.mobileNumber} · {request.email}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-2.5 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Date Issued
                </span>
                <span className="sm:col-span-8 font-medium text-[#181d25]">{displayDate}</span>
              </div>
            </div>

            {isLabRequest ? (
              <>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    Requested Laboratory &amp; Diagnostic Examinations
                  </h3>
                  {selectedLabs.length > 0 ? (
                    <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs text-[#181d25] pl-4 list-decimal">
                      {selectedLabs.map((lab) => (
                        <li key={lab} className="leading-snug pr-2">
                          {lab}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs italic text-slate-500">
                      See clinical indication / physician remarks below.
                    </p>
                  )}
                </div>

                {doctorData?.findingsOrAssessment && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Clinical Indication / Impression
                    </h3>
                    <p className="text-xs sm:text-sm text-[#181d25] whitespace-pre-line">
                      {doctorData.findingsOrAssessment}
                    </p>
                  </div>
                )}

                {doctorData?.recommendationsOrRemarks && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Preparation &amp; Physician Remarks
                    </h3>
                    <p className="text-xs sm:text-sm text-[#181d25] whitespace-pre-line">
                      {doctorData.recommendationsOrRemarks}
                    </p>
                  </div>
                )}
              </>
            ) : isLabInterpretation ? (
              <>
                <p className="text-xs sm:text-sm text-slate-700">
                  This typewritten laboratory result interpretation was prepared asynchronously by a PRC-licensed physician (no face-to-face visit or video consultation conducted) based on the submitted results and clinical history of{' '}
                  <span className="font-semibold text-[#181d25]">{request.fullName}</span>.
                </p>

                {selectedLabs.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Reviewed Laboratory / Diagnostic Categories
                    </h3>
                    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-xs text-[#181d25] list-disc pl-4">
                      {selectedLabs.map((lab) => (
                        <li key={lab}>{lab}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Summary of Findings / Key Lab Values
                    </h3>
                    <p className="text-xs sm:text-sm text-[#181d25] whitespace-pre-line rounded-xl border border-slate-200 bg-white p-3.5">
                      {doctorData?.findingsOrAssessment?.trim() ||
                        'Pending physician typewritten interpretation.'}
                    </p>
                  </div>

                  {doctorData?.restDaysOrClearance?.trim() && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Overall Interpretation Status
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-[#181d25] rounded-xl border border-slate-200 bg-[#fbfbfc] p-3.5">
                        {doctorData.restDaysOrClearance}
                      </p>
                    </div>
                  )}

                  {doctorData?.recommendationsOrRemarks?.trim() && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Clinical Explanation, Recommendations &amp; Next Steps
                      </h3>
                      <p className="text-xs sm:text-sm text-[#181d25] whitespace-pre-line">
                        {doctorData.recommendationsOrRemarks}
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="font-doc-serif text-sm text-[#181d25]">
                  To Whom It May Concern:
                </p>
                <p className="text-xs sm:text-sm text-slate-800">
                  This is to certify that{' '}
                  <span className="font-semibold text-[#181d25]">{request.fullName}</span> (
                  {request.ageSex}) underwent a written clinical assessment via MedNote on{' '}
                  <span className="font-semibold text-[#181d25]">{displayDate}</span> based on
                  submitted clinical history and symptom evaluation.
                </p>

                <div className="space-y-3 pt-1">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Clinical Findings / Impression
                    </h3>
                    <p className="text-xs sm:text-sm text-[#181d25] whitespace-pre-line rounded-xl border border-slate-200 bg-white p-3.5">
                      {doctorData?.findingsOrAssessment?.trim() ||
                        'Pending physician clinical impression.'}
                    </p>
                  </div>

                  {doctorData?.restDaysOrClearance?.trim() && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        {request.serviceId === 'fit_to_work'
                          ? 'Medical Clearance Statement'
                          : 'Work / School Recommendation'}
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-[#181d25] rounded-xl border border-slate-200 bg-[#fbfbfc] p-3.5">
                        {doctorData.restDaysOrClearance}
                      </p>
                    </div>
                  )}

                  {doctorData?.recommendationsOrRemarks?.trim() && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Recommendations &amp; Remarks
                      </h3>
                      <p className="text-xs sm:text-sm text-[#181d25] whitespace-pre-line">
                        {doctorData.recommendationsOrRemarks}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        ) : (
          /* Draft Mode Content */
          <section className="space-y-4 text-xs sm:text-sm text-slate-800">
            <p className="text-xs sm:text-sm text-slate-700">
              To whom it may concern:
            </p>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {isLabInterpretation
                ? 'This summarizes your submitted laboratory result interpretation request. A PRC-licensed physician will review your results in writing (no video call required) and issue your final report.'
                : 'This is to summarize the submitted online request for written medical evaluation by a PRC-licensed physician. Final clinical wording is confirmed upon verification.'}
            </p>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#fbfbfc] divide-y divide-slate-200 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-3 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Patient Name
                </span>
                <span className="sm:col-span-8 font-semibold text-[#181d25]">{request.fullName}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-3 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Age / Sex
                </span>
                <span className="sm:col-span-8 font-medium text-[#181d25]">{request.ageSex}</span>
              </div>
              {isLabInterpretation && request.labResultFileMeta && (
                <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-3 gap-1">
                  <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Uploaded Lab File
                  </span>
                  <span className="sm:col-span-8 font-medium text-emerald-700">
                    {request.labResultFileMeta.fileName} (securely attached for physician review)
                  </span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-3 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {isLabInterpretation ? 'Notes / Lab Values' : 'Purpose / Notes'}
                </span>
                <span className="sm:col-span-8 whitespace-pre-line text-[#181d25]">
                  {request.clinicalNotes || 'No additional notes provided.'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 px-4 py-3 gap-1">
                <span className="sm:col-span-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Date Requested
                </span>
                <span className="sm:col-span-8 font-medium text-[#181d25]">{displayDate}</span>
              </div>
            </div>

            {(isLabRequest || isLabInterpretation) && selectedLabs.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-[#181d25]">
                  {isLabInterpretation
                    ? `Submitted Lab Categories (${selectedLabs.length})`
                    : `Selected General Medicine Lab Panel (${selectedLabs.length})`}
                </h3>
                <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-xs text-slate-700 list-disc pl-4">
                  {selectedLabs.map((lab) => (
                    <li key={lab}>{lab}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Official Service Disclaimer (printed on all issued documents) */}
        {isOfficial && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2.5 text-[10px] leading-relaxed text-slate-600">
            <span className="font-bold uppercase tracking-wider text-slate-700">
              Disclaimer:{' '}
            </span>
            {OFFICIAL_SERVICE_DISCLAIMERS[request.serviceId]}
          </div>
        )}

        {/* Signature Footer */}
        <footer className="mt-6 border-t border-slate-200 pt-5">
          {isOfficial ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xs text-[10px] leading-relaxed text-slate-500">
                <p>
                  Issued electronically via MedNote following written clinical evaluation.
                  Verify authenticity via {CLINIC_INFO.verificationEmail} using Reference ID{' '}
                  <span className="font-mono-tabular font-semibold text-[#181d25]">
                    {request.id}
                  </span>
                  .
                </p>
              </div>

              <div className="min-w-[230px] text-left sm:text-right">
                <div className="mb-1 flex h-16 items-end sm:justify-end">
                  {doctorData?.signatureMode === 'drawn' && doctorData.drawnSignatureDataUrl ? (
                    <img
                      src={doctorData.drawnSignatureDataUrl}
                      alt="Attending physician signature"
                      referrerPolicy="no-referrer"
                      className="max-h-16 w-auto object-contain mix-blend-multiply"
                    />
                  ) : doctorData?.typedSignature?.trim() ? (
                    <span className="font-doc-serif text-lg italic font-medium text-[#181d25]">
                      {doctorData.typedSignature}
                    </span>
                  ) : (
                    <span className="text-xs italic text-slate-400">
                      Physician signature pending
                    </span>
                  )}
                </div>

                <div className="border-t border-slate-800 pt-1.5">
                  <p className="text-xs font-bold text-[#181d25]">
                    {doctorData?.physicianName?.trim() || 'Attending Physician Name'}
                    {doctorData?.credentials?.trim() ? `, ${doctorData.credentials.trim()}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-700 font-mono-tabular">
                    PRC License No.: {doctorData?.prcLicenseNumber?.trim() || 'Pending'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4 pt-3 text-center text-[11px] text-slate-500">
              <div className="border-t border-dashed border-slate-300 pt-1.5">
                Attending Physician Name
              </div>
              <div className="border-t border-dashed border-slate-300 pt-1.5">
                Signature
              </div>
              <div className="border-t border-dashed border-slate-300 pt-1.5">
                PRC License Number
              </div>
            </div>
          )}
        </footer>
      </article>

      {/* Blush privacy notice below draft sheet */}
      {!isOfficial && (
        <div className="no-print mx-auto flex max-w-[780px] items-center gap-2.5 rounded-2xl border border-[#fecdd6] bg-[#fff5f7] px-4 py-3 text-xs text-[#be1936]">
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Attending physician name, signature, and PRC license number appear only on the final verified copy.
          </span>
        </div>
      )}
    </div>
  );
}
