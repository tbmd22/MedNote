import { useEffect, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileDown,
  FileSearch,
  FileText,
  FlaskConical,
  Loader2,
  Lock,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  CLINIC_INFO,
  DEFAULT_PHYSICIAN_SIGNATURE_PATH,
  DEFAULT_SELECTED_GENERAL_LABS,
  SERVICES,
} from './config/mednoteConfig';
import { DoctorPinModal } from './components/DoctorPinModal';
import { DoctorPortal } from './components/DoctorPortal';
import { FaqSection } from './components/FaqSection';
import { GeneralLabSection } from './components/GeneralLabSection';
import { Header } from './components/Header';
import { LabInterpretationSection } from './components/LabInterpretationSection';
import { PatientConfirmation } from './components/PatientConfirmation';
import { PatientLookup } from './components/PatientLookup';
import { QrPaymentBox } from './components/QrPaymentBox';
import { SampleDocumentsSection } from './components/SampleDocumentsSection';
import {
  ADMIN_EMAIL,
  auth,
  formatFirebaseQuotaOrPermissionMessage,
  isInAppBrowser,
  signInDoctorWithGoogle,
  signOutDoctor,
} from './firebase';
import {
  createDoctorRecordsBatch,
  deleteDoctorRequestFromCloud,
  saveDoctorUpdateToCloud,
  submitPatientRequestToCloud,
  subscribeDoctorRequests,
} from './services/mednoteFirestore';
import type {
  LabRequestDetails,
  MedNoteRequest,
  PaymentApp,
  ServiceId,
  UploadedSignedDocument,
} from './types/mednote';
import {
  formatPhp,
  generateReferenceId,
  getServiceById,
  loadRequests,
  saveRequests,
} from './utils/dateAndId';

const SERVICE_ICONS: Record<Exclude<ServiceId, 'pregnancy_lab'>, typeof FileText> = {
  medcert: FileText,
  fit_to_work: FileCheck2,
  lab_request: FlaskConical,
  lab_interpretation: FileSearch,
};

const createInitialLabRequest = (): LabRequestDetails => ({
  selectedLabs: [...DEFAULT_SELECTED_GENERAL_LABS],
});

export default function App() {
  const [localRequests, setLocalRequests] = useState<MedNoteRequest[]>(() => loadRequests());
  const [cloudRequests, setCloudRequests] = useState<MedNoteRequest[]>([]);

  const [activeView, setActiveView] = useState<'patient' | 'doctor'>('patient');
  const [patientTab, setPatientTab] = useState<'request' | 'download'>('request');
  const [isPortalUnlocked, setIsPortalUnlocked] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const [selectedServiceId, setSelectedServiceId] =
    useState<Exclude<ServiceId, 'pregnancy_lab'>>('medcert');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'Female' | 'Male'>('Female');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [labRequest, setLabRequest] = useState<LabRequestDetails>(createInitialLabRequest);
  const [interpCategories, setInterpCategories] = useState<LabRequestDetails>({
    selectedLabs: [],
  });
  const [labResultFile, setLabResultFile] = useState<UploadedSignedDocument | null>(null);
  const [paymentApp, setPaymentApp] = useState<PaymentApp>('GCash');
  const [paymentRef, setPaymentRef] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [submittedRequest, setSubmittedRequest] = useState<MedNoteRequest | null>(null);
  const footerTapRef = useRef<{ count: number; lastTap: number }>({
    count: 0,
    lastTap: 0,
  });

  useEffect(() => {
    saveRequests(localRequests);
  }, [localRequests]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setIsAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isAuthorizedAdmin = Boolean(
    isAuthReady &&
      authUser &&
      authUser.emailVerified &&
      authUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  useEffect(() => {
    if (activeView !== 'doctor' || !isPortalUnlocked || !isAuthorizedAdmin) {
      return;
    }

    setIsSyncing(true);
    setSyncError('');
    const unsubscribe = subscribeDoctorRequests(
      (items) => {
        setCloudRequests(items);
        setIsSyncing(false);
      },
      (error) => {
        setSyncError(formatFirebaseQuotaOrPermissionMessage(error));
        setIsSyncing(false);
      }
    );

    return unsubscribe;
  }, [activeView, isPortalUnlocked, isAuthorizedAdmin]);

  const selectedService = getServiceById(selectedServiceId);

  const handleOpenDoctorPortal = () => {
    if (isPortalUnlocked) {
      setActiveView('doctor');
    } else {
      setIsPinModalOpen(true);
    }
  };

  // Hidden Doctor Portal triggers: ?portal=doctor, #doctor, or Ctrl/Cmd + Shift + D
  useEffect(() => {
    const checkUrlTrigger = () => {
      const params = new URLSearchParams(window.location.search);
      const isDoctorParam = params.get('portal') === 'doctor';
      const isDoctorHash = window.location.hash.toLowerCase() === '#doctor';
      if (isDoctorParam || isDoctorHash) {
        if (isPortalUnlocked) {
          setActiveView('doctor');
        } else {
          setIsPinModalOpen(true);
        }
      }
    };

    checkUrlTrigger();
    window.addEventListener('hashchange', checkUrlTrigger);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (isPortalUnlocked) {
          setActiveView('doctor');
        } else {
          setIsPinModalOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', checkUrlTrigger);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPortalUnlocked]);

  const handleFooterSecretTap = () => {
    const now = Date.now();
    if (now - footerTapRef.current.lastTap > 700) {
      footerTapRef.current.count = 1;
    } else {
      footerTapRef.current.count += 1;
    }
    footerTapRef.current.lastTap = now;

    if (footerTapRef.current.count >= 2) {
      footerTapRef.current.count = 0;
      handleOpenDoctorPortal();
    }
  };

  const handleBackToPatient = () => {
    setActiveView('patient');
    if (window.location.hash.toLowerCase() === '#doctor' || window.location.search.includes('portal=doctor')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  const handleUnlockSuccess = () => {
    setIsPortalUnlocked(true);
    setIsPinModalOpen(false);
    setActiveView('doctor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectService = (serviceId: Exclude<ServiceId, 'pregnancy_lab'>) => {
    setSelectedServiceId(serviceId);
    if (formError) setFormError('');
  };

  const scrollToServices = () => {
    setPatientTab('request');
    setTimeout(() => {
      const el = document.getElementById('service-selector');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  };

  const openDownloadLookup = () => {
    setPatientTab('download');
    setTimeout(() => {
      const el = document.getElementById('patient-mode-tabs');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = fullName.trim();
    const trimmedAge = age.trim();
    const trimmedEmail = email.trim();
    const trimmedMobile = mobileNumber.trim();
    const trimmedNotes = clinicalNotes.trim();
    const trimmedRef = paymentRef.trim();

    if (!trimmedName || !trimmedAge || !trimmedEmail || !trimmedMobile) {
      setFormError('Please complete all required patient details.');
      return;
    }

    if (trimmedName.length < 2 || trimmedName.length > 140) {
      setFormError('Full name must be between 2 and 140 characters.');
      return;
    }

    if (trimmedEmail.length < 3 || trimmedEmail.length > 160 || !trimmedEmail.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }

    if (trimmedMobile.length < 4 || trimmedMobile.length > 40) {
      setFormError('Please enter a valid mobile number.');
      return;
    }

    if (
      !trimmedNotes &&
      selectedServiceId !== 'lab_request' &&
      selectedServiceId !== 'lab_interpretation'
    ) {
      setFormError('Please describe your symptoms, purpose, or clinical notes.');
      return;
    }

    if (trimmedNotes.length > 3000) {
      setFormError('Clinical notes must be 3,000 characters or fewer.');
      return;
    }

    if (
      selectedServiceId === 'lab_request' &&
      labRequest.selectedLabs.length === 0 &&
      !trimmedNotes
    ) {
      setFormError('Please select at least one laboratory test or specify it in the notes box.');
      return;
    }

    if (
      selectedServiceId === 'lab_interpretation' &&
      !labResultFile &&
      !trimmedNotes
    ) {
      setFormError(
        'Please upload your lab result file (PDF or photo) or type your lab values in the notes box.'
      );
      return;
    }

    if (!trimmedRef || trimmedRef.length < 2 || trimmedRef.length > 100) {
      setFormError('Please enter your QR Ph / GCash / Maya transaction reference number.');
      return;
    }

    if (!privacyConsent) {
      setFormError('Please check the Data Privacy Act of 2012 (RA 10173) consent box.');
      return;
    }

    const existingIds = new Set(localRequests.map((r) => r.id));
    const newId = generateReferenceId(existingIds);

    const newRequest: MedNoteRequest = {
      id: newId,
      createdAt: new Date().toISOString(),
      serviceId: selectedService.id,
      serviceName: selectedService.title,
      fee: selectedService.fee,
      fullName: trimmedName,
      ageSex: `${trimmedAge} / ${sex}`.slice(0, 40),
      email: trimmedEmail,
      mobileNumber: trimmedMobile,
      clinicalNotes:
        trimmedNotes ||
        (selectedServiceId === 'lab_request'
          ? 'General Medicine laboratory panel requested.'
          : selectedServiceId === 'lab_interpretation'
            ? 'Uploaded laboratory result for typewritten physician interpretation.'
            : ''),
      labRequest:
        selectedServiceId === 'lab_request'
          ? labRequest
          : selectedServiceId === 'lab_interpretation'
            ? interpCategories
            : undefined,
      labResultFileMeta:
        selectedServiceId === 'lab_interpretation' && labResultFile
          ? {
              fileName: labResultFile.fileName,
              mimeType: labResultFile.mimeType,
              uploadedAt: labResultFile.uploadedAt,
            }
          : undefined,
      patientLabResultFile:
        selectedServiceId === 'lab_interpretation' && labResultFile
          ? labResultFile
          : undefined,
      paymentApp,
      paymentReferenceNumber: trimmedRef,
      privacyConsentAccepted: privacyConsent,
      status: 'Pending Review',
      doctorData: {
        physicianName: '',
        credentials: 'MD',
        prcLicenseNumber: '',
        findingsOrAssessment: '',
        recommendationsOrRemarks: '',
        restDaysOrClearance: '',
        signatureMode: 'drawn',
        typedSignature: '',
        drawnSignatureDataUrl: DEFAULT_PHYSICIAN_SIGNATURE_PATH,
        issuedAt: '',
      },
    };

    setIsSubmitting(true);
    try {
      await submitPatientRequestToCloud(newRequest);
      const { patientLabResultFile: _omit, ...slimRequest } = newRequest;
      void _omit;
      setLocalRequests((prev) => [slimRequest, ...prev]);
      setSubmittedRequest(slimRequest);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setFormError(formatFirebaseQuotaOrPermissionMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNewRequest = () => {
    setSubmittedRequest(null);
    setFullName('');
    setAge('');
    setSex('Female');
    setEmail('');
    setMobileNumber('');
    setClinicalNotes('');
    setLabRequest(createInitialLabRequest());
    setInterpCategories({ selectedLabs: [] });
    setLabResultFile(null);
    setPaymentApp('GCash');
    setPaymentRef('');
    setPrivacyConsent(false);
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDoctorSignIn = async () => {
    setAuthError('');
    if (isInAppBrowser()) {
      setAuthError(
        'Facebook / Messenger\'s built-in browser blocks Google Sign-In. Tap the ⋯ menu in the corner and choose "Open in external browser" (Chrome or Safari), then sign in there.'
      );
      return;
    }
    try {
      await signInDoctorWithGoogle();
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code ?? '')
          : '';
      const msg = error instanceof Error ? error.message : String(error);

      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup closed. Please try again.');
      } else if (
        code === 'auth/unauthorized-domain' ||
        msg.includes('unauthorized-domain')
      ) {
        setAuthError(
          `This domain (${window.location.hostname}) is not authorized in Firebase Authentication. Add it under Authentication → Settings → Authorized domains.`
        );
      } else if (
        code === 'auth/popup-blocked' ||
        msg.includes('popup-blocked')
      ) {
        setAuthError(
          'Your browser blocked the sign-in popup. Please allow popups for this site or open it in Chrome / Safari.'
        );
      } else if (
        code === 'auth/operation-not-supported-in-this-environment' ||
        msg.includes('disallowed_useragent')
      ) {
        setAuthError(
          'This built-in browser blocks Google Sign-In. Please open this page in Chrome or Safari and try again.'
        );
      } else {
        setAuthError(
          `Google sign-in failed (${code || 'unknown error'}). Try opening this page in Chrome or Safari and signing in again.`
        );
      }
    }
  };

  const handleDoctorSignOut = async () => {
    setAuthError('');
    await signOutDoctor();
    setCloudRequests([]);
  };

  const handleUpdateRequest = async (
    updated: MedNoteRequest,
    fileChange: 'keep' | 'upsert' | 'remove' = 'keep'
  ) => {
    await saveDoctorUpdateToCloud(updated, fileChange);
    setLocalRequests((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    if (submittedRequest?.id === updated.id) {
      setSubmittedRequest(updated);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    await deleteDoctorRequestFromCloud(id);
    setLocalRequests((prev) => prev.filter((item) => item.id !== id));
    if (submittedRequest?.id === id) {
      setSubmittedRequest(null);
    }
  };

  const handleAddSampleRequests = async (samples: MedNoteRequest[]) => {
    await createDoctorRecordsBatch(samples);
  };

  const handleCreateManualRecord = async (record: MedNoteRequest) => {
    await createDoctorRecordsBatch([record]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fb] text-[#181d25]">
      <Header
        activeView={activeView}
        onBackToPatient={handleBackToPatient}
        onLockPortal={() => {
          setIsPortalUnlocked(false);
          handleBackToPatient();
        }}
      />

      {activeView === 'doctor' && isPortalUnlocked ? (
        <main className="flex-1">
          <DoctorPortal
            requests={cloudRequests}
            isAuthReady={isAuthReady}
            authUserEmail={authUser?.email ?? null}
            isAuthorizedAdmin={isAuthorizedAdmin}
            authError={authError}
            syncError={syncError}
            isSyncing={isSyncing}
            onSignInGoogle={handleDoctorSignIn}
            onSignOutGoogle={handleDoctorSignOut}
            onUpdateRequest={handleUpdateRequest}
            onDeleteRequest={handleDeleteRequest}
            onAddSampleRequests={handleAddSampleRequests}
            onCreateManualRecord={handleCreateManualRecord}
          />
        </main>
      ) : (
        <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {submittedRequest ? (
            <PatientConfirmation
              request={submittedRequest}
              onNewRequest={handleNewRequest}
            />
          ) : (
            <div className="space-y-6 sm:space-y-8">
              {/* Soft Rose Blush Hero matching Reference Screenshot 3 */}
              <section className="no-print relative overflow-hidden rounded-3xl border border-[#fecdd6]/60 bg-gradient-to-br from-[#fff5f7] via-[#fde8ec] to-[#ffffff] p-6 sm:p-9 shadow-[0_6px_28px_rgba(217,33,64,0.06)]">
                <div
                  className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#d92140]/10 blur-2xl"
                  aria-hidden="true"
                />
                <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-8 space-y-3.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#d92140]">
                      {CLINIC_INFO.clinicName} · Online Medical Documents
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#181d25] leading-[1.1] text-balance">
                      Get your medical document{' '}
                      <span className="relative inline-block">
                        online
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1 left-0 right-0 h-1 rounded-full bg-[#d92140]"
                        />
                      </span>
                    </h1>
                    <p className="text-sm sm:text-[15px] font-medium text-[#181d25]">
                      100% written, no video call needed.
                    </p>
                    <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-slate-600">
                      Answer a few clinical questions from your phone and receive your verified, PRC-licensed physician document by email and download link.
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={scrollToServices}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#be1936] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                      >
                        <span>Start a Request</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={openDownloadLookup}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#181d25] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                      >
                        <FileDown className="h-4 w-4 text-[#d92140]" aria-hidden="true" />
                        <span>Download Certificate</span>
                      </button>
                    </div>
                  </div>

                  {/* Clean Trust Strip */}
                  <div className="lg:col-span-4 grid grid-cols-3 lg:grid-cols-1 gap-3 pt-2 lg:pt-0 text-xs">
                    <div className="flex items-center gap-2.5 text-[#181d25]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#d92140] shadow-xs">
                        <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="font-bold leading-tight">100% Written</div>
                        <div className="text-[11px] text-slate-500 hidden sm:block">No video calls</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 text-[#181d25]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#d92140] shadow-xs">
                        <Zap className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="font-bold leading-tight">Same-Day</div>
                        <div className="text-[11px] text-slate-500 hidden sm:block">Fast PDF delivery</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 text-[#181d25]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#d92140] shadow-xs">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="font-bold leading-tight">Private &amp; Secure</div>
                        <div className="text-[11px] text-slate-500 hidden sm:block">RA 10173 compliant</div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Mode Switcher Tabs (Dark Charcoal Active Style from Screenshot 3) */}
              <div
                id="patient-mode-tabs"
                className="no-print scroll-mt-16 flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Patient Actions"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={patientTab === 'request'}
                  onClick={() => setPatientTab('request')}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    patientTab === 'request'
                      ? 'bg-[#181d25] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  <span>New Request</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={patientTab === 'download'}
                  onClick={() => setPatientTab('download')}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    patientTab === 'download'
                      ? 'bg-[#181d25] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  <span>Download Certificate / Request</span>
                </button>
              </div>

              {patientTab === 'download' ? (
                <PatientLookup
                  requests={localRequests}
                  onStartNewRequest={() => setPatientTab('request')}
                  onSyncLocalRequests={setLocalRequests}
                />
              ) : (
                <>
                  {/* Service Selector (4 Cards: MedCert ₱350, Fit-to-Work ₱350, Lab Request ₱300, Lab Result Interpretation ₱350) */}
                  <section
                    id="service-selector"
                    aria-labelledby="service-selector-heading"
                    className="no-print scroll-mt-16 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h2
                        id="service-selector-heading"
                        className="text-base sm:text-lg font-bold text-[#181d25]"
                      >
                        Choose a service
                      </h2>
                      <span className="text-xs text-slate-500">
                        {SERVICES.length} available
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {SERVICES.map((service) => {
                        const Icon = SERVICE_ICONS[service.id];
                        const selected = service.id === selectedServiceId;

                        return (
                          <button
                            key={service.id}
                            type="button"
                            onClick={() => handleSelectService(service.id)}
                            aria-pressed={selected}
                            className={`group flex min-h-[140px] flex-col justify-between rounded-2xl border p-4 sm:p-5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] ${
                              selected
                                ? 'border-[#d92140] bg-[#fffafb] shadow-[0_8px_24px_rgba(217,33,64,0.12)]'
                                : 'border-slate-200 bg-white hover:border-[#fecdd6]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 w-full">
                              <span
                                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                                  selected
                                    ? 'bg-[#d92140] text-white'
                                    : 'bg-[#fff1f3] text-[#d92140]'
                                }`}
                              >
                                <Icon className="h-5 w-5" aria-hidden="true" />
                              </span>

                              {/* Radio/Check circle (Screenshot 3) */}
                              <span
                                aria-hidden="true"
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  selected
                                    ? 'border-[#d92140] bg-[#d92140] text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {selected && <Check className="h-3.5 w-3.5 stroke-[2.75]" />}
                              </span>
                            </div>

                            <div className="mt-4 space-y-1">
                              <div className="text-sm sm:text-[15px] font-bold text-[#181d25]">
                                {service.title}
                              </div>
                              <p className="text-xs leading-snug text-slate-500">
                                {service.description}
                              </p>
                              <div className="pt-2 flex items-baseline gap-1.5">
                                <span className="text-base font-bold text-[#181d25] font-mono-tabular">
                                  {formatPhp(service.fee)}
                                </span>
                                <span className="text-[11px] text-slate-500">one-time fee</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Intake Form + Desktop Process Rail */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                    <form
                      onSubmit={handleSubmit}
                      noValidate
                      className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 space-y-6 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                        <div>
                          <h2 className="text-base sm:text-lg font-bold text-[#181d25]">
                            Your details · {selectedService.title}
                          </h2>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {selectedService.description}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-[#d92140] font-mono-tabular">
                          {formatPhp(selectedService.fee)}
                        </span>
                      </div>

                      {/* Patient Information */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="patient-name"
                            className="block text-xs font-semibold text-[#181d25] mb-1.5"
                          >
                            Full Name <span className="text-[#d92140]">*</span>
                          </label>
                          <input
                            id="patient-name"
                            type="text"
                            required
                            maxLength={140}
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Dela Cruz, Maria Santos"
                            className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2 text-sm text-[#181d25] placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                          />
                        </div>

                        <div>
                          <span className="block text-xs font-semibold text-[#181d25] mb-1.5">
                            Age / Sex <span className="text-[#d92140]">*</span>
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              id="patient-age"
                              type="number"
                              min={1}
                              max={120}
                              required
                              aria-label="Age"
                              value={age}
                              onChange={(e) => setAge(e.target.value)}
                              placeholder="Age"
                              className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm text-[#181d25] font-mono-tabular placeholder:font-sans placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                            />
                            <select
                              id="patient-sex"
                              aria-label="Sex"
                              value={sex}
                              onChange={(e) => setSex(e.target.value as 'Female' | 'Male')}
                              className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3 py-2 text-sm text-[#181d25] transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                            >
                              <option value="Female">Female</option>
                              <option value="Male">Male</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="patient-email"
                            className="block text-xs font-semibold text-[#181d25] mb-1.5"
                          >
                            Email Address <span className="text-[#d92140]">*</span>
                          </label>
                          <input
                            id="patient-email"
                            type="email"
                            required
                            maxLength={160}
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@email.com"
                            className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2 text-sm text-[#181d25] placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="patient-mobile"
                            className="block text-xs font-semibold text-[#181d25] mb-1.5"
                          >
                            Mobile Number <span className="text-[#d92140]">*</span>
                          </label>
                          <input
                            id="patient-mobile"
                            type="tel"
                            required
                            maxLength={40}
                            autoComplete="tel"
                            value={mobileNumber}
                            onChange={(e) => setMobileNumber(e.target.value)}
                            placeholder="09XX XXX XXXX"
                            className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2 text-sm text-[#181d25] font-mono-tabular placeholder:font-sans placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                          />
                        </div>
                      </div>

                      {/* Conditional General Medicine Lab Request Section */}
                      {selectedServiceId === 'lab_request' && (
                        <GeneralLabSection value={labRequest} onChange={setLabRequest} />
                      )}

                      {/* Conditional Written Lab Result Interpretation Section */}
                      {selectedServiceId === 'lab_interpretation' && (
                        <LabInterpretationSection
                          value={interpCategories}
                          uploadedFile={labResultFile}
                          onChange={setInterpCategories}
                          onFileChange={setLabResultFile}
                        />
                      )}

                      {/* Clinical Notes */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="clinical-notes"
                            className="block text-xs font-semibold text-[#181d25]"
                          >
                            {selectedService.notesPrompt}{' '}
                            {selectedServiceId !== 'lab_request' &&
                              selectedServiceId !== 'lab_interpretation' && (
                                <span className="text-[#d92140]">*</span>
                              )}
                          </label>
                          <span className="text-[11px] text-slate-400 font-mono-tabular">
                            {clinicalNotes.length} / 3000
                          </span>
                        </div>
                        <textarea
                          id="clinical-notes"
                          rows={4}
                          maxLength={3000}
                          required={
                            selectedServiceId !== 'lab_request' &&
                            selectedServiceId !== 'lab_interpretation'
                          }
                          value={clinicalNotes}
                          onChange={(e) => setClinicalNotes(e.target.value)}
                          placeholder={selectedService.notesPlaceholder}
                          className="w-full rounded-xl border border-slate-200 bg-[#fbfbfc] px-3.5 py-2.5 text-sm leading-relaxed text-[#181d25] placeholder:text-slate-400 transition-colors focus:border-[#d92140] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                        />
                      </div>

                      {/* Integrated QR Payment Box */}
                      <QrPaymentBox
                        selectedServiceName={selectedService.title}
                        fee={selectedService.fee}
                        paymentApp={paymentApp}
                        referenceNumber={paymentRef}
                        onPaymentAppChange={setPaymentApp}
                        onReferenceNumberChange={setPaymentRef}
                      />

                      {/* Messenger Privacy Reminder & RA 10173 Consent */}
                      <div className="space-y-3 border-t border-slate-100 pt-4">
                        <p className="rounded-xl border border-[#fecdd6] bg-[#fff5f7] px-3.5 py-2.5 text-xs leading-relaxed text-[#9f1239]">
                          <strong className="font-semibold">Important Reminder:</strong>{' '}
                          Please do not send symptoms, government IDs, or payment details via Facebook Messenger. Use only this secure MedNote form.
                        </p>

                        <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:bg-[#fbfbfc]">
                          <input
                            type="checkbox"
                            checked={privacyConsent}
                            onChange={(e) => setPrivacyConsent(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[#d92140]"
                          />
                          <span className="text-xs leading-relaxed text-slate-700">
                            I consent to the collection, use, and processing of my personal and health information by MedNote in accordance with the{' '}
                            <strong className="font-semibold text-[#181d25]">Data Privacy Act of 2012 (RA 10173)</strong>, for the purpose of processing this request, medical assessment, and issuance of the requested document.{' '}
                            <span className="text-[#d92140]">*</span>
                          </span>
                        </label>
                      </div>

                      {formError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-[#fecdd6] bg-[#fff1f3] px-3.5 py-2.5 text-xs font-medium text-[#be1936]"
                        >
                          {formError}
                        </div>
                      )}

                      {/* Full-width Crimson Submit CTA */}
                      <div className="space-y-3 pt-1">
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="inline-flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-5 py-3 text-sm font-semibold text-white shadow-[0_6px_20px_rgba(217,33,64,0.22)] transition-all hover:bg-[#be1936] active:scale-[0.99] disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140] focus-visible:ring-offset-2"
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              <span>Submitting Request...</span>
                            </>
                          ) : (
                            <>
                              <span>Submit Request</span>
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </>
                          )}
                        </button>

                        <p className="text-center text-[11px] leading-relaxed text-slate-500">
                          Physician names and PRC license numbers are not displayed publicly and appear only on the official verified document after review.
                        </p>
                      </div>
                    </form>

                    {/* Quiet Process Side Rail */}
                    <aside className="no-print lg:col-span-4 space-y-4">
                      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fff1f3] text-[#d92140]">
                            <ClipboardList className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <h3 className="text-sm font-bold text-[#181d25]">
                            How It Works
                          </h3>
                        </div>

                        <ol className="space-y-3 text-xs text-slate-600 leading-relaxed">
                          <li className="flex gap-2.5">
                            <span className="font-mono-tabular font-bold text-[#d92140]">01.</span>
                            <span>
                              <strong className="text-[#181d25]">Select &amp; Submit:</strong> Choose your certificate or lab request and share clear details from your phone.
                            </span>
                          </li>
                          <li className="flex gap-2.5">
                            <span className="font-mono-tabular font-bold text-[#d92140]">02.</span>
                            <span>
                              <strong className="text-[#181d25]">Pay via QR Ph / GCash / Maya:</strong> Enter your exact transaction reference number inside the form.
                            </span>
                          </li>
                          <li className="flex gap-2.5">
                            <span className="font-mono-tabular font-bold text-[#d92140]">03.</span>
                            <span>
                              <strong className="text-[#181d25]">Physician Review:</strong> Reviewed in writing by PRC-licensed physicians (General Medicine) — no face-to-face or video call required.
                            </span>
                          </li>
                          <li className="flex gap-2.5">
                            <span className="font-mono-tabular font-bold text-[#d92140]">04.</span>
                            <span>
                              <strong className="text-[#181d25]">Download Signed PDF:</strong> Sent to your email and downloadable anytime using your Reference ID.
                            </span>
                          </li>
                        </ol>

                        <div className="border-t border-slate-100 pt-3.5 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-[#d92140] mt-0.5" aria-hidden="true" />
                          <span>
                            100% asynchronous written review. For medical emergencies, proceed immediately to the nearest emergency room.
                          </span>
                        </div>
                      </div>
                    </aside>
                  </div>
                </>
              )}

              {/* Redacted Sample Examples of All 4 Documents */}
              <SampleDocumentsSection
                onSelectService={(serviceId) => {
                  setPatientTab('request');
                  handleSelectService(serviceId);
                  setTimeout(() => {
                    const el = document.getElementById('service-selector');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }, 30);
                }}
              />

              {/* Frequently Asked Questions */}
              <FaqSection />
            </div>
          )}
        </main>
      )}

      {/* Quiet Footer (2-tap clinic name for hidden Doctor Portal access) */}
      <footer className="no-print border-t border-slate-200/80 bg-white py-5">
        <div className="mx-auto flex max-w-5xl flex-col gap-1.5 px-4 text-center text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-left">
          <span onClick={handleFooterSecretTap} className="select-none">
            <strong className="font-semibold text-[#181d25]">{CLINIC_INFO.clinicName}</strong> · Powered by{' '}
            <strong className="font-semibold text-[#181d25]">{CLINIC_INFO.brandName}</strong> (General Medicine)
          </span>
          <span>
            Reviewed exclusively by PRC-licensed physicians · RA 10173 Compliant
          </span>
        </div>
      </footer>

      <DoctorPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={handleUnlockSuccess}
      />
    </div>
  );
}
