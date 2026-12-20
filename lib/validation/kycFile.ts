export const KYC_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const EXTENSIONS_BY_TYPE: Record<string, string[]> = {
  'application/pdf': ['pdf'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
};

export const KYC_ALLOWED_TYPES = Object.keys(EXTENSIONS_BY_TYPE);

/**
 * Returns why a KYC document cannot be uploaded, or null when it can.
 * This is a usability check only; the backend must still validate content.
 */
export function getKycFileError(file: File): string | null {
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  if (!EXTENSIONS_BY_TYPE[file.type]?.includes(extension)) return 'must be PDF, JPG, or PNG';
  if (file.size === 0) return 'is empty';
  if (file.size > KYC_MAX_FILE_SIZE) return 'must not exceed 5MB';
  return null;
}
