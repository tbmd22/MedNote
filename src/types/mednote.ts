export type ServiceId =
  | 'medcert'
  | 'fit_to_work'
  | 'lab_request'
  | 'lab_interpretation'
  | 'pregnancy_lab'; // Retained strictly for legacy Firestore records

export type TrimesterId = 'first' | 'second' | 'third';

export type PaymentApp = 'GCash' | 'Maya' | 'Bank Transfer (QR Ph)';

export type RequestStatus = 'Pending Review' | 'Issued';

export interface ServiceOption {
  id: Exclude<ServiceId, 'pregnancy_lab'>;
  title: string;
  shortTitle: string;
  documentTitle: string;
  fee: number;
  description: string;
  notesPrompt: string;
  notesPlaceholder: string;
}

export interface LabRequestDetails {
  selectedLabs: string[];
}

// Retained strictly for reading legacy records already stored in Firestore
export interface PrenatalDetails {
  trimester: TrimesterId;
  lmpDate: string;
  aog: string;
  selectedLabs: string[];
}

export interface DoctorIssuanceData {
  physicianName: string;
  credentials: string;
  prcLicenseNumber: string;
  findingsOrAssessment: string;
  recommendationsOrRemarks: string;
  restDaysOrClearance: string;
  signatureMode: 'typed' | 'drawn';
  typedSignature: string;
  drawnSignatureDataUrl: string;
  issuedAt: string;
}

export interface UploadedSignedDocument {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  uploadedAt: string;
}

export interface UploadedFileMeta {
  fileName: string;
  mimeType: string;
  uploadedAt: string;
}

export interface MedNoteRequest {
  id: string; // e.g. MN-48K9P2
  createdAt: string;
  serviceId: ServiceId;
  serviceName: string;
  fee: number;
  fullName: string;
  ageSex: string;
  email: string;
  mobileNumber: string;
  clinicalNotes: string;
  labRequest?: LabRequestDetails;
  labResultFileMeta?: UploadedFileMeta;
  patientLabResultFile?: UploadedSignedDocument;
  prenatal?: PrenatalDetails;
  paymentApp: PaymentApp;
  paymentReferenceNumber: string;
  privacyConsentAccepted: boolean;
  status: RequestStatus;
  doctorData?: DoctorIssuanceData;
  uploadedFileMeta?: UploadedFileMeta;
  uploadedSignedDocument?: UploadedSignedDocument;
}
