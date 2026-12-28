import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookmarkCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileCheck,
  FileText,
  FileUp,
  LayoutTemplate,
  Loader2,
  LogOut,
  Mail,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DEFAULT_PHYSICIAN_SIGNATURE_PATH,
  DEFAULT_SELECTED_GENERAL_LABS,
  GENERAL_MEDICINE_LABS,
  LAB_RESULT_CATEGORIES,
  OFFICIAL_SERVICE_DISCLAIMERS,
  SERVICES,
} from '../config/mednoteConfig';
import {
  CLINICAL_TEMPLATES,
  DISCLAIMER_PRESETS,
  loadSavedDoctorProfile,
  saveDoctorProfile,
  type ClinicalTemplate,
  type SavedDoctorProfile,
} from '../config/doctorTemplates';
import {
  formatFirebaseQuotaOrPermissionMessage,
  isInAppBrowser,
} from '../firebase';
import {
  fetchPatientLabResultFile,
  fetchRequestSignedFile,
} from '../services/mednoteFirestore';
import type {
  DoctorIssuanceData,
  MedNoteRequest,
  RequestStatus,
  ServiceId,
  UploadedSignedDocument,
} from '../types/mednote';
import {
  buildReleaseEmail,
  formatPhp,
  formatShortDateTime,
  generateReferenceId,
  getServiceById,
} from '../utils/dateAndId';
import { prepareSignedCertificateFile } from '../utils/fileCompression';
import { DocumentSheet } from './DocumentSheet';
import { SignaturePad } from './SignaturePad';

interface DoctorPortalProps {
  requests: MedNoteRequest[];
  isAuthReady: boolean;
  authUserEmail: string | null;
  isAuthorizedAdmin: boolean;
  authError: string;
  syncError: string;
  isSyncing: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onUpdateRequest: (
    updated: MedNoteRequest,
    fileChange?: 'keep' | 'upsert' | 'remove'
  ) => Promise<void>;
  onDeleteRequest: (id: string) => Promise<void>;
  onCreateManualRecord: (record: MedNoteRequest) => Promise<void>;
}

const EMPTY_DOCTOR_DATA: DoctorIssuanceData = {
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
};

type ActiveServiceId = Exclude<ServiceId, 'pregnancy_lab'>;

function getTemplateKey(serviceId: ServiceId): ActiveServiceId {
  return serviceId === 'pregnancy_lab' ? 'lab_request' : serviceId;
}

function appendDisclaimerText(current: string, text: string): string {
  const trimmed = current.trim();
  if (trimmed.includes(text)) return current;
  return trimmed ? `${trimmed}\n\n${text}` : text;
}

function validateDoctorSignOff(doctor: DoctorIssuanceData): string | null {
  if (!doctor.physicianName.trim()) {
    return 'Please enter the Attending Physician Name before issuing.';
  }
  if (!doctor.prcLicenseNumber.trim()) {
    return 'Please enter the PRC License Number before issuing.';
  }
  const hasSig =
    doctor.signatureMode === 'typed'
      ? Boolean(doctor.typedSignature.trim())
      : Boolean(doctor.drawnSignatureDataUrl);
  if (!hasSig) {
    return 'Please add a physician signature (Saved, Draw, Upload, or Type) before issuing.';
  }
  return null;
}

export function DoctorPortal({
  requests,
  isAuthReady,
  authUserEmail,
  isAuthorizedAdmin,
  authError,
  syncError,
  isSyncing,
  onSignInGoogle,
  onSignOutGoogle,
  onUpdateRequest,
  onDeleteRequest,
  onCreateManualRecord,
}: DoctorPortalProps) {
  const [filterStatus, setFilterStatus] = useState<'All' | RequestStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    requests[0]?.id ?? null
  );
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isPurgingSamples, setIsPurgingSamples] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [patientLabFile, setPatientLabFile] = useState<UploadedSignedDocument | null>(null);
  const [loadingPatientLabId, setLoadingPatientLabId] = useState<string | null>(null);
  const [patientLabError, setPatientLabError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const certFileInputRef = useRef<HTMLInputElement | null>(null);

  // Quick "+ Upload Signed Cert" drawer state
  const [showQuickUploadModal, setShowQuickUploadModal] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickServiceId, setQuickServiceId] = useState<ServiceId>('medcert');
  const [quickRefId, setQuickRefId] = useState('');
  const [quickFile, setQuickFile] = useState<UploadedSignedDocument | null>(null);
  const [quickError, setQuickError] = useState('');
  const [isQuickSaving, setIsQuickSaving] = useState(false);

  // Saved physician profile, clinical template & direct sign-off states
  const [savedProfile, setSavedProfile] = useState<SavedDoctorProfile | null>(() =>
    loadSavedDoctorProfile()
  );
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const [issueValidationError, setIssueValidationError] = useState('');
  const [issuedSuccessRef, setIssuedSuccessRef] = useState<string | null>(null);

  // "+ New From Template" modal state
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplServiceId, setTplServiceId] = useState<ActiveServiceId>('medcert');
  const [tplPatientName, setTplPatientName] = useState('');
  const [tplAge, setTplAge] = useState('');
  const [tplSex, setTplSex] = useState<'Female' | 'Male'>('Female');
  const [tplEmail, setTplEmail] = useState('');
  const [tplMobile, setTplMobile] = useState('');
  const [tplNotes, setTplNotes] = useState('');
  const [tplRefId, setTplRefId] = useState('');
  const [tplDoctor, setTplDoctor] = useState<DoctorIssuanceData>(EMPTY_DOCTOR_DATA);
  const [tplLabs, setTplLabs] = useState<string[]>([]);
  const [tplError, setTplError] = useState('');
  const [isTplSaving, setIsTplSaving] = useState(false);
  const [tplAppliedId, setTplAppliedId] = useState<string | null>(null);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((item) => {
      if (filterStatus !== 'All' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.paymentReferenceNumber.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q)
      );
    });
  }, [requests, filterStatus, searchQuery]);

  useEffect(() => {
    if (requests.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !requests.some((r) => r.id === selectedId)) {
      setSelectedId(requests[0].id);
    }
  }, [requests, selectedId]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? null,
    [requests, selectedId]
  );

  const [draftDoctor, setDraftDoctor] = useState<DoctorIssuanceData>(EMPTY_DOCTOR_DATA);
  const [draftLabs, setDraftLabs] = useState<string[]>([]);
  const [draftStatus, setDraftStatus] = useState<RequestStatus>('Pending Review');
  const [draftUploadedDoc, setDraftUploadedDoc] = useState<
    UploadedSignedDocument | undefined
  >(undefined);

  useEffect(() => {
    if (!selectedRequest) return;
    const existingDoctor = selectedRequest.doctorData;
    const shouldPrefillFromProfile =
      selectedRequest.status === 'Pending Review' &&
      Boolean(savedProfile) &&
      !existingDoctor?.physicianName?.trim() &&
      !existingDoctor?.prcLicenseNumber?.trim();

    setDraftDoctor(
      shouldPrefillFromProfile && savedProfile
        ? {
            ...EMPTY_DOCTOR_DATA,
            ...existingDoctor,
            physicianName: savedProfile.physicianName,
            credentials: savedProfile.credentials || 'MD',
            prcLicenseNumber: savedProfile.prcLicenseNumber,
            signatureMode: savedProfile.signatureMode,
            typedSignature: savedProfile.typedSignature,
            drawnSignatureDataUrl:
              savedProfile.drawnSignatureDataUrl || DEFAULT_PHYSICIAN_SIGNATURE_PATH,
          }
        : {
            ...EMPTY_DOCTOR_DATA,
            ...existingDoctor,
          }
    );
    setDraftLabs(
      selectedRequest.labRequest?.selectedLabs ??
        selectedRequest.prenatal?.selectedLabs ??
        []
    );
    setDraftStatus(selectedRequest.status);
    setDraftUploadedDoc(selectedRequest.uploadedSignedDocument);
    setPatientLabFile(null);
    setPatientLabError('');
    setConfirmDeleteId(null);
    setSavedNotice(false);
    setAppliedTemplateId(null);
    setIssueValidationError('');
    setUploadError('');
    setActionError('');
  }, [selectedRequest?.id]);

  // Fetch uploaded file payload on demand from /request_files/{id}
  useEffect(() => {
    if (
      !isAuthorizedAdmin ||
      !selectedRequest ||
      !selectedRequest.uploadedFileMeta ||
      selectedRequest.uploadedSignedDocument
    ) {
      return;
    }

    let cancelled = false;
    const reqId = selectedRequest.id;
    setLoadingFileId(reqId);

    fetchRequestSignedFile(reqId)
      .then((file) => {
        if (!cancelled && file) {
          setDraftUploadedDoc(file);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setUploadError(formatFirebaseQuotaOrPermissionMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingFileId((prev) => (prev === reqId ? null : prev));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    isAuthorizedAdmin,
    selectedRequest?.id,
    selectedRequest?.uploadedFileMeta?.uploadedAt,
    selectedRequest?.uploadedSignedDocument,
  ]);

  // Fetch patient-uploaded lab result on demand from /patient_uploads/{id} (admin-only)
  useEffect(() => {
    if (
      !isAuthorizedAdmin ||
      !selectedRequest ||
      !selectedRequest.labResultFileMeta
    ) {
      return;
    }

    let cancelled = false;
    const reqId = selectedRequest.id;
    setLoadingPatientLabId(reqId);
    setPatientLabError('');

    fetchPatientLabResultFile(reqId)
      .then((file) => {
        if (!cancelled) {
          setPatientLabFile(file);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPatientLabError(formatFirebaseQuotaOrPermissionMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingPatientLabId((prev) => (prev === reqId ? null : prev));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    isAuthorizedAdmin,
    selectedRequest?.id,
    selectedRequest?.labResultFileMeta?.uploadedAt,
  ]);

  const livePreviewRequest: MedNoteRequest | null = useMemo(() => {
    if (!selectedRequest) return null;
    const isLabFlow =
      selectedRequest.serviceId === 'lab_request' ||
      selectedRequest.serviceId === 'lab_interpretation';
    return {
      ...selectedRequest,
      status: draftStatus,
      labRequest: isLabFlow ? { selectedLabs: draftLabs } : selectedRequest.labRequest,
      prenatal: selectedRequest.prenatal
        ? {
            ...selectedRequest.prenatal,
            selectedLabs: draftLabs,
          }
        : undefined,
      doctorData: {
        ...draftDoctor,
        issuedAt: draftDoctor.issuedAt || new Date().toISOString(),
      },
      uploadedSignedDocument: draftUploadedDoc,
    };
  }, [selectedRequest, draftDoctor, draftLabs, draftStatus, draftUploadedDoc]);

  const persistChanges = async (
    nextStatus?: RequestStatus,
    overrideUploadedDoc?: UploadedSignedDocument | null
  ) => {
    if (!selectedRequest) return;
    setActionError('');
    setIsSaving(true);

    const finalStatus = nextStatus ?? draftStatus;
    const fileChange: 'keep' | 'upsert' | 'remove' =
      overrideUploadedDoc === null
        ? 'remove'
        : overrideUploadedDoc
          ? 'upsert'
          : 'keep';

    const finalUploadedDoc =
      overrideUploadedDoc === null
        ? undefined
        : overrideUploadedDoc ?? draftUploadedDoc;

    const finalMeta = finalUploadedDoc
      ? {
          fileName: finalUploadedDoc.fileName,
          mimeType: finalUploadedDoc.mimeType,
          uploadedAt: finalUploadedDoc.uploadedAt,
        }
      : undefined;

    const updatedDoctorData: DoctorIssuanceData = {
      ...draftDoctor,
      issuedAt:
        finalStatus === 'Issued'
          ? draftDoctor.issuedAt || new Date().toISOString()
          : draftDoctor.issuedAt,
    };

    const isLabFlow =
      selectedRequest.serviceId === 'lab_request' ||
      selectedRequest.serviceId === 'lab_interpretation';

    const updated: MedNoteRequest = {
      ...selectedRequest,
      status: finalStatus,
      labRequest: isLabFlow ? { selectedLabs: draftLabs } : selectedRequest.labRequest,
      prenatal: selectedRequest.prenatal
        ? {
            ...selectedRequest.prenatal,
            selectedLabs: draftLabs,
          }
        : undefined,
      doctorData: updatedDoctorData,
      uploadedFileMeta: finalMeta,
      uploadedSignedDocument: finalUploadedDoc,
    };

    try {
      await onUpdateRequest(updated, fileChange);
      setDraftStatus(finalStatus);
      setDraftDoctor(updatedDoctorData);
      setDraftUploadedDoc(finalUploadedDoc);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (error) {
      setActionError(formatFirebaseQuotaOrPermissionMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCertFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const prepared = await prepareSignedCertificateFile(file);
      await persistChanges('Issued', prepared);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : 'Could not process the uploaded file.'
      );
    }
  };

  const handleRemoveUploadedCert = async () => {
    await persistChanges(draftStatus, null);
  };

  const handleOpenQuickUpload = () => {
    const existingIds = new Set(requests.map((r) => r.id));
    setQuickRefId(generateReferenceId(existingIds));
    setQuickName('');
    setQuickServiceId('medcert');
    setQuickFile(null);
    setQuickError('');
    setShowQuickUploadModal(true);
  };

  const handleQuickFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    setQuickError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const prepared = await prepareSignedCertificateFile(file);
      setQuickFile(prepared);
    } catch (error) {
      setQuickError(
        error instanceof Error ? error.message : 'Unable to read selected file.'
      );
    }
  };

  const handleQuickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setQuickError('');
    if (quickName.trim().length < 2) {
      setQuickError('Please enter the patient full name (at least 2 characters).');
      return;
    }
    if (!quickFile) {
      setQuickError('Please select a signed PDF or image file to upload.');
      return;
    }

    const svc = getServiceById(quickServiceId);
    const existingIds = new Set(requests.map((r) => r.id));
    const cleanedRef = quickRefId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    const finalId =
      cleanedRef.length >= 4 ? cleanedRef : generateReferenceId(existingIds);
    const nowIso = new Date().toISOString();

    const record: MedNoteRequest = {
      id: finalId,
      createdAt: nowIso,
      serviceId: svc.id,
      serviceName: svc.title,
      fee: svc.fee,
      fullName: quickName.trim(),
      ageSex: 'On File',
      email: 'Uploaded directly by clinic',
      mobileNumber: 'On File',
      clinicalNotes: 'Signed certificate uploaded directly by attending physician.',
      paymentApp: 'GCash',
      paymentReferenceNumber: 'CLINIC-UPLOAD',
      privacyConsentAccepted: true,
      status: 'Issued',
      doctorData: {
        ...EMPTY_DOCTOR_DATA,
        issuedAt: nowIso,
      },
      uploadedFileMeta: {
        fileName: quickFile.fileName,
        mimeType: quickFile.mimeType,
        uploadedAt: quickFile.uploadedAt,
      },
      uploadedSignedDocument: quickFile,
    };

    setIsQuickSaving(true);
    try {
      await onCreateManualRecord(record);
      setSelectedId(record.id);
      setShowQuickUploadModal(false);
    } catch (error) {
      setQuickError(formatFirebaseQuotaOrPermissionMessage(error));
    } finally {
      setIsQuickSaving(false);
    }
  };

  const legacySampleRequests = useMemo(
    () =>
      requests.filter((r) =>
        r.email.trim().toLowerCase().endsWith('@example.ph')
      ),
    [requests]
  );

  const handlePurgeLegacySamples = async () => {
    if (legacySampleRequests.length === 0 || isPurgingSamples) return;
    setActionError('');
    setIsPurgingSamples(true);
    try {
      for (const sample of legacySampleRequests) {
        await onDeleteRequest(sample.id);
      }
    } catch (error) {
      setActionError(formatFirebaseQuotaOrPermissionMessage(error));
    } finally {
      setIsPurgingSamples(false);
    }
  };

  const handleCopyReleaseEmail = async () => {
    if (!livePreviewRequest) return;
    const text = buildReleaseEmail(livePreviewRequest);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback handled cleanly
    }
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2400);
  };

  const handlePrintOfficial = () => {
    window.print();
  };

  const handleToggleLab = (lab: string) => {
    setDraftLabs((prev) =>
      prev.includes(lab) ? prev.filter((item) => item !== lab) : [...prev, lab]
    );
  };

  const handleSaveDefaultProfile = () => {
    const profile: SavedDoctorProfile = {
      physicianName: draftDoctor.physicianName.trim(),
      credentials: draftDoctor.credentials.trim() || 'MD',
      prcLicenseNumber: draftDoctor.prcLicenseNumber.trim(),
      signatureMode: draftDoctor.signatureMode,
      typedSignature: draftDoctor.typedSignature,
      drawnSignatureDataUrl: draftDoctor.drawnSignatureDataUrl,
    };
    saveDoctorProfile(profile);
    setSavedProfile(profile);
    setProfileSavedNotice(true);
    setTimeout(() => setProfileSavedNotice(false), 2400);
  };

  const handleApplyProfileToDraft = () => {
    if (!savedProfile) return;
    setDraftDoctor((prev) => ({
      ...prev,
      physicianName: savedProfile.physicianName,
      credentials: savedProfile.credentials || 'MD',
      prcLicenseNumber: savedProfile.prcLicenseNumber,
      signatureMode: savedProfile.signatureMode,
      typedSignature: savedProfile.typedSignature,
      drawnSignatureDataUrl:
        savedProfile.drawnSignatureDataUrl || DEFAULT_PHYSICIAN_SIGNATURE_PATH,
    }));
    setIssueValidationError('');
  };

  const handleApplyTemplate = (tpl: ClinicalTemplate) => {
    setDraftDoctor((prev) => ({
      ...prev,
      findingsOrAssessment: tpl.findingsOrAssessment,
      restDaysOrClearance: tpl.restDaysOrClearance,
      recommendationsOrRemarks: tpl.recommendationsOrRemarks,
    }));
    if (tpl.selectedLabs && tpl.selectedLabs.length > 0) {
      setDraftLabs(tpl.selectedLabs);
    }
    setAppliedTemplateId(tpl.id);
    setIssueValidationError('');
  };

  const handleSignAndIssue = async () => {
    if (!selectedRequest) return;
    const validationError = validateDoctorSignOff(draftDoctor);
    if (validationError) {
      setIssueValidationError(validationError);
      return;
    }
    setIssueValidationError('');
    await persistChanges('Issued');
    setIssuedSuccessRef(selectedRequest.id);
  };

  const handleOpenNewTemplateModal = () => {
    const existingIds = new Set(requests.map((r) => r.id));
    setTplRefId(generateReferenceId(existingIds));
    setTplServiceId('medcert');
    setTplPatientName('');
    setTplAge('');
    setTplSex('Female');
    setTplEmail('');
    setTplMobile('');
    setTplNotes('');
    setTplLabs([]);
    setTplAppliedId(null);
    setTplError('');
    setTplDoctor(
      savedProfile
        ? {
            ...EMPTY_DOCTOR_DATA,
            physicianName: savedProfile.physicianName,
            credentials: savedProfile.credentials || 'MD',
            prcLicenseNumber: savedProfile.prcLicenseNumber,
            signatureMode: savedProfile.signatureMode,
            typedSignature: savedProfile.typedSignature,
            drawnSignatureDataUrl:
              savedProfile.drawnSignatureDataUrl || DEFAULT_PHYSICIAN_SIGNATURE_PATH,
          }
        : { ...EMPTY_DOCTOR_DATA }
    );
    setShowTemplateModal(true);
  };

  const handleTplServiceChange = (nextService: ActiveServiceId) => {
    setTplServiceId(nextService);
    setTplAppliedId(null);
    setTplLabs(
      nextService === 'lab_request' ? [...DEFAULT_SELECTED_GENERAL_LABS] : []
    );
    setTplDoctor((prev) => ({
      ...prev,
      findingsOrAssessment: '',
      restDaysOrClearance: '',
      recommendationsOrRemarks: '',
    }));
  };

  const handleApplyModalTemplate = (tpl: ClinicalTemplate) => {
    setTplDoctor((prev) => ({
      ...prev,
      findingsOrAssessment: tpl.findingsOrAssessment,
      restDaysOrClearance: tpl.restDaysOrClearance,
      recommendationsOrRemarks: tpl.recommendationsOrRemarks,
    }));
    if (tpl.selectedLabs && tpl.selectedLabs.length > 0) {
      setTplLabs(tpl.selectedLabs);
    }
    setTplAppliedId(tpl.id);
    setTplError('');
  };

  const handleToggleTplLab = (lab: string) => {
    setTplLabs((prev) =>
      prev.includes(lab) ? prev.filter((item) => item !== lab) : [...prev, lab]
    );
  };

  const handleSubmitNewTemplate = async (e: FormEvent) => {
    e.preventDefault();
    setTplError('');

    if (tplPatientName.trim().length < 2) {
      setTplError('Please enter the patient full name (at least 2 characters).');
      return;
    }
    if (!tplAge.trim()) {
      setTplError('Please enter the patient age.');
      return;
    }
    const signOffErr = validateDoctorSignOff(tplDoctor);
    if (signOffErr) {
      setTplError(signOffErr);
      return;
    }
    if (tplServiceId === 'lab_request' && tplLabs.length === 0) {
      setTplError('Please select at least one laboratory or diagnostic test.');
      return;
    }
    if (tplServiceId !== 'lab_request' && !tplDoctor.findingsOrAssessment.trim()) {
      setTplError('Please enter findings/assessment or select a clinical template.');
      return;
    }

    const svc = getServiceById(tplServiceId);
    const existingIds = new Set(requests.map((r) => r.id));
    const cleanedRef = tplRefId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    const finalId =
      cleanedRef.length >= 4 ? cleanedRef : generateReferenceId(existingIds);
    const nowIso = new Date().toISOString();
    const isLabFlow =
      tplServiceId === 'lab_request' || tplServiceId === 'lab_interpretation';

    const record: MedNoteRequest = {
      id: finalId,
      createdAt: nowIso,
      serviceId: svc.id,
      serviceName: svc.title,
      fee: svc.fee,
      fullName: tplPatientName.trim(),
      ageSex: `${tplAge.trim()} / ${tplSex}`.slice(0, 40),
      email: tplEmail.trim() || 'walkin@clinic.local',
      mobileNumber: tplMobile.trim() || 'On File',
      clinicalNotes:
        tplNotes.trim() || 'Created and signed directly in Doctor Portal using template.',
      paymentApp: 'GCash',
      paymentReferenceNumber: 'DIRECT-ISSUE',
      privacyConsentAccepted: true,
      status: 'Issued',
      labRequest: isLabFlow ? { selectedLabs: tplLabs } : undefined,
      doctorData: {
        ...tplDoctor,
        issuedAt: nowIso,
      },
    };

    setIsTplSaving(true);
    try {
      await onCreateManualRecord(record);
      saveDoctorProfile({
        physicianName: tplDoctor.physicianName.trim(),
        credentials: tplDoctor.credentials.trim() || 'MD',
        prcLicenseNumber: tplDoctor.prcLicenseNumber.trim(),
        signatureMode: tplDoctor.signatureMode,
        typedSignature: tplDoctor.typedSignature,
        drawnSignatureDataUrl: tplDoctor.drawnSignatureDataUrl,
      });
      setSavedProfile({
        physicianName: tplDoctor.physicianName.trim(),
        credentials: tplDoctor.credentials.trim() || 'MD',
        prcLicenseNumber: tplDoctor.prcLicenseNumber.trim(),
        signatureMode: tplDoctor.signatureMode,
        typedSignature: tplDoctor.typedSignature,
        drawnSignatureDataUrl: tplDoctor.drawnSignatureDataUrl,
      });
      setSelectedId(record.id);
      setIssuedSuccessRef(record.id);
      setShowTemplateModal(false);
    } catch (error) {
      setTplError(formatFirebaseQuotaOrPermissionMessage(error));
    } finally {
      setIsTplSaving(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    setIsSigningIn(true);
    try {
      await onSignInGoogle();
    } finally {
      setIsSigningIn(false);
    }
  };

  // Auth Gate inside Doctor Portal (required by Firestore security rules)
  if (!isAuthReady) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-3">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#d92140]" aria-hidden="true" />
        <p className="text-sm font-semibold text-[#181d25]">
          Connecting to Burgo Healthcare Clinic database...
        </p>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#fff1f3] text-[#d92140] border border-[#fecdd6]">
            {authUserEmail ? (
              <ShieldAlert className="h-6 w-6 text-amber-600" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#181d25]">
              {authUserEmail
                ? 'Clinic Google Account Required'
                : 'Sign In to Sync Doctor Portal'}
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
              {authUserEmail
                ? `You are signed in as ${authUserEmail}, which is not authorized to access patient records. Please sign in with the authorized clinic Google account.`
                : 'Access verified. Sign in with your authorized clinic Google account to sync patient submissions and upload signed certificates across devices.'}
            </p>
          </div>

          {isInAppBrowser() && !authError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              Facebook / Messenger&apos;s built-in browser blocks Google Sign-In. Tap the <strong>⋯</strong> menu and choose <strong>Open in browser</strong> (Chrome or Safari), then sign in there.
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={handleGoogleSignInClick}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d92140] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#be1936] disabled:opacity-65"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in with Google</span>
              )}
            </button>

            {authUserEmail && (
              <button
                type="button"
                onClick={onSignOutGoogle}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const pendingCount = requests.filter((r) => r.status === 'Pending Review').length;
  const issuedCount = requests.filter((r) => r.status === 'Issued').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      {/* Portal Top Toolbar */}
      <section className="no-print flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-[#181d25]">
              Doctor Portal
            </h1>
            {authUserEmail && (
              <span className="rounded-lg border border-[#fecdd6] bg-[#fff5f7] px-2 py-0.5 text-[11px] font-medium text-[#be1936]">
                {authUserEmail}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Verify payments, upload signed certificates (PDF/image), or generate signed PDFs directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-3 text-xs text-slate-600 mr-1 font-mono-tabular">
            <span>
              Pending: <strong className="text-amber-700">{pendingCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Issued: <strong className="text-emerald-700">{issuedCount}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleOpenNewTemplateModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d92140] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#be1936] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
          >
            <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New From Template</span>
          </button>

          <button
            type="button"
            onClick={handleOpenQuickUpload}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#fecdd6] bg-[#fff1f3] px-3.5 py-2 text-xs font-semibold text-[#be1936] transition-colors hover:bg-[#ffe4e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Signed Cert</span>
          </button>

          {legacySampleRequests.length > 0 && (
            <button
              type="button"
              disabled={isPurgingSamples}
              onClick={handlePurgeLegacySamples}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
            >
              {isPurgingSamples ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Removing Samples...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear Sample Patients ({legacySampleRequests.length})</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onSignOutGoogle}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>

      {(syncError || actionError) && (
        <div
          role="alert"
          className="no-print rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          {actionError || syncError}
        </div>
      )}

      {issuedSuccessRef && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>
              Signed &amp; issued live to patient app — Reference ID{' '}
              <strong className="font-mono-tabular">{issuedSuccessRef}</strong>. The patient can now download it immediately.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIssuedSuccessRef(null)}
            aria-label="Dismiss confirmation"
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Request Queue */}
        <aside className="no-print lg:col-span-4 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or reference ID..."
                aria-label="Search requests"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-xs text-[#181d25] placeholder:text-slate-400 focus:border-[#d92140] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(['All', 'Pending Review', 'Issued'] as const).map((tab) => {
                const active = filterStatus === tab;
                const label = tab === 'Pending Review' ? 'Pending' : tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterStatus(tab)}
                    className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#d92140] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-[#181d25]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {isSyncing && requests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center space-y-2">
                <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#d92140]" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-700">
                  Loading clinic queue...
                </p>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#181d25]">
                  {requests.length === 0
                    ? 'No patient requests yet'
                    : 'No matching requests found'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {requests.length === 0
                    ? 'New patient submissions appear here automatically, or click "New From Template" / "Upload Signed Cert" above.'
                    : 'Try clearing your search or status filter.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
                {filteredRequests.map((req) => {
                  const isSelected = req.id === selectedId;
                  const isIssued = req.status === 'Issued';
                  return (
                    <li key={req.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(req.id)}
                        className={`w-full rounded-xl border p-3 text-left transition-all ${
                          isSelected
                            ? 'border-[#d92140] bg-[#fff5f7] ring-1 ring-[#d92140]/20'
                            : 'border-slate-200 bg-white hover:border-[#fda4b4] hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-[#181d25] font-mono-tabular">
                            {req.id}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isIssued
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <div className="mt-1 text-xs font-semibold text-[#181d25] truncate">
                          {req.fullName}
                        </div>

                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span className="truncate">{req.serviceName}</span>
                          <span className="font-mono-tabular font-semibold text-[#181d25] shrink-0">
                            {formatPhp(req.fee)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 font-mono-tabular">
                          <span>{req.paymentApp}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[140px]">
                            Ref: {req.paymentReferenceNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortDateTime(req.createdAt)}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Column: Issuance Editor & Official Print Preview */}
        <main className="lg:col-span-8 space-y-6">
          {selectedRequest && livePreviewRequest ? (
            <>
              {/* Editor Card */}
              <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-[#181d25]">
                        Issue Document — {selectedRequest.id}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {selectedRequest.fullName} ({selectedRequest.ageSex}) · {selectedRequest.serviceName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor="doc-status-select" className="text-xs font-medium text-slate-600">
                      Mark as:
                    </label>
                    <select
                      id="doc-status-select"
                      value={draftStatus}
                      disabled={isSaving}
                      onChange={(e) => {
                        const next = e.target.value as RequestStatus;
                        void persistChanges(next);
                      }}
                      className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-[#181d25] focus:border-[#d92140] focus:outline-none"
                    >
                      <option value="Pending Review">Pending Review</option>
                      <option value="Issued">Issued</option>
                    </select>
                  </div>
                </div>

                {/* Upload Signed Certificate File Box */}
                <div className="rounded-xl border border-[#fecdd6] bg-[#fff5f7] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-[#181d25]">
                        Option A: Upload Signed Certificate / Lab Request (PDF or Image)
                      </h3>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Upload an already-signed PDF (&le;5 MB) or JPG/PNG photo so the patient can download it using their Reference ID.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => certFileInputRef.current?.click()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#d92140] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#be1936] disabled:opacity-65"
                    >
                      <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {draftUploadedDoc || selectedRequest.uploadedFileMeta
                          ? 'Replace File'
                          : 'Upload Signed File'}
                      </span>
                    </button>
                    <input
                      ref={certFileInputRef}
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      onChange={handleCertFileUpload}
                      className="hidden"
                    />
                  </div>

                  {uploadError && (
                    <p className="text-xs font-medium text-rose-600" role="alert">
                      {uploadError}
                    </p>
                  )}

                  {loadingFileId === selectedRequest.id && !draftUploadedDoc && (
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d92140]" aria-hidden="true" />
                      <span>Loading signed attachment...</span>
                    </div>
                  )}

                  {draftUploadedDoc && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span className="font-semibold text-[#181d25] truncate">
                          {draftUploadedDoc.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={draftUploadedDoc.dataUrl}
                          download={draftUploadedDoc.fileName}
                          className="font-semibold text-[#d92140] hover:underline"
                        >
                          Download
                        </a>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={handleRemoveUploadedCert}
                          className="font-medium text-rose-600 hover:underline disabled:opacity-50"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Patient Payment & Clinical Intake Reference */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#181d25]">
                      Payment Verification:{' '}
                      <span className="font-mono-tabular text-[#d92140]">
                        {formatPhp(selectedRequest.fee)}
                      </span>{' '}
                      via {selectedRequest.paymentApp}
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#181d25]">
                      Ref #: {selectedRequest.paymentReferenceNumber}
                    </span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 text-slate-700">
                    <span className="font-semibold text-[#181d25]">Patient Notes: </span>
                    <span className="whitespace-pre-line">{selectedRequest.clinicalNotes}</span>
                  </div>
                </div>

                {/* Patient-Uploaded Lab Result Viewer (Admin-only, for Lab Result Interpretation) */}
                {selectedRequest.serviceId === 'lab_interpretation' &&
                  selectedRequest.labResultFileMeta && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-bold text-[#181d25]">
                            Patient&apos;s Submitted Lab Result
                          </h3>
                          <p className="text-[11px] text-slate-600">
                            {selectedRequest.labResultFileMeta.fileName}
                          </p>
                        </div>
                        {patientLabFile && (
                          <a
                            href={patientLabFile.dataUrl}
                            download={patientLabFile.fileName}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Download Lab Result</span>
                          </a>
                        )}
                      </div>

                      {loadingPatientLabId === selectedRequest.id && (
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d92140]" aria-hidden="true" />
                          <span>Loading submitted lab result...</span>
                        </div>
                      )}

                      {patientLabError && (
                        <p className="text-xs font-medium text-rose-600" role="alert">
                          {patientLabError}
                        </p>
                      )}

                      {patientLabFile?.mimeType.startsWith('image/') && (
                        <div className="rounded-lg border border-emerald-200 bg-white p-2 text-center">
                          <img
                            src={patientLabFile.dataUrl}
                            alt={`Lab result uploaded by ${selectedRequest.fullName}`}
                            className="mx-auto max-h-96 w-auto rounded object-contain"
                          />
                        </div>
                      )}

                      {patientLabFile?.mimeType === 'application/pdf' && (
                        <div className="overflow-hidden rounded-lg border border-emerald-200 bg-white">
                          <iframe
                            src={patientLabFile.dataUrl}
                            title={`Lab result PDF for ${selectedRequest.fullName}`}
                            className="h-80 w-full"
                          />
                        </div>
                      )}
                    </div>
                  )}

                {/* Option B: Built-in Document Generator */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Option B: Fill Template, Sign &amp; Issue Directly
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      {savedProfile && (
                        <button
                          type="button"
                          onClick={handleApplyProfileToDraft}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#fecdd6] hover:bg-[#fff5f7] hover:text-[#be1936]"
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Auto-Fill Profile</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveDefaultProfile}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#fecdd6] bg-[#fff5f7] px-2.5 py-1 text-[11px] font-semibold text-[#be1936] hover:bg-[#ffe4e8]"
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {profileSavedNotice ? 'Saved as Default!' : 'Save as My Default'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Clinical Templates */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181d25]">
                        <FileText className="h-3.5 w-3.5 text-[#d92140]" aria-hidden="true" />
                        Quick Clinical Templates ({getServiceById(getTemplateKey(selectedRequest.serviceId)).shortTitle})
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Click to fill, then edit &amp; sign below
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {CLINICAL_TEMPLATES[getTemplateKey(selectedRequest.serviceId)].map((tpl) => {
                        const isActive = appliedTemplateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleApplyTemplate(tpl)}
                            className={`rounded-xl border p-2.5 text-left transition-colors ${
                              isActive
                                ? 'border-[#d92140] bg-[#fff5f7] ring-1 ring-[#d92140]/20'
                                : 'border-slate-200 bg-white hover:border-[#fda4b4] hover:bg-[#fff9fa]'
                            }`}
                          >
                            <div className="text-xs font-semibold text-[#181d25] leading-snug">
                              {tpl.label}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                              {tpl.summary}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="doc-physician-name"
                        className="block text-xs font-medium text-slate-800 mb-1"
                      >
                        Attending Physician Name
                      </label>
                      <input
                        id="doc-physician-name"
                        type="text"
                        value={draftDoctor.physicianName}
                        onChange={(e) =>
                          setDraftDoctor({ ...draftDoctor, physicianName: e.target.value })
                        }
                        placeholder="e.g., Dr. Juan D. Santos"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="doc-credentials"
                        className="block text-xs font-medium text-slate-800 mb-1"
                      >
                        Credentials / Specialty
                      </label>
                      <input
                        id="doc-credentials"
                        type="text"
                        value={draftDoctor.credentials}
                        onChange={(e) =>
                          setDraftDoctor({ ...draftDoctor, credentials: e.target.value })
                        }
                        placeholder="e.g., MD, Internist, Family Med"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="doc-prc-license"
                        className="block text-xs font-medium text-slate-800 mb-1"
                      >
                        PRC License Number
                      </label>
                      <input
                        id="doc-prc-license"
                        type="text"
                        value={draftDoctor.prcLicenseNumber}
                        onChange={(e) =>
                          setDraftDoctor({ ...draftDoctor, prcLicenseNumber: e.target.value })
                        }
                        placeholder="e.g., 0123456"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono-tabular text-[#181d25] focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                      />
                    </div>
                  </div>

                  {(selectedRequest.serviceId === 'lab_request' ||
                    selectedRequest.serviceId === 'lab_interpretation') && (
                    <div className="space-y-2 rounded-xl border border-[#fecdd6] bg-[#fff5f7] p-3.5">
                      <div className="text-xs font-semibold text-[#181d25]">
                        {selectedRequest.serviceId === 'lab_interpretation'
                          ? 'Reviewed Lab Result Categories'
                          : 'Confirm General Medicine Lab Tests'}
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {(selectedRequest.serviceId === 'lab_interpretation'
                          ? LAB_RESULT_CATEGORIES
                          : GENERAL_MEDICINE_LABS.map((l) => l.name)
                        ).map((lab) => {
                          const checked = draftLabs.includes(lab);
                          return (
                            <label
                              key={lab}
                              className="flex cursor-pointer items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs border border-slate-200"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleLab(lab)}
                                className="accent-[#d92140] h-3.5 w-3.5"
                              />
                              <span className="text-slate-800 leading-snug">{lab}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="doc-findings"
                        className="block text-xs font-medium text-slate-800 mb-1"
                      >
                        {selectedRequest.serviceId === 'lab_interpretation'
                          ? 'Summary of Findings / Key Lab Values'
                          : selectedRequest.serviceId === 'lab_request' ||
                              selectedRequest.serviceId === 'pregnancy_lab'
                            ? 'Clinical Indication / Impression'
                            : 'Clinical Findings / Impression / Assessment'}
                      </label>
                      <textarea
                        id="doc-findings"
                        rows={selectedRequest.serviceId === 'lab_interpretation' ? 3 : 2}
                        value={draftDoctor.findingsOrAssessment}
                        onChange={(e) =>
                          setDraftDoctor({
                            ...draftDoctor,
                            findingsOrAssessment: e.target.value,
                          })
                        }
                        placeholder={
                          selectedRequest.serviceId === 'lab_interpretation'
                            ? 'Summarize abnormal and notable normal lab findings clearly for the patient...'
                            : 'Enter clinical impression, diagnosis, or written assessment...'
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                      />
                    </div>

                    {selectedRequest.serviceId !== 'lab_request' &&
                      selectedRequest.serviceId !== 'pregnancy_lab' && (
                        <div>
                          <label
                            htmlFor="doc-clearance"
                            className="block text-xs font-medium text-slate-800 mb-1"
                          >
                            {selectedRequest.serviceId === 'fit_to_work'
                              ? 'Fit-to-Work Clearance Statement'
                              : selectedRequest.serviceId === 'lab_interpretation'
                                ? 'Overall Interpretation Status'
                                : 'Rest Days / Excuse / Follow-up Statement'}
                          </label>
                          <input
                            id="doc-clearance"
                            type="text"
                            value={draftDoctor.restDaysOrClearance}
                            onChange={(e) =>
                              setDraftDoctor({
                                ...draftDoctor,
                                restDaysOrClearance: e.target.value,
                              })
                            }
                            placeholder={
                              selectedRequest.serviceId === 'fit_to_work'
                                ? 'e.g., Physically FIT TO RETURN TO WORK effective immediately.'
                                : selectedRequest.serviceId === 'lab_interpretation'
                                  ? 'e.g., Mild abnormality — diet/lifestyle changes & repeat test advised.'
                                  : 'e.g., Advised two (2) days of rest from December 18 to 19, 2026.'
                            }
                            className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                          />
                        </div>
                      )}

                    <div>
                      <label
                        htmlFor="doc-remarks"
                        className="block text-xs font-medium text-slate-800 mb-1"
                      >
                        {selectedRequest.serviceId === 'lab_interpretation'
                          ? 'Clinical Explanation, Recommendations & Next Steps'
                          : 'Recommendations / Medical Advice / Remarks'}
                      </label>
                      <textarea
                        id="doc-remarks"
                        rows={selectedRequest.serviceId === 'lab_interpretation' ? 3 : 2}
                        value={draftDoctor.recommendationsOrRemarks}
                        onChange={(e) =>
                          setDraftDoctor({
                            ...draftDoctor,
                            recommendationsOrRemarks: e.target.value,
                          })
                        }
                        placeholder={
                          selectedRequest.serviceId === 'lab_interpretation'
                            ? 'Explain what the results mean in plain language, suggested lifestyle changes, repeat labs, or when to see a doctor in person...'
                            : 'Enter patient instructions, warning signs, or laboratory preparation reminders...'
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none focus:ring-2 focus:ring-[#d92140]/20"
                      />

                      {/* One-Click Disclaimer Clause Presets */}
                      <div className="mt-2 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-600">Add optional disclaimer clause:</span>
                          <span>Standard service disclaimer is auto-printed below</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {DISCLAIMER_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() =>
                                setDraftDoctor((prev) => ({
                                  ...prev,
                                  recommendationsOrRemarks: appendDisclaimerText(
                                    prev.recommendationsOrRemarks,
                                    preset.text
                                  ),
                                }))
                              }
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#fecdd6] hover:bg-[#fff5f7] hover:text-[#be1936]"
                            >
                              + {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Signature Input */}
                  <SignaturePad
                    mode={draftDoctor.signatureMode}
                    typedSignature={draftDoctor.typedSignature}
                    drawnSignatureDataUrl={draftDoctor.drawnSignatureDataUrl}
                    onModeChange={(signatureMode) =>
                      setDraftDoctor({ ...draftDoctor, signatureMode })
                    }
                    onTypedChange={(typedSignature) =>
                      setDraftDoctor({ ...draftDoctor, typedSignature })
                    }
                    onDrawnChange={(drawnSignatureDataUrl) =>
                      setDraftDoctor({ ...draftDoctor, drawnSignatureDataUrl })
                    }
                  />
                </div>

                {issueValidationError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {issueValidationError}
                  </div>
                )}

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleSignAndIssue}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#d92140] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#be1936] disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Issuing...</span>
                        </>
                      ) : savedNotice ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Issued Live to Patient</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>Sign &amp; Issue Directly to Patient</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintOfficial}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#181d25] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                    >
                      <Printer className="h-4 w-4 text-[#d92140]" aria-hidden="true" />
                      <span>Print / Save Official PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyReleaseEmail}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d92140]"
                    >
                      {copiedEmail ? (
                        <>
                          <ClipboardCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                          <span>Copied Email Template</span>
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4 text-slate-500" aria-hidden="true" />
                          <span>Copy Release Email</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Purge / Delete Record */}
                  <div>
                    {confirmDeleteId === selectedRequest.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={async () => {
                            setIsSaving(true);
                            try {
                              await onDeleteRequest(selectedRequest.id);
                              setConfirmDeleteId(null);
                            } catch (error) {
                              setActionError(formatFirebaseQuotaOrPermissionMessage(error));
                            } finally {
                              setIsSaving(false);
                            }
                          }}
                          className="min-h-[38px] rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-65"
                        >
                          Confirm Purge
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedRequest.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete / Purge Record</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Live Official Signed Document Preview */}
              <section className="print-only-container space-y-2">
                <div className="no-print flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Official Preview
                  </span>
                  <span className="text-xs text-slate-500">
                    Prints as single-page PDF
                  </span>
                </div>
                <DocumentSheet request={livePreviewRequest} mode="official" />
              </section>
            </>
          ) : (
            <div className="no-print rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-[#181d25]">
                Select a request from the queue to review and issue
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Or click &ldquo;New From Template&rdquo; / &ldquo;Upload Signed Cert&rdquo; above to create one directly.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Quick "+ Upload Signed Cert" Modal */}
      {showQuickUploadModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-upload-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="quick-upload-title" className="text-base font-bold text-[#181d25]">
                  Upload Signed Certificate for Patient
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Create an issued record so the patient can download their signed PDF or image using their Reference ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickUploadModal(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleQuickSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="quick-patient-name"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Patient Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="quick-patient-name"
                  type="text"
                  required
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Dela Cruz, Maria Santos"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#181d25] focus:border-[#d92140] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="quick-service"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Document Type
                  </label>
                  <select
                    id="quick-service"
                    value={quickServiceId}
                    onChange={(e) => setQuickServiceId(e.target.value as ServiceId)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  >
                    {SERVICES.map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="quick-ref-id"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Reference Number
                  </label>
                  <input
                    id="quick-ref-id"
                    type="text"
                    value={quickRefId}
                    onChange={(e) => setQuickRefId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono-tabular font-semibold text-[#d92140] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="quick-cert-file"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Signed Certificate File (PDF &le;5 MB, PNG, JPG) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="quick-cert-file"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={handleQuickFileSelect}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#fff1f3] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#d92140] hover:file:bg-[#ffe4e8]"
                />
                {quickFile && (
                  <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                    Selected: {quickFile.fileName}
                  </p>
                )}
              </div>

              {quickError && (
                <p className="text-xs font-medium text-rose-600" role="alert">
                  {quickError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickUploadModal(false)}
                  className="min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isQuickSaving}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d92140] px-4 py-2 text-xs font-semibold text-white hover:bg-[#be1936] disabled:opacity-65"
                >
                  {isQuickSaving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <span>Save &amp; Issue Certificate</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* "+ New From Template" Quick Direct-Issue Modal */}
      {showTemplateModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpl-modal-title"
        >
          <div className="my-6 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <h2 id="tpl-modal-title" className="text-base font-bold text-[#181d25]">
                  New Document From Template
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Create, fill, sign, and publish a document directly to the app for walk-in or offline patients.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewTemplate} className="mt-4 space-y-4">
              {/* Document Type & Ref ID */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="tpl-service" className="block text-xs font-medium text-slate-800 mb-1">
                    Document Type
                  </label>
                  <select
                    id="tpl-service"
                    value={tplServiceId}
                    onChange={(e) => handleTplServiceChange(e.target.value as ActiveServiceId)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  >
                    {SERVICES.map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl-ref-id" className="block text-xs font-medium text-slate-800 mb-1">
                    Reference ID
                  </label>
                  <input
                    id="tpl-ref-id"
                    type="text"
                    value={tplRefId}
                    onChange={(e) => setTplRefId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono-tabular font-semibold text-[#d92140] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
              </div>

              {/* Patient Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label htmlFor="tpl-patient-name" className="block text-xs font-medium text-slate-800 mb-1">
                    Patient Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="tpl-patient-name"
                    type="text"
                    required
                    value={tplPatientName}
                    onChange={(e) => setTplPatientName(e.target.value)}
                    placeholder="Dela Cruz, Juan Santos"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="tpl-age" className="block text-xs font-medium text-slate-800 mb-1">
                    Age <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="tpl-age"
                    type="number"
                    min={0}
                    max={120}
                    required
                    value={tplAge}
                    onChange={(e) => setTplAge(e.target.value)}
                    placeholder="28"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="tpl-sex" className="block text-xs font-medium text-slate-800 mb-1">
                    Sex
                  </label>
                  <select
                    id="tpl-sex"
                    value={tplSex}
                    onChange={(e) => setTplSex(e.target.value as 'Female' | 'Male')}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tpl-email" className="block text-xs font-medium text-slate-800 mb-1">
                    Patient Email (optional)
                  </label>
                  <input
                    id="tpl-email"
                    type="email"
                    value={tplEmail}
                    onChange={(e) => setTplEmail(e.target.value)}
                    placeholder="patient@email.com"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-mobile" className="block text-xs font-medium text-slate-800 mb-1">
                    Mobile Number (optional)
                  </label>
                  <input
                    id="tpl-mobile"
                    type="tel"
                    value={tplMobile}
                    onChange={(e) => setTplMobile(e.target.value)}
                    placeholder="0917 123 4567"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
              </div>

              {/* Clinical Templates Picker */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="text-xs font-semibold text-[#181d25]">
                  Pick a Clinical Template
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CLINICAL_TEMPLATES[tplServiceId].map((tpl) => {
                    const active = tplAppliedId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleApplyModalTemplate(tpl)}
                        className={`rounded-xl border p-2 text-left transition-colors ${
                          active
                            ? 'border-[#d92140] bg-[#fff5f7] ring-1 ring-[#d92140]/20'
                            : 'border-slate-200 bg-white hover:border-[#fda4b4]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#181d25] leading-snug">
                          {tpl.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                          {tpl.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lab Tests Checkboxes */}
              {(tplServiceId === 'lab_request' || tplServiceId === 'lab_interpretation') && (
                <div className="rounded-xl border border-[#fecdd6] bg-[#fff5f7] p-3 space-y-2">
                  <div className="text-xs font-semibold text-[#181d25]">
                    {tplServiceId === 'lab_interpretation'
                      ? 'Reviewed Lab Result Categories'
                      : 'Requested Laboratory / Diagnostic Tests'}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 max-h-40 overflow-y-auto pr-1">
                    {(tplServiceId === 'lab_interpretation'
                      ? LAB_RESULT_CATEGORIES
                      : GENERAL_MEDICINE_LABS.map((l) => l.name)
                    ).map((lab) => (
                      <label
                        key={lab}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={tplLabs.includes(lab)}
                          onChange={() => handleToggleTplLab(lab)}
                          className="accent-[#d92140] h-3.5 w-3.5"
                        />
                        <span className="text-slate-800 leading-snug">{lab}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Physician Identity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="tpl-physician-name" className="block text-xs font-medium text-slate-800 mb-1">
                    Physician Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="tpl-physician-name"
                    type="text"
                    required
                    value={tplDoctor.physicianName}
                    onChange={(e) =>
                      setTplDoctor({ ...tplDoctor, physicianName: e.target.value })
                    }
                    placeholder="Dr. Juan D. Santos"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-credentials" className="block text-xs font-medium text-slate-800 mb-1">
                    Credentials
                  </label>
                  <input
                    id="tpl-credentials"
                    type="text"
                    value={tplDoctor.credentials}
                    onChange={(e) =>
                      setTplDoctor({ ...tplDoctor, credentials: e.target.value })
                    }
                    placeholder="MD"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-prc" className="block text-xs font-medium text-slate-800 mb-1">
                    PRC License No. <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="tpl-prc"
                    type="text"
                    required
                    value={tplDoctor.prcLicenseNumber}
                    onChange={(e) =>
                      setTplDoctor({ ...tplDoctor, prcLicenseNumber: e.target.value })
                    }
                    placeholder="0123456"
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono-tabular text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
              </div>

              {/* Clinical Content */}
              <div className="space-y-3">
                <div>
                  <label htmlFor="tpl-findings" className="block text-xs font-medium text-slate-800 mb-1">
                    {tplServiceId === 'lab_interpretation'
                      ? 'Summary of Findings / Key Lab Values'
                      : tplServiceId === 'lab_request'
                        ? 'Clinical Indication / Impression'
                        : 'Clinical Findings / Impression'}
                  </label>
                  <textarea
                    id="tpl-findings"
                    rows={2}
                    value={tplDoctor.findingsOrAssessment}
                    onChange={(e) =>
                      setTplDoctor({ ...tplDoctor, findingsOrAssessment: e.target.value })
                    }
                    placeholder="Select a template above or type findings..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>

                {tplServiceId !== 'lab_request' && (
                  <div>
                    <label htmlFor="tpl-clearance" className="block text-xs font-medium text-slate-800 mb-1">
                      {tplServiceId === 'fit_to_work'
                        ? 'Fit-to-Work Clearance Statement'
                        : tplServiceId === 'lab_interpretation'
                          ? 'Overall Interpretation Status'
                          : 'Rest Days / Excuse Statement'}
                    </label>
                    <input
                      id="tpl-clearance"
                      type="text"
                      value={tplDoctor.restDaysOrClearance}
                      onChange={(e) =>
                        setTplDoctor({ ...tplDoctor, restDaysOrClearance: e.target.value })
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="tpl-remarks" className="block text-xs font-medium text-slate-800 mb-1">
                    Recommendations / Remarks
                  </label>
                  <textarea
                    id="tpl-remarks"
                    rows={2}
                    value={tplDoctor.recommendationsOrRemarks}
                    onChange={(e) =>
                      setTplDoctor({ ...tplDoctor, recommendationsOrRemarks: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {DISCLAIMER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setTplDoctor((prev) => ({
                            ...prev,
                            recommendationsOrRemarks: appendDisclaimerText(
                              prev.recommendationsOrRemarks,
                              preset.text
                            ),
                          }))
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 hover:border-[#fecdd6] hover:bg-[#fff5f7] hover:text-[#be1936]"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="tpl-notes" className="block text-xs font-medium text-slate-800 mb-1">
                    Internal Intake / Reason Note (optional)
                  </label>
                  <input
                    id="tpl-notes"
                    type="text"
                    value={tplNotes}
                    onChange={(e) => setTplNotes(e.target.value)}
                    placeholder="e.g., Walk-in review / direct request"
                    className="w-full min-h-[38px] rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#181d25] focus:border-[#d92140] focus:outline-none"
                  />
                </div>
              </div>

              {/* Auto-Included Disclaimer Notice */}
              <div className="rounded-xl border border-slate-200 bg-[#fbfbfc] p-3 text-[11px] leading-relaxed text-slate-600">
                <span className="font-bold uppercase tracking-wider text-slate-700">
                  Auto-Printed Disclaimer:{' '}
                </span>
                {OFFICIAL_SERVICE_DISCLAIMERS[tplServiceId]}
              </div>

              {/* Signature Pad */}
              <SignaturePad
                mode={tplDoctor.signatureMode}
                typedSignature={tplDoctor.typedSignature}
                drawnSignatureDataUrl={tplDoctor.drawnSignatureDataUrl}
                onModeChange={(signatureMode) =>
                  setTplDoctor({ ...tplDoctor, signatureMode })
                }
                onTypedChange={(typedSignature) =>
                  setTplDoctor({ ...tplDoctor, typedSignature })
                }
                onDrawnChange={(drawnSignatureDataUrl) =>
                  setTplDoctor({ ...tplDoctor, drawnSignatureDataUrl })
                }
              />

              {tplError && (
                <p className="text-xs font-medium text-rose-600" role="alert">
                  {tplError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isTplSaving}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d92140] px-4 py-2 text-xs font-semibold text-white hover:bg-[#be1936] disabled:opacity-65"
                >
                  {isTplSaving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Issuing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign &amp; Issue to App</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
