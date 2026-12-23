import {
  DEFAULT_PHYSICIAN_SIGNATURE_PATH,
  DEFAULT_SELECTED_GENERAL_LABS,
  SERVICES,
  STORAGE_KEY,
} from '../config/mednoteConfig';
import type { MedNoteRequest, ServiceId, ServiceOption } from '../types/mednote';

/**
 * Generates a unique MedNote reference code: MN-XXXXXX
 */
export function generateReferenceId(existingIds: Set<string> = new Set()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let candidate = '';
  let attempts = 0;

  do {
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    candidate = `MN-${suffix}`;
    attempts++;
  } while (existingIds.has(candidate) && attempts < 20);

  return candidate;
}

/**
 * Formats Philippine Peso cleanly.
 */
export function formatPhp(amount: number): string {
  return `₱${amount.toLocaleString('en-PH')}`;
}

/**
 * Formats ISO date strings into readable Philippine clinical format.
 */
export function formatClinicalDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDateTime(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getServiceById(serviceId: ServiceId): ServiceOption {
  if (serviceId === 'pregnancy_lab') {
    return SERVICES.find((s) => s.id === 'lab_request') ?? SERVICES[0];
  }
  return SERVICES.find((s) => s.id === serviceId) ?? SERVICES[0];
}

export function loadRequests(): MedNoteRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRequests(requests: MedNoteRequest[]): void {
  try {
    const slim = requests.map(({ patientLabResultFile: _p, uploadedSignedDocument: _u, ...rest }) => {
      void _p;
      void _u;
      return rest;
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Builds a polite, ready-to-send patient release email for the Doctor Portal.
 */
export function buildReleaseEmail(req: MedNoteRequest): string {
  const physicianLine = req.doctorData?.physicianName
    ? `Reviewed by: ${req.doctorData.physicianName}${req.doctorData.credentials ? `, ${req.doctorData.credentials}` : ''}`
    : 'Reviewed by a PRC-licensed MedNote physician';

  return `Subject: MedNote Document Ready — Ref ${req.id}

Dear ${req.fullName},

Good day. Your ${req.serviceName} request (Reference ID: ${req.id}) has been reviewed and completed in writing by a licensed physician.

Please find your official signed PDF document attached to this email. You may download, print, or share it directly with your employer, school, or healthcare provider.

Document Summary:
- Reference ID: ${req.id}
- Service: ${req.serviceName}
- ${physicianLine}

For document verification, recipients may confirm using Reference ID ${req.id} via this clinic email.

In accordance with the Data Privacy Act of 2012 (RA 10173), your temporary portal intake record will be purged after our standard retention window. Please save a copy of your PDF for your personal records.

Wishing you good health,
MedNote Online Medical Portal`;
}

/**
 * Creates realistic sample requests strictly for testing inside the Doctor Portal.
 */
export function createSampleRequests(existingIds: Set<string>): MedNoteRequest[] {
  const medCertId = generateReferenceId(existingIds);
  existingIds.add(medCertId);
  const labId = generateReferenceId(existingIds);
  existingIds.add(labId);
  const interpretId = generateReferenceId(existingIds);
  existingIds.add(interpretId);
  const ftwId = generateReferenceId(existingIds);
  existingIds.add(ftwId);

  const now = Date.now();

  return [
    {
      id: medCertId,
      createdAt: new Date(now - 1000 * 60 * 35).toISOString(),
      serviceId: 'medcert',
      serviceName: 'Medical Certificate',
      fee: 350,
      fullName: 'Camille Mendoza Reyes',
      ageSex: '27 / Female',
      email: 'camille.reyes@example.ph',
      mobileNumber: '0917 482 1930',
      clinicalNotes:
        'Experienced low-grade fever (38.1°C), body malaise, and dry cough since yesterday morning. Requesting 2 days rest excuse for BPO shift at Bonifacio Global City.',
      paymentApp: 'GCash',
      paymentReferenceNumber: '9041827519032',
      privacyConsentAccepted: true,
      status: 'Pending Review',
      doctorData: {
        physicianName: '',
        credentials: 'MD',
        prcLicenseNumber: '',
        findingsOrAssessment: 'Acute Viral Upper Respiratory Tract Infection (URI)',
        recommendationsOrRemarks:
          'Advised adequate hydration, antipyretics as needed for fever, and symptom monitoring. Seek immediate in-person evaluation if dyspnea or high persistent fever develops.',
        restDaysOrClearance: 'Two (2) days of rest advised.',
        signatureMode: 'drawn',
        typedSignature: '',
        drawnSignatureDataUrl: DEFAULT_PHYSICIAN_SIGNATURE_PATH,
        issuedAt: '',
      },
    },
    {
      id: labId,
      createdAt: new Date(now - 1000 * 60 * 80).toISOString(),
      serviceId: 'lab_request',
      serviceName: 'Lab Request',
      fee: 300,
      fullName: 'Paolo Gabriel Santos',
      ageSex: '36 / Male',
      email: 'paolo.santos@example.ph',
      mobileNumber: '0918 309 4412',
      clinicalNotes:
        'Routine annual wellness blood work and mild fatigue for 2 weeks. Family history of hypertension and Type 2 diabetes.',
      labRequest: {
        selectedLabs: [
          ...DEFAULT_SELECTED_GENERAL_LABS,
          'Lipid Profile',
          'Creatinine / BUN',
        ],
      },
      paymentApp: 'Maya',
      paymentReferenceNumber: 'MAYA-7739104821',
      privacyConsentAccepted: true,
      status: 'Pending Review',
      doctorData: {
        physicianName: '',
        credentials: 'MD',
        prcLicenseNumber: '',
        findingsOrAssessment: 'Routine General Medicine Screening / Fatigue Evaluation',
        recommendationsOrRemarks:
          'Please fast for 8–10 hours overnight before blood extraction for FBS and Lipid Profile. Bring official results for follow-up review.',
        restDaysOrClearance: 'Cleared for standard diagnostic laboratory extraction.',
        signatureMode: 'drawn',
        typedSignature: '',
        drawnSignatureDataUrl: DEFAULT_PHYSICIAN_SIGNATURE_PATH,
        issuedAt: '',
      },
    },
    {
      id: interpretId,
      createdAt: new Date(now - 1000 * 60 * 140).toISOString(),
      serviceId: 'lab_interpretation',
      serviceName: 'Lab Result Interpretation',
      fee: 350,
      fullName: 'Andrea Lopez Tan',
      ageSex: '41 / Female',
      email: 'andrea.tan@example.ph',
      mobileNumber: '0927 554 2219',
      clinicalNotes:
        'FBS: 6.4 mmol/L (elevated), HbA1c: 6.1%, Total Cholesterol: 224 mg/dL, LDL: 145 mg/dL, HDL: 48 mg/dL, Triglycerides: 155 mg/dL. No symptoms; asking if I need medication or diet changes.',
      labRequest: {
        selectedLabs: ['Blood Sugar (FBS / HbA1c)', 'Lipid Profile'],
      },
      paymentApp: 'GCash',
      paymentReferenceNumber: '9041827591140',
      privacyConsentAccepted: true,
      status: 'Pending Review',
      doctorData: {
        physicianName: '',
        credentials: 'MD',
        prcLicenseNumber: '',
        findingsOrAssessment:
          'Elevated fasting blood sugar (6.4 mmol/L) and HbA1c (6.1%) consistent with prediabetes range; borderline-high total cholesterol (224 mg/dL) and LDL (145 mg/dL).',
        recommendationsOrRemarks:
          'Recommend intensive lifestyle modifications: reduce refined sugars/saturated fats, aim for 150 min/week brisk exercise, and repeat FBS, HbA1c, and Lipid Profile in 3 months. Schedule an in-person consult if blood pressure is elevated or symptoms develop.',
        restDaysOrClearance: 'Mild-to-moderate abnormality — lifestyle change & follow-up advised.',
        signatureMode: 'drawn',
        typedSignature: '',
        drawnSignatureDataUrl: DEFAULT_PHYSICIAN_SIGNATURE_PATH,
        issuedAt: '',
      },
    },
    {
      id: ftwId,
      createdAt: new Date(now - 1000 * 60 * 240).toISOString(),
      serviceId: 'fit_to_work',
      serviceName: 'Fit-to-Work Certificate',
      fee: 350,
      fullName: 'Marco Antonio Navarro',
      ageSex: '34 / Male',
      email: 'marco.navarro@example.ph',
      mobileNumber: '0995 612 8834',
      clinicalNotes:
        'Recovered from 3 days of acute gastroenteritis. Afebrile for >48 hours, tolerating normal oral diet, no dizziness. Returning to office engineering duties tomorrow.',
      paymentApp: 'Bank Transfer (QR Ph)',
      paymentReferenceNumber: 'QRPH-20261218-8841',
      privacyConsentAccepted: true,
      status: 'Issued',
      doctorData: {
        physicianName: 'Dr. Elena Patricia Ramos',
        credentials: 'MD, Occupational Health',
        prcLicenseNumber: '0138492',
        findingsOrAssessment: 'Resolved Acute Gastroenteritis; clinically stable and asymptomatic.',
        recommendationsOrRemarks:
          'Continue oral hydration and balanced meals. No contagious gastrointestinal symptoms at time of written assessment.',
        restDaysOrClearance: 'Physically FIT TO RETURN TO WORK effective immediately.',
        signatureMode: 'drawn',
        typedSignature: '',
        drawnSignatureDataUrl: DEFAULT_PHYSICIAN_SIGNATURE_PATH,
        issuedAt: new Date(now - 1000 * 60 * 120).toISOString(),
      },
    },
  ];
}
