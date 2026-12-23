import type { PaymentApp, ServiceId, ServiceOption } from '../types/mednote';

/**
 * ============================================================================
 * MEDNOTE CONFIGURATION
 * Edit fees, General Medicine laboratory panels, QR image path, and PIN here.
 * ============================================================================
 */

/**
 * Private PIN for accessing the built-in Doctor Portal.
 */
export const DEMO_PIN = '2468';

/**
 * Path to your clinic's QR Ph / GCash / Maya QR image.
 * A clean SVG placeholder renders automatically if the file is unavailable.
 */
export const QR_PAYMENT_IMAGE_PATH = '/assets/mednote-qr.png';

/**
 * Path to the updated red folded-note MedNote logo asset.
 */
export const MEDNOTE_LOGO_PATH = '/assets/mednote-logo-red.png';

/**
 * Path to the cropped Burgo Healthcare Clinic emblem asset.
 */
export const CLINIC_LOGO_PATH = '/assets/burgo-clinic-emblem.png';

/**
 * Path to the default saved physician signature image (shown only on issued documents).
 */
export const DEFAULT_PHYSICIAN_SIGNATURE_PATH = '/assets/aistudio/signature_adbc5b09.jpg';

/**
 * LocalStorage key used for saving patient submissions and issued records.
 */
export const STORAGE_KEY = 'mednote_requests_v1';

/**
 * Clinic display details (never include physician names or PRC licenses here).
 */
export const CLINIC_INFO = {
  clinicName: 'Burgo Healthcare Clinic',
  brandName: 'MedNote',
  subtitle: 'Burgo Healthcare Clinic · General Medicine',
  verificationEmail: 'records@mednote-clinic.ph',
  retentionNotice: 'Records are retained briefly for verification and purged under RA 10173 data hygiene.',
};

/**
 * Dynamic pricing per service (PHP).
 */
export const SERVICE_FEES: Record<ServiceId, number> = {
  medcert: 350,
  fit_to_work: 350,
  lab_request: 300,
  lab_interpretation: 350,
  pregnancy_lab: 300, // Legacy compatibility only
};

/**
 * Available services shown in the Patient Service Selector.
 */
export const SERVICES: ServiceOption[] = [
  {
    id: 'medcert',
    title: 'Medical Certificate',
    shortTitle: 'Medical Certificate',
    documentTitle: 'MEDICAL CERTIFICATE',
    fee: SERVICE_FEES.medcert,
    description: 'For illness, rest days, or school/work excuse',
    notesPrompt: 'Symptoms / Purpose / Clinical Notes',
    notesPlaceholder:
      'Describe your symptoms, date symptoms started, rest days needed, and school/employer name if applicable.',
  },
  {
    id: 'fit_to_work',
    title: 'Fit-to-Work Certificate',
    shortTitle: 'Fit-to-Work Certificate',
    documentTitle: 'FIT-TO-WORK MEDICAL CLEARANCE',
    fee: SERVICE_FEES.fit_to_work,
    description: 'Clearance to return to work or duties',
    notesPrompt: 'Previous Illness / Return-to-Work Notes',
    notesPlaceholder:
      'State your recent illness or reason for absence, recovery status, job role, and target return-to-work date.',
  },
  {
    id: 'lab_request',
    title: 'Lab Request',
    shortTitle: 'Lab Request',
    documentTitle: 'LABORATORY & DIAGNOSTIC REQUEST',
    fee: SERVICE_FEES.lab_request,
    description: 'General Medicine lab and diagnostic test request',
    notesPrompt: 'Symptoms / Indication / Other Tests Requested',
    notesPlaceholder:
      'Optional: share your symptoms, reason for testing, medical conditions, or any other specific test requested by your employer/clinic.',
  },
  {
    id: 'lab_interpretation',
    title: 'Lab Result Interpretation',
    shortTitle: 'Lab Result Interpretation',
    documentTitle: 'TYPEWRITTEN LABORATORY RESULT INTERPRETATION',
    fee: SERVICE_FEES.lab_interpretation,
    description: 'Typewritten doctor review of results (no video call)',
    notesPrompt: 'Typed Lab Values / Symptoms / Questions',
    notesPlaceholder:
      'Share your symptoms, medical history, or questions about your results. If you did not upload a file, you may also type or paste your lab values here.',
  },
];

export const PAYMENT_APPS: PaymentApp[] = [
  'GCash',
  'Maya',
  'Bank Transfer (QR Ph)',
];

export interface GeneralLabOption {
  name: string;
  category: 'Blood' | 'Urine & Stool' | 'Metabolic' | 'Imaging & Heart' | 'Thyroid & Electrolytes';
  note: string;
}

/**
 * General Medicine laboratory and diagnostic test options.
 */
export const GENERAL_MEDICINE_LABS: GeneralLabOption[] = [
  { name: 'Complete Blood Count (CBC)', category: 'Blood', note: 'Red/white cells & platelets' },
  { name: 'Urinalysis', category: 'Urine & Stool', note: 'Urine infection & kidney screen' },
  { name: 'Fecalysis', category: 'Urine & Stool', note: 'Routine stool examination' },
  { name: 'Fasting Blood Sugar (FBS)', category: 'Metabolic', note: '8–10 hrs fasting glucose' },
  { name: 'HbA1c', category: 'Metabolic', note: '3-month average blood sugar' },
  { name: 'Lipid Profile', category: 'Metabolic', note: 'Cholesterol, HDL, LDL, triglycerides' },
  { name: 'Creatinine / BUN', category: 'Blood', note: 'Kidney function panel' },
  { name: 'SGPT (ALT) / SGOT (AST)', category: 'Blood', note: 'Liver function panel' },
  { name: 'Uric Acid', category: 'Metabolic', note: 'Gout & metabolic screening' },
  { name: 'TSH / FT4 (Thyroid Panel)', category: 'Thyroid & Electrolytes', note: 'Thyroid hormone screen' },
  { name: 'Serum Electrolytes (Na, K, Cl)', category: 'Thyroid & Electrolytes', note: 'Sodium, potassium & chloride' },
  { name: 'Chest X-Ray (PA View)', category: 'Imaging & Heart', note: 'Lung & chest screening' },
  { name: '12-Lead ECG', category: 'Imaging & Heart', note: 'Heart rhythm tracing' },
  { name: 'Whole Abdomen Ultrasound', category: 'Imaging & Heart', note: 'Abdominal organ imaging' },
];

export const DEFAULT_SELECTED_GENERAL_LABS: string[] = [
  'Complete Blood Count (CBC)',
  'Urinalysis',
  'Fasting Blood Sugar (FBS)',
];

/**
 * Concise result categories for the Lab Result Interpretation intake form.
 */
export const LAB_RESULT_CATEGORIES: string[] = [
  'Complete Blood Count (CBC)',
  'Urinalysis',
  'Fecalysis',
  'Blood Sugar (FBS / HbA1c)',
  'Lipid Profile',
  'Kidney Panel (Creatinine / BUN)',
  'Liver Panel (SGPT / SGOT)',
  'Uric Acid',
  'Thyroid Panel (TSH / FT4)',
  'Electrolytes',
  'Chest X-Ray',
  'ECG',
  'Ultrasound',
  'Other Lab / Diagnostic Test',
];

/**
 * Standard medico-legal and telemedicine disclaimers printed automatically
 * on official issued documents (safe for public/patient documents; contains no physician PII).
 */
export const OFFICIAL_SERVICE_DISCLAIMERS: Record<ServiceId, string> = {
  medcert:
    'Issued following an asynchronous written clinical evaluation (no face-to-face physical examination conducted) based on patient-reported symptoms and history. Not valid for medico-legal, court, insurance litigation, or disability claim purposes. Seek immediate in-person or emergency care for severe or worsening symptoms.',
  fit_to_work:
    'Issued following an asynchronous written review (no face-to-face physical examination conducted) based on self-reported recovery and clinical history. For safety-sensitive, physically demanding, or regulated occupations, correlate with required in-person physical examination and diagnostics. Not valid for medico-legal purposes.',
  lab_request:
    'Laboratory and diagnostic request issued based on written clinical assessment. Please confirm fasting or specimen preparation instructions with your accredited laboratory. Final results must be correlated and interpreted by a licensed physician. Proceed to an emergency room immediately if urgent symptoms develop.',
  lab_interpretation:
    'Typewritten laboratory result interpretation prepared asynchronously by a PRC-licensed physician (no face-to-face visit or video consultation conducted) based solely on the submitted results and self-reported history. This report does not replace an in-person physical examination or definitive diagnosis and is not valid for medico-legal purposes. Seek urgent care for severe or worsening symptoms.',
  pregnancy_lab:
    'Laboratory and diagnostic request issued based on written clinical assessment. Results must be interpreted by a licensed physician.',
};

