import type { ServiceId } from '../types/mednote';

/**
 * Private clinical templates and saved physician profile key used STRICTLY
 * inside the Doctor Portal. Never imported or displayed on patient views.
 */
export const DOCTOR_PROFILE_STORAGE_KEY = 'mednote_doctor_profile_v1';

export interface SavedDoctorProfile {
  physicianName: string;
  credentials: string;
  prcLicenseNumber: string;
  signatureMode: 'typed' | 'drawn';
  typedSignature: string;
  drawnSignatureDataUrl: string;
}

export interface ClinicalTemplate {
  id: string;
  label: string;
  summary: string;
  findingsOrAssessment: string;
  restDaysOrClearance: string;
  recommendationsOrRemarks: string;
  /** Optional labs to auto-select when applying to Lab Request or Interpretation */
  selectedLabs?: string[];
}

export const CLINICAL_TEMPLATES: Record<Exclude<ServiceId, 'pregnancy_lab'>, ClinicalTemplate[]> = {
  medcert: [
    {
      id: 'uri-fever-2d',
      label: 'Viral URI / Fever (2 days rest)',
      summary: 'Upper respiratory infection, fever/cough',
      findingsOrAssessment: 'Acute Viral Upper Respiratory Tract Infection (URI)',
      restDaysOrClearance: 'Advised two (2) days of rest to recover and avoid transmission.',
      recommendationsOrRemarks:
        'Advised adequate rest, oral hydration, and symptomatic care (antipyretics as needed for fever). Seek prompt in-person evaluation if high persistent fever, shortness of breath, or chest pain develops.',
    },
    {
      id: 'age-2d',
      label: 'Acute Gastroenteritis (2 days rest)',
      summary: 'Stomach upset, diarrhea, nausea',
      findingsOrAssessment: 'Acute Gastroenteritis, likely viral/non-complicated',
      restDaysOrClearance: 'Advised two (2) days of rest with oral rehydration.',
      recommendationsOrRemarks:
        'Maintain oral rehydration solution (ORS) intake, soft bland diet, and hand hygiene. Proceed to the emergency room immediately for severe dehydration, persistent vomiting, bloody stools, or severe abdominal pain.',
    },
    {
      id: 'headache-1d',
      label: 'Tension Headache / Migraine (1 day)',
      summary: 'Headache episode requiring rest',
      findingsOrAssessment: 'Acute Tension-Type Headache / Migraine Episode',
      restDaysOrClearance: 'Advised one (1) day of rest.',
      recommendationsOrRemarks:
        'Rest in a quiet, dimly lit room, maintain hydration, and avoid triggering factors. Seek urgent in-person assessment if accompanied by sudden severe pain, visual changes, weakness, or fever.',
    },
    {
      id: 'fatigue-1d',
      label: 'Dysmenorrhea / Acute Fatigue (1 day)',
      summary: 'Mild pain or exhaustion',
      findingsOrAssessment: 'Primary Dysmenorrhea / Acute Physical Fatigue',
      restDaysOrClearance: 'Advised one (1) day of rest.',
      recommendationsOrRemarks:
        'Warm compress, adequate hydration, and rest advised. Seek in-person gynecologic or medical review if pain becomes severe, recurrent, or interferes with daily activities.',
    },
    {
      id: 'excuse-recovered',
      label: 'Recovered — Work / School Excuse',
      summary: 'Mild self-limiting illness, now well',
      findingsOrAssessment: 'Resolved Mild Self-Limiting Viral Illness',
      restDaysOrClearance: 'Cleared to resume regular work or school duties.',
      recommendationsOrRemarks:
        'Asymptomatic at time of review. Advised continued hydration, proper nutrition, and adequate sleep.',
    },
  ],
  fit_to_work: [
    {
      id: 'ftw-viral',
      label: 'Fit After Viral Illness',
      summary: 'Afebrile and fully recovered',
      findingsOrAssessment: 'Resolved Acute Viral Illness; clinically stable and asymptomatic.',
      restDaysOrClearance: 'Physically FIT TO RETURN TO WORK effective immediately.',
      recommendationsOrRemarks:
        'Afebrile with resolved respiratory symptoms at time of written evaluation. Continue healthy rest and hydration habits.',
    },
    {
      id: 'ftw-age',
      label: 'Fit After Gastroenteritis',
      summary: 'Tolerating diet, no symptoms',
      findingsOrAssessment: 'Resolved Acute Gastroenteritis; clinically stable and hydrated.',
      restDaysOrClearance: 'Physically FIT TO RETURN TO WORK effective immediately.',
      recommendationsOrRemarks:
        'Tolerating normal oral intake with no contagious gastrointestinal symptoms at time of evaluation.',
    },
    {
      id: 'ftw-routine',
      label: 'Routine / Pre-Employment Clearance',
      summary: 'No acute contraindications reported',
      findingsOrAssessment: 'Unremarkable clinical history; no acute disqualifying symptoms reported.',
      restDaysOrClearance: 'FIT TO WORK based on submitted clinical history.',
      recommendationsOrRemarks:
        'For physically demanding, safety-sensitive, or regulated roles, correlate with required in-person physical examination and laboratory diagnostics.',
    },
    {
      id: 'ftw-light',
      label: 'Fit with Light Duty Precaution',
      summary: 'Gradual return to full duty',
      findingsOrAssessment: 'Recovering from acute illness; stable for non-strenuous duties.',
      restDaysOrClearance: 'FIT FOR LIGHT / OFFICE DUTY; avoid heavy lifting for 3–5 days.',
      recommendationsOrRemarks:
        'Gradual return to full physical workload recommended once fully recovered. Seek follow-up if symptoms recur.',
    },
  ],
  lab_request: [
    {
      id: 'lab-wellness',
      label: 'Annual Wellness Panel',
      summary: 'CBC, Urinalysis, FBS, Lipids, Kidney, Liver',
      findingsOrAssessment: 'Routine Annual Wellness & General Health Screening',
      restDaysOrClearance: '',
      recommendationsOrRemarks:
        'Please fast for 8–10 hours overnight (water only) before blood extraction for FBS and Lipid Profile. Submit official results for typewritten interpretation.',
      selectedLabs: [
        'Complete Blood Count (CBC)',
        'Urinalysis',
        'Fasting Blood Sugar (FBS)',
        'Lipid Profile',
        'Creatinine / BUN',
        'SGPT (ALT) / SGOT (AST)',
      ],
    },
    {
      id: 'lab-metabolic',
      label: 'Diabetes & Cholesterol Screen',
      summary: 'FBS, HbA1c, Lipid Profile, Creatinine, Urinalysis',
      findingsOrAssessment: 'Metabolic / Cardiovascular Risk Screening',
      restDaysOrClearance: '',
      recommendationsOrRemarks:
        'Maintain 8–10 hours overnight fasting (plain water allowed) prior to blood collection. Continue regular medications unless advised otherwise.',
      selectedLabs: [
        'Fasting Blood Sugar (FBS)',
        'HbA1c',
        'Lipid Profile',
        'Creatinine / BUN',
        'Urinalysis',
      ],
    },
    {
      id: 'lab-infection',
      label: 'Fever / Infection Workup',
      summary: 'CBC, Urinalysis, Chest X-Ray',
      findingsOrAssessment: 'Evaluation of Acute Febrile / Respiratory or Urinary Symptoms',
      restDaysOrClearance: '',
      recommendationsOrRemarks:
        'No fasting required. Submit results promptly for clinical interpretation; proceed to the ER if difficulty breathing or persistent high fever occurs.',
      selectedLabs: [
        'Complete Blood Count (CBC)',
        'Urinalysis',
        'Chest X-Ray (PA View)',
      ],
    },
    {
      id: 'lab-preemp',
      label: 'Pre-Employment Basic Screen',
      summary: 'CBC, Urinalysis, Fecalysis, Chest X-Ray',
      findingsOrAssessment: 'Pre-Employment / Routine Baseline Medical Screening',
      restDaysOrClearance: '',
      recommendationsOrRemarks:
        'Collect clean-catch midstream urine and fresh stool specimen in proper laboratory containers. No fasting required.',
      selectedLabs: [
        'Complete Blood Count (CBC)',
        'Urinalysis',
        'Fecalysis',
        'Chest X-Ray (PA View)',
      ],
    },
  ],
  lab_interpretation: [
    {
      id: 'interp-normal',
      label: 'All Results Normal',
      summary: 'No significant abnormalities seen',
      findingsOrAssessment:
        'Submitted laboratory parameters are within standard reference ranges, with no acute abnormalities identified.',
      restDaysOrClearance: 'Within normal limits — no urgent intervention needed.',
      recommendationsOrRemarks:
        'Maintain a balanced diet, regular physical activity, proper hydration, and routine annual wellness checkups. Consult in person if new or persistent symptoms arise.',
    },
    {
      id: 'interp-metabolic',
      label: 'Borderline Blood Sugar / Lipids',
      summary: 'Elevated FBS, HbA1c, or cholesterol',
      findingsOrAssessment:
        'Elevated fasting blood sugar / HbA1c and/or borderline-to-elevated cholesterol (LDL / Total Cholesterol) noted compared to target reference values.',
      restDaysOrClearance: 'Mild-to-moderate metabolic elevation — lifestyle changes & follow-up advised.',
      recommendationsOrRemarks:
        'Limit refined sugars, sugary drinks, and fried/saturated foods; aim for 150 minutes of brisk exercise weekly. Repeat FBS, HbA1c, and Lipid Profile in 3 months, or schedule an in-person consult to discuss whether medication is warranted.',
      selectedLabs: ['Blood Sugar (FBS / HbA1c)', 'Lipid Profile'],
    },
    {
      id: 'interp-uti',
      label: 'Possible Mild UTI (Urinalysis)',
      summary: 'Elevated pus cells / bacteria in urine',
      findingsOrAssessment:
        'Urinalysis shows elevated pus cells / leukocytes suggestive of possible urinary tract infection (correlate with urinary symptoms such as dysuria or frequency).',
      restDaysOrClearance: 'Abnormal urinalysis — medical correlation / treatment review advised.',
      recommendationsOrRemarks:
        'Increase oral water intake and avoid holding urine. An in-person or clinical evaluation is recommended to confirm whether antibiotic therapy is required. Proceed urgently to a clinic/ER if fever, flank/back pain, or vomiting develops.',
      selectedLabs: ['Urinalysis'],
    },
    {
      id: 'interp-anemia',
      label: 'Mild Anemia (Low Hemoglobin)',
      summary: 'Slightly low Hgb / Hct / RBC',
      findingsOrAssessment:
        'Complete Blood Count (CBC) shows mildly reduced hemoglobin/hematocrit levels below standard reference range; remaining cell lines appear stable.',
      restDaysOrClearance: 'Mild abnormality — dietary support & follow-up CBC advised.',
      recommendationsOrRemarks:
        'Include iron-rich foods (leafy greens, lean meat, beans) paired with vitamin C. Consider an in-person consult for further evaluation of the cause (e.g., iron studies) before starting supplements, especially if experiencing dizziness, palpitations, or heavy menstrual bleeding.',
      selectedLabs: ['Complete Blood Count (CBC)'],
    },
    {
      id: 'interp-uric-liver',
      label: 'Elevated Uric Acid / Liver Enzymes',
      summary: 'High uric acid or mild SGPT/SGOT rise',
      findingsOrAssessment:
        'Submitted chemistry shows elevated uric acid and/or mild elevation of liver transaminases (SGPT/SGOT) relative to reference values.',
      restDaysOrClearance: 'Mild elevation — dietary modification & repeat testing advised.',
      recommendationsOrRemarks:
        'Avoid alcohol, organ meats, excessive shellfish, and high-fructose beverages; stay well hydrated and review any current medications or supplements. Consider repeat testing in 4–8 weeks and an in-person consult if joint pain, abdominal discomfort, or jaundice occurs.',
      selectedLabs: ['Uric Acid', 'Liver Panel (SGPT / SGOT)'],
    },
    {
      id: 'interp-inperson',
      label: 'Significant Finding — See Doctor',
      summary: 'Prompt in-person evaluation recommended',
      findingsOrAssessment:
        'One or more submitted laboratory findings fall significantly outside expected reference ranges and require direct physical examination and clinical correlation.',
      restDaysOrClearance: 'Significant abnormality — prompt in-person physician evaluation advised.',
      recommendationsOrRemarks:
        'Please bring a printed copy of this laboratory report to your physician or nearest hospital/clinic for a full physical exam and targeted management plan. Seek emergency care immediately if experiencing severe or worsening symptoms.',
    },
  ],
};

export function loadSavedDoctorProfile(): SavedDoctorProfile | null {
  try {
    const raw = localStorage.getItem(DOCTOR_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      physicianName: String(parsed.physicianName ?? ''),
      credentials: String(parsed.credentials ?? 'MD'),
      prcLicenseNumber: String(parsed.prcLicenseNumber ?? ''),
      signatureMode: parsed.signatureMode === 'typed' ? 'typed' : 'drawn',
      typedSignature: String(parsed.typedSignature ?? ''),
      drawnSignatureDataUrl: String(parsed.drawnSignatureDataUrl ?? ''),
    };
  } catch {
    return null;
  }
}

export function saveDoctorProfile(profile: SavedDoctorProfile): void {
  try {
    localStorage.setItem(DOCTOR_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export interface DisclaimerPreset {
  id: string;
  label: string;
  text: string;
}

/**
 * Optional one-click disclaimer caveats doctors can append to
 * Recommendations / Remarks inside the Doctor Portal.
 */
export const DISCLAIMER_PRESETS: DisclaimerPreset[] = [
  {
    id: 'no-medicolegal',
    label: 'Not for Medico-Legal Use',
    text: 'Disclaimer: Not valid for medico-legal, court, litigation, or insurance dispute purposes.',
  },
  {
    id: 'no-pe',
    label: 'No Physical Exam',
    text: 'Disclaimer: Issued via asynchronous written review only; no in-person physical examination or vital signs measurement was performed.',
  },
  {
    id: 'self-reported',
    label: 'Self-Reported History',
    text: 'Disclaimer: Clinical assessment relies strictly on the accuracy and completeness of the patient-submitted history and documents.',
  },
  {
    id: 'er-red-flags',
    label: 'Emergency Red Flags',
    text: 'Warning Signs: Proceed immediately to the nearest emergency room for chest pain, shortness of breath, high persistent fever, confusion, severe pain, or worsening symptoms.',
  },
  {
    id: 'lab-correlate',
    label: 'Correlate with Physician',
    text: 'Note: Laboratory findings must always be correlated clinically with symptoms and physical examination; consult a physician in person before changing prescribed medications.',
  },
];

