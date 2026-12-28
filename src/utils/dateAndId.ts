import { SERVICES, STORAGE_KEY } from '../config/mednoteConfig';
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

