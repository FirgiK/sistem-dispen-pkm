import {
  DISPENSASI_TYPES,
  SHIFT_SUBTYPES,
  TEMPORARY_JOB_LIST,
} from '../../config/dispensasi';
import type { DispensasiType, ShiftSubtype } from '../../types/dispensasi';

export interface DispensasiFormData {
  namaPengaju: string;
  jobBagian: string;
  jenisDispensasi: DispensasiType | '';
  subJenisShift: ShiftSubtype | '';
  keteranganIzinLainnya: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  alasan: string;
}

export type DispensasiFormErrors = Partial<Record<keyof DispensasiFormData, string>>;

export const INITIAL_FORM_DATA: DispensasiFormData = {
  namaPengaju: '',
  jobBagian: '',
  jenisDispensasi: '',
  subJenisShift: '',
  keteranganIzinLainnya: '',
  tanggalMulai: '',
  tanggalSelesai: '',
  alasan: '',
};

const VALID_JOBS = new Set<string>(TEMPORARY_JOB_LIST);
const VALID_TYPES = new Set<string>(DISPENSASI_TYPES.map((d) => d.type));
const VALID_SHIFTS = new Set<string>(SHIFT_SUBTYPES);

/**
 * Validasi form dispensasi — logika murni, bisa dites tanpa browser.
 * Mengembalikan objek error. Objek kosong = valid.
 */
export function validateDispensasiForm(
  data: DispensasiFormData,
): DispensasiFormErrors {
  const errors: DispensasiFormErrors = {};

  // Nama pengaju
  const nama = data.namaPengaju.trim();
  if (!nama) {
    errors.namaPengaju = 'Nama pengaju wajib diisi';
  } else if (nama.length < 3) {
    errors.namaPengaju = 'Nama minimal 3 karakter';
  } else if (nama.length > 100) {
    errors.namaPengaju = 'Nama maksimal 100 karakter';
  }

  // Job / bagian
  if (!data.jobBagian || !VALID_JOBS.has(data.jobBagian)) {
    errors.jobBagian = 'Job / bagian wajib dipilih';
  }

  // Jenis dispensasi
  if (!data.jenisDispensasi || !VALID_TYPES.has(data.jenisDispensasi)) {
    errors.jenisDispensasi = 'Jenis dispensasi wajib dipilih';
  }

  // Sub-jenis shift (wajib jika jenis = Shift Kerja)
  if (
    data.jenisDispensasi === 'Shift Kerja' &&
    (!data.subJenisShift || !VALID_SHIFTS.has(data.subJenisShift))
  ) {
    errors.subJenisShift = 'Sub-jenis shift wajib dipilih';
  }

  // Keterangan izin lainnya (wajib jika jenis = Izin Lainnya)
  const customNote = data.keteranganIzinLainnya.trim();
  if (data.jenisDispensasi === 'Izin Lainnya') {
    if (!customNote) {
      errors.keteranganIzinLainnya = 'Keterangan izin wajib diisi';
    } else if (customNote.length > 200) {
      errors.keteranganIzinLainnya = 'Keterangan izin maksimal 200 karakter';
    }
  }

  // Tanggal mulai
  if (!data.tanggalMulai) {
    errors.tanggalMulai = 'Tanggal mulai wajib diisi';
  }

  // Tanggal selesai
  if (!data.tanggalSelesai) {
    errors.tanggalSelesai = 'Tanggal selesai wajib diisi';
  }

  // Tanggal selesai >= tanggal mulai
  if (
    data.tanggalMulai &&
    data.tanggalSelesai &&
    data.tanggalSelesai < data.tanggalMulai
  ) {
    errors.tanggalSelesai = 'Tanggal selesai tidak boleh sebelum tanggal mulai';
  }

  // Alasan
  const alasan = data.alasan.trim();
  if (!alasan) {
    errors.alasan = 'Alasan wajib diisi';
  } else if (alasan.length > 1000) {
    errors.alasan = 'Alasan maksimal 1000 karakter';
  }

  return errors;
}

/** Mengecek apakah form valid (tidak ada error). */
export function isFormValid(errors: DispensasiFormErrors): boolean {
  return Object.keys(errors).length === 0;
}
