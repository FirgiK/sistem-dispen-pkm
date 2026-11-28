import { supabase, isSupabaseConfigured } from './supabase';

const BUCKET_NAME = 'lampiran-dispensasi';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'application/pdf',
]);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'pdf']);

/**
 * Upload file lampiran (foto/surat tugas) ke Supabase Storage (bucket private).
 * Mengembalikan storage path (contoh: pengajuan/uuid.jpg).
 */
export async function uploadLampiranToSupabase(file: File): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase || !navigator.onLine) {
    return null;
  }

  const fileExt = file.name.split('.').pop()?.toLowerCase() || '';
  if (
    !ALLOWED_EXTENSIONS.has(fileExt) ||
    !ALLOWED_MIME_TYPES.has(file.type) ||
    file.size <= 0 ||
    file.size > MAX_UPLOAD_BYTES
  ) {
    return null;
  }

  try {
    const uniqueId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
    const filePath = `pengajuan/${uniqueId}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return null;
    }

    return filePath;
  } catch {
    return null;
  }
}

/**
 * Membuat Signed URL sementara (5 menit) untuk membaca lampiran di bucket private.
 * Hanya menerima path internal `pengajuan/...` (menolak URL eksternal sembarang).
 */
export async function getLampiranSignedUrl(pathOrUrl: string): Promise<string | null> {
  if (!pathOrUrl) return null;

  const trimmed = pathOrUrl.trim();
  // Tolak URL eksternal sembarang untuk mencegah injeksi link berbahaya
  if (!trimmed.startsWith('pengajuan/') || trimmed.includes('..')) {
    return null;
  }

  if (!isSupabaseConfigured || !supabase || !navigator.onLine) {
    return null;
  }

  try {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(trimmed, 300);

    if (error || !data?.signedUrl) {
      return null;
    }

    return data.signedUrl;
  } catch {
    return null;
  }
}
