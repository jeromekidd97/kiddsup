import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from './firebase';

export interface UploadResult {
  url: string;
  fileName: string;
  fileSize: number;
  fileMime: string;
  isFallback?: boolean;
}

/**
 * Uploads any file type (images, HD videos, audio voice notes, PDFs, ZIPs, APKs, docs)
 * to Firebase Storage with progress updates.
 * Falls back gracefully to an object/data URL preview if the Storage bucket rules
 * are not yet deployed, so the sender never hits a dead click.
 */
export async function uploadUniversalFile(
  file: File,
  folder: string,
  uid: string,
  onProgress?: (pct: number) => void,
): Promise<UploadResult> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const path = `${folder}/${uid}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);

  try {
    const url = await new Promise<string>((resolve, reject) => {
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || 'application/octet-stream',
      });
      const timeout = window.setTimeout(() => {
        task.cancel();
        reject(new Error('storage-timeout'));
      }, 15000);

      task.on(
        'state_changed',
        (snap) => {
          const pct = Math.round((snap.bytesTransferred / Math.max(snap.totalBytes, 1)) * 100);
          onProgress?.(pct);
        },
        (err) => {
          window.clearTimeout(timeout);
          reject(err);
        },
        async () => {
          window.clearTimeout(timeout);
          try {
            const downloadUrl = await getDownloadURL(task.snapshot.ref);
            resolve(downloadUrl);
          } catch (e) {
            reject(e);
          }
        },
      );
    });

    return {
      url,
      fileName: file.name,
      fileSize: file.size,
      fileMime: file.type || 'application/octet-stream',
    };
  } catch (err) {
    console.warn('Firebase Storage upload fell back to local preview:', err);
    onProgress?.(100);
    // For small images or audio clips we can keep a compact object URL preview for the current session
    const localUrl = URL.createObjectURL(file);
    return {
      url: localUrl,
      fileName: file.name,
      fileSize: file.size,
      fileMime: file.type || 'application/octet-stream',
      isFallback: true,
    };
  }
}
