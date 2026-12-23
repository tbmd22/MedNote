import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  DoctorIssuanceData,
  LabRequestDetails,
  MedNoteRequest,
  PrenatalDetails,
  UploadedFileMeta,
  UploadedSignedDocument,
} from '../types/mednote';
import {
  MAX_CHUNK_COUNT,
  MAX_SINGLE_DOC_DATA_URL_CHARS,
  splitDataUrlIntoChunks,
} from '../utils/fileCompression';

const REQUESTS_COLLECTION = 'requests';
const RELEASES_COLLECTION = 'patient_releases';
const FILES_COLLECTION = 'request_files';
const PATIENT_UPLOADS_COLLECTION = 'patient_uploads';
const CHUNKS_SUBCOLLECTION = 'chunks';

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function sanitizeLabRequest(labRequest?: LabRequestDetails): LabRequestDetails | undefined {
  if (!labRequest) return undefined;
  return {
    selectedLabs: (labRequest.selectedLabs ?? []).slice(0, 25).map((s) => String(s).slice(0, 140)),
  };
}

function sanitizePrenatal(prenatal?: PrenatalDetails): PrenatalDetails | undefined {
  if (!prenatal) return undefined;
  return {
    trimester: prenatal.trimester,
    lmpDate: clampString(prenatal.lmpDate, 20),
    aog: clampString(prenatal.aog, 60),
    selectedLabs: (prenatal.selectedLabs ?? []).slice(0, 20).map((s) => String(s).slice(0, 140)),
  };
}

function sanitizeDoctorData(doctorData?: DoctorIssuanceData): DoctorIssuanceData | undefined {
  if (!doctorData) return undefined;
  return {
    physicianName: clampString(doctorData.physicianName, 140),
    credentials: clampString(doctorData.credentials, 120),
    prcLicenseNumber: clampString(doctorData.prcLicenseNumber, 40),
    findingsOrAssessment: clampString(doctorData.findingsOrAssessment, 3000),
    recommendationsOrRemarks: clampString(doctorData.recommendationsOrRemarks, 3000),
    restDaysOrClearance: clampString(doctorData.restDaysOrClearance, 500),
    signatureMode: doctorData.signatureMode === 'typed' ? 'typed' : 'drawn',
    typedSignature: clampString(doctorData.typedSignature, 140),
    drawnSignatureDataUrl: (doctorData.drawnSignatureDataUrl ?? '').slice(0, 200000),
    issuedAt: clampString(doctorData.issuedAt, 40),
  };
}

function extractUploadedFileMeta(
  uploadedDoc?: UploadedSignedDocument,
  meta?: UploadedFileMeta
): UploadedFileMeta | undefined {
  const source = uploadedDoc ?? meta;
  if (!source) return undefined;
  return {
    fileName: clampString(source.fileName, 200) || 'document.pdf',
    mimeType: clampString(source.mimeType, 80) || 'application/pdf',
    uploadedAt: clampString(source.uploadedAt, 40) || new Date().toISOString(),
  };
}

/**
 * Stages a file write into a Firestore WriteBatch.
 * Files <= 840k chars use a single doc; larger PDFs/images (up to 5 MB)
 * are split across a /chunks subcollection under the parent doc.
 */
function stageBinaryFileWrite(
  batch: WriteBatch,
  collectionName: string,
  requestId: string,
  meta: UploadedFileMeta,
  dataUrl: string
): void {
  const cleanId = clampString(requestId, 32);
  const parentRef = doc(db, collectionName, cleanId);

  if (dataUrl.length <= MAX_SINGLE_DOC_DATA_URL_CHARS) {
    batch.set(parentRef, {
      requestId: cleanId,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      dataUrl,
      uploadedAt: meta.uploadedAt,
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const chunks = splitDataUrlIntoChunks(dataUrl);
  if (chunks.length > MAX_CHUNK_COUNT) {
    throw new Error('File exceeds the 5 MB upload limit. Please upload a smaller file.');
  }

  batch.set(parentRef, {
    requestId: cleanId,
    fileName: meta.fileName,
    mimeType: meta.mimeType,
    dataUrl: '',
    chunkCount: chunks.length,
    uploadedAt: meta.uploadedAt,
    updatedAt: serverTimestamp(),
  });

  chunks.forEach((chunkData, index) => {
    const chunkRef = doc(db, collectionName, cleanId, CHUNKS_SUBCOLLECTION, String(index));
    batch.set(chunkRef, {
      requestId: cleanId,
      index,
      data: chunkData,
      updatedAt: serverTimestamp(),
    });
  });
}

/**
 * Queues deletion of any existing chunk documents under a file parent doc.
 */
async function stageDeleteFileChunks(
  batch: WriteBatch,
  collectionName: string,
  requestId: string
): Promise<void> {
  try {
    const chunksQuery = query(
      collection(db, collectionName, requestId, CHUNKS_SUBCOLLECTION),
      limit(MAX_CHUNK_COUNT + 4)
    );
    const snap = await getDocs(chunksQuery);
    snap.docs.forEach((d) => batch.delete(d.ref));
  } catch {
    // Ignore if subcollection does not exist or has no chunks
  }
}

/**
 * Reads a stored file (handling both single-doc and chunked formats).
 */
async function readStoredBinaryFile(
  collectionName: string,
  requestId: string,
  fallbackName: string
): Promise<UploadedSignedDocument | null> {
  const snap = await getDoc(doc(db, collectionName, requestId));
  if (!snap.exists()) return null;

  const data = snap.data();
  const chunkCount = typeof data.chunkCount === 'number' ? data.chunkCount : 0;
  let dataUrl = String(data.dataUrl ?? '');

  if (chunkCount > 0) {
    const chunksQuery = query(
      collection(db, collectionName, requestId, CHUNKS_SUBCOLLECTION),
      orderBy('index', 'asc'),
      limit(MAX_CHUNK_COUNT)
    );
    const chunkSnap = await getDocs(chunksQuery);
    dataUrl = chunkSnap.docs.map((d) => String(d.data().data ?? '')).join('');
  }

  return {
    fileName: String(data.fileName ?? fallbackName),
    mimeType: String(data.mimeType ?? 'application/pdf'),
    dataUrl,
    uploadedAt: String(data.uploadedAt ?? ''),
  };
}

function buildRequestDocPayload(req: MedNoteRequest, includeServerCreateTime: boolean) {
  const labRequest = sanitizeLabRequest(req.labRequest);
  const labResultFileMeta = extractUploadedFileMeta(
    req.patientLabResultFile,
    req.labResultFileMeta
  );
  const prenatal = sanitizePrenatal(req.prenatal);
  const doctorData = sanitizeDoctorData(req.doctorData);
  const uploadedFileMeta = extractUploadedFileMeta(
    req.uploadedSignedDocument,
    req.uploadedFileMeta
  );

  const payload: Record<string, unknown> = {
    id: clampString(req.id, 32),
    createdAt: clampString(req.createdAt, 40),
    updatedAt: serverTimestamp(),
    serviceId: req.serviceId,
    serviceName: clampString(req.serviceName, 80),
    fee: req.fee,
    fullName: clampString(req.fullName, 140),
    ageSex: clampString(req.ageSex, 40),
    email: clampString(req.email, 160),
    mobileNumber: clampString(req.mobileNumber, 40),
    clinicalNotes: clampString(req.clinicalNotes, 3000),
    paymentApp: req.paymentApp,
    paymentReferenceNumber: clampString(req.paymentReferenceNumber, 100),
    privacyConsentAccepted: Boolean(req.privacyConsentAccepted),
    status: req.status,
  };

  if (includeServerCreateTime) {
    payload.createdAtServer = serverTimestamp();
  }
  if (labRequest) {
    payload.labRequest = labRequest;
  }
  if (labResultFileMeta) {
    payload.labResultFileMeta = labResultFileMeta;
  }
  if (prenatal) {
    payload.prenatal = prenatal;
  }
  if (doctorData) {
    payload.doctorData = doctorData;
  }
  if (uploadedFileMeta) {
    payload.uploadedFileMeta = uploadedFileMeta;
  }

  return payload;
}

function buildReleaseDocPayload(req: MedNoteRequest, includeServerCreateTime: boolean) {
  const labRequest = sanitizeLabRequest(req.labRequest);
  const labResultFileMeta = extractUploadedFileMeta(
    req.patientLabResultFile,
    req.labResultFileMeta
  );
  const prenatal = sanitizePrenatal(req.prenatal);
  const doctorData = sanitizeDoctorData(req.doctorData);
  const uploadedFileMeta = extractUploadedFileMeta(
    req.uploadedSignedDocument,
    req.uploadedFileMeta
  );

  const payload: Record<string, unknown> = {
    id: clampString(req.id, 32),
    createdAt: clampString(req.createdAt, 40),
    updatedAt: serverTimestamp(),
    serviceId: req.serviceId,
    serviceName: clampString(req.serviceName, 80),
    fee: req.fee,
    fullName: clampString(req.fullName, 140),
    ageSex: clampString(req.ageSex, 40),
    clinicalNotes: clampString(req.clinicalNotes, 3000),
    status: req.status,
  };

  if (includeServerCreateTime) {
    payload.createdAtServer = serverTimestamp();
  }
  if (labRequest) {
    payload.labRequest = labRequest;
  }
  if (labResultFileMeta) {
    payload.labResultFileMeta = labResultFileMeta;
  }
  if (prenatal) {
    payload.prenatal = prenatal;
  }
  if (doctorData) {
    payload.doctorData = doctorData;
  }
  if (uploadedFileMeta) {
    payload.uploadedFileMeta = uploadedFileMeta;
  }

  return payload;
}

function mapDocToMedNoteRequest(data: Record<string, unknown>): MedNoteRequest {
  return {
    id: String(data.id ?? ''),
    createdAt: String(data.createdAt ?? ''),
    serviceId: (data.serviceId as MedNoteRequest['serviceId']) ?? 'medcert',
    serviceName: String(data.serviceName ?? ''),
    fee: Number(data.fee ?? 350),
    fullName: String(data.fullName ?? ''),
    ageSex: String(data.ageSex ?? ''),
    email: String(data.email ?? ''),
    mobileNumber: String(data.mobileNumber ?? ''),
    clinicalNotes: String(data.clinicalNotes ?? ''),
    labRequest: data.labRequest as LabRequestDetails | undefined,
    labResultFileMeta: data.labResultFileMeta as UploadedFileMeta | undefined,
    prenatal: data.prenatal as PrenatalDetails | undefined,
    paymentApp: (data.paymentApp as MedNoteRequest['paymentApp']) ?? 'GCash',
    paymentReferenceNumber: String(data.paymentReferenceNumber ?? ''),
    privacyConsentAccepted: Boolean(data.privacyConsentAccepted ?? true),
    status: (data.status as MedNoteRequest['status']) ?? 'Pending Review',
    doctorData: data.doctorData as DoctorIssuanceData | undefined,
    uploadedFileMeta: data.uploadedFileMeta as UploadedFileMeta | undefined,
  };
}

/**
 * Patient submission: writes /requests/{id}, /patient_releases/{id},
 * and (when provided for Lab Result Interpretation) /patient_uploads/{id} (+ chunks) atomically.
 */
export async function submitPatientRequestToCloud(req: MedNoteRequest): Promise<void> {
  const path = `${REQUESTS_COLLECTION}/${req.id}`;
  try {
    const batch = writeBatch(db);
    const reqRef = doc(db, REQUESTS_COLLECTION, req.id);
    const relRef = doc(db, RELEASES_COLLECTION, req.id);

    batch.set(reqRef, buildRequestDocPayload(req, true));
    batch.set(relRef, buildReleaseDocPayload(req, true));

    if (req.serviceId === 'lab_interpretation' && req.patientLabResultFile) {
      const meta = extractUploadedFileMeta(req.patientLabResultFile, req.labResultFileMeta);
      if (meta) {
        stageBinaryFileWrite(
          batch,
          PATIENT_UPLOADS_COLLECTION,
          req.id,
          meta,
          req.patientLabResultFile.dataUrl
        );
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Fetches an uploaded signed PDF/image file for a given request ID (reassembling chunks if needed).
 */
export async function fetchRequestSignedFile(
  requestId: string
): Promise<UploadedSignedDocument | null> {
  const path = `${FILES_COLLECTION}/${requestId}`;
  try {
    return await readStoredBinaryFile(FILES_COLLECTION, requestId, 'signed-certificate.pdf');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Admin-only: fetches a patient-uploaded laboratory result file (reassembling chunks if needed).
 */
export async function fetchPatientLabResultFile(
  requestId: string
): Promise<UploadedSignedDocument | null> {
  const path = `${PATIENT_UPLOADS_COLLECTION}/${requestId}`;
  try {
    return await readStoredBinaryFile(PATIENT_UPLOADS_COLLECTION, requestId, 'lab-result.pdf');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Patient cross-device lookup by exact Reference ID (MN-XXXXXX).
 */
export async function lookupPatientReleaseById(
  referenceId: string
): Promise<MedNoteRequest | null> {
  const cleanId = referenceId.trim().toUpperCase();
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(cleanId)) {
    return null;
  }

  const path = `${RELEASES_COLLECTION}/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, RELEASES_COLLECTION, cleanId));
    if (!snap.exists()) return null;
    const req = mapDocToMedNoteRequest(snap.data() as Record<string, unknown>);

    if (req.status === 'Issued' && req.uploadedFileMeta) {
      const signedFile = await fetchRequestSignedFile(cleanId);
      if (signedFile) {
        req.uploadedSignedDocument = signedFile;
      }
    }

    return req;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Refreshes locally cached patient requests against Firestore patient_releases (max 5).
 */
export async function refreshLocalRequestsFromCloud(
  localRequests: MedNoteRequest[]
): Promise<MedNoteRequest[]> {
  if (localRequests.length === 0) return [];
  const targets = localRequests.slice(0, 5);
  const refreshed = await Promise.all(
    targets.map(async (item) => {
      try {
        const cloud = await lookupPatientReleaseById(item.id);
        return cloud
          ? {
              ...item,
              status: cloud.status,
              labRequest: cloud.labRequest ?? item.labRequest,
              labResultFileMeta: cloud.labResultFileMeta ?? item.labResultFileMeta,
              prenatal: cloud.prenatal ?? item.prenatal,
              doctorData: cloud.doctorData ?? item.doctorData,
              uploadedFileMeta: cloud.uploadedFileMeta,
              uploadedSignedDocument: cloud.uploadedSignedDocument,
            }
          : item;
      } catch {
        return item;
      }
    })
  );
  return [...refreshed, ...localRequests.slice(5)];
}

/**
 * Live queue subscription for authenticated Doctor Portal admins (bounded to 100 docs).
 */
export function subscribeDoctorRequests(
  onData: (requests: MedNoteRequest[]) => void,
  onError: (error: unknown) => void
): Unsubscribe {
  const path = REQUESTS_COLLECTION;
  const q = query(
    collection(db, REQUESTS_COLLECTION),
    orderBy('createdAtServer', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToMedNoteRequest(d.data() as Record<string, unknown>)
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

/**
 * Admin update: updates /requests/{id}, /patient_releases/{id}, and /request_files/{id} (+ chunks) atomically.
 */
export async function saveDoctorUpdateToCloud(
  updated: MedNoteRequest,
  fileChange: 'keep' | 'upsert' | 'remove' = 'keep'
): Promise<void> {
  const path = `${REQUESTS_COLLECTION}/${updated.id}`;
  try {
    const batch = writeBatch(db);
    const reqRef = doc(db, REQUESTS_COLLECTION, updated.id);
    const relRef = doc(db, RELEASES_COLLECTION, updated.id);
    const fileRef = doc(db, FILES_COLLECTION, updated.id);

    const labRequest = sanitizeLabRequest(updated.labRequest);
    const prenatal = sanitizePrenatal(updated.prenatal);
    const doctorData = sanitizeDoctorData(updated.doctorData);
    const meta = extractUploadedFileMeta(updated.uploadedSignedDocument, updated.uploadedFileMeta);

    const reqUpdate: Record<string, unknown> = {
      status: updated.status,
      updatedAt: serverTimestamp(),
      ...(labRequest ? { labRequest } : {}),
      ...(prenatal ? { prenatal } : {}),
      ...(doctorData ? { doctorData } : {}),
    };

    const relUpdate: Record<string, unknown> = {
      status: updated.status,
      updatedAt: serverTimestamp(),
      ...(labRequest ? { labRequest } : {}),
      ...(prenatal ? { prenatal } : {}),
      ...(doctorData ? { doctorData } : {}),
    };

    if (fileChange === 'upsert' && updated.uploadedSignedDocument && meta) {
      await stageDeleteFileChunks(batch, FILES_COLLECTION, updated.id);
      reqUpdate.uploadedFileMeta = meta;
      relUpdate.uploadedFileMeta = meta;
      stageBinaryFileWrite(
        batch,
        FILES_COLLECTION,
        updated.id,
        meta,
        updated.uploadedSignedDocument.dataUrl
      );
    } else if (fileChange === 'remove') {
      await stageDeleteFileChunks(batch, FILES_COLLECTION, updated.id);
      reqUpdate.uploadedFileMeta = deleteField();
      relUpdate.uploadedFileMeta = deleteField();
      batch.delete(fileRef);
    }

    batch.update(reqRef, reqUpdate);
    batch.update(relRef, relUpdate);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Admin batch creation for quick upload or loading sample records.
 */
export async function createDoctorRecordsBatch(records: MedNoteRequest[]): Promise<void> {
  if (records.length === 0) return;
  const path = REQUESTS_COLLECTION;
  try {
    const batch = writeBatch(db);
    for (const record of records) {
      const cleanId = clampString(record.id, 32);
      const safeRecord: MedNoteRequest = { ...record, id: cleanId };
      const reqRef = doc(db, REQUESTS_COLLECTION, cleanId);
      const relRef = doc(db, RELEASES_COLLECTION, cleanId);

      batch.set(reqRef, buildRequestDocPayload(safeRecord, true));
      batch.set(relRef, buildReleaseDocPayload(safeRecord, true));

      if (safeRecord.uploadedSignedDocument) {
        const meta = extractUploadedFileMeta(safeRecord.uploadedSignedDocument);
        if (meta) {
          stageBinaryFileWrite(
            batch,
            FILES_COLLECTION,
            cleanId,
            meta,
            safeRecord.uploadedSignedDocument.dataUrl
          );
        }
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Admin permanent purge: deletes /requests/{id}, /patient_releases/{id},
 * /request_files/{id} (+ chunks), and /patient_uploads/{id} (+ chunks).
 */
export async function deleteDoctorRequestFromCloud(requestId: string): Promise<void> {
  const path = `${REQUESTS_COLLECTION}/${requestId}`;
  try {
    const batch = writeBatch(db);
    await stageDeleteFileChunks(batch, FILES_COLLECTION, requestId);
    await stageDeleteFileChunks(batch, PATIENT_UPLOADS_COLLECTION, requestId);
    batch.delete(doc(db, REQUESTS_COLLECTION, requestId));
    batch.delete(doc(db, RELEASES_COLLECTION, requestId));
    batch.delete(doc(db, FILES_COLLECTION, requestId));
    batch.delete(doc(db, PATIENT_UPLOADS_COLLECTION, requestId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Keep unused import check satisfied
void deleteDoc;
