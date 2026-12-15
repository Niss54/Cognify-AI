import 'server-only';
import { basename } from 'node:path';

export interface UploadSafetyResult {
  readonly safe: boolean;
  readonly reason?: string;
  readonly code?:
    | 'empty'
    | 'dangerous-extension'
    | 'executable-signature'
    | 'mime-mismatch'
    | 'active-pdf-threat'
    | 'polyglot-xss'
    | 'unsafe-archive'
    | 'too-large';
}

const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'dll', 'so', 'dylib', 'msi', 'msp', 'bat', 'cmd', 'ps1', 'psm1',
  'sh', 'bash', 'zsh', 'vbs', 'vbe', 'js', 'mjs', 'cjs', 'jse', 'wsf',
  'wsh', 'scr', 'pif', 'com', 'hta', 'jar', 'class', 'php', 'phtml', 'phar',
  'asp', 'aspx', 'jsp', 'py', 'rb', 'pl', 'reg', 'inf', 'lnk', 'scf',
  'docm', 'xlsm', 'pptm', 'dotm', 'xltm', 'potm', 'svg', 'svgz', 'html',
  'htm', 'xhtml', 'xml',
]);

const TEXT_MIMES = new Set(['text/plain', 'text/markdown', 'text/csv']);
const OOXML_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const DANGEROUS_PDF_TOKENS = [
  /\/JavaScript\b/i,
  /\/JS\s*[\(<]/i,
  /\/Launch\b/i,
  /\/EmbeddedFile\b/i,
  /\/RichMedia\b/i,
];

const ACTIVE_MARKUP_RE = /<\s*(?:script\b|svg\b|iframe\b|object\b|embed\b|!doctype\s+html)/i;
const MAX_ZIP_UNCOMPRESSED_BYTES = 250 * 1024 * 1024;
const MAX_ZIP_RATIO = 120;
const MAX_ZIP_ENTRIES_SCANNED = 512;

export function sanitizeUploadedFilename(rawName: string): string {
  const withoutBidi = rawName.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '');
  const base = basename(withoutBidi.replace(/\\/g, '/')).trim();
  return base.slice(0, 255) || 'upload';
}

export function hasDangerousExtension(fileName: string): boolean {
  const safe = sanitizeUploadedFilename(fileName).toLowerCase();
  const parts = safe.split('.').filter(Boolean);
  if (parts.length < 2) return false;
  // Block both trailing dangerous extensions and chained double extensions (e.g. shell.php.pdf).
  for (let i = 1; i < parts.length; i += 1) {
    if (DANGEROUS_EXTENSIONS.has(parts[i]!)) return true;
  }
  return false;
}

function hasExecutableMagic(bytes: Buffer): boolean {
  if (bytes.byteLength < 2) return false;
  // Windows PE/MZ executable
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) return true;
  // Linux ELF binary
  if (bytes.byteLength >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return true;
  }
  // Mach-O / Java class
  if (bytes.byteLength >= 4) {
    const u32 = bytes.readUInt32BE(0);
    if (
      u32 === 0xfeedface ||
      u32 === 0xfeedfacf ||
      u32 === 0xcefaedfe ||
      u32 === 0xcffaedfe ||
      u32 === 0xcafebabe
    ) {
      return true;
    }
  }
  // Unix shebang script
  if (bytes[0] === 0x23 && bytes[1] === 0x21) return true;
  return false;
}

function matchesExpectedMagic(bytes: Buffer, mime: string): boolean {
  switch (mime) {
    case 'application/pdf':
      return bytes.subarray(0, 1024).toString('latin1').includes('%PDF-');
    case 'image/png':
      return (
        bytes.byteLength >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case 'image/jpeg':
      return bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/webp':
      return (
        bytes.byteLength >= 12 &&
        bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
        bytes.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'video/webm':
    case 'audio/webm':
      return (
        bytes.byteLength >= 4 &&
        bytes[0] === 0x1a &&
        bytes[1] === 0x45 &&
        bytes[2] === 0xdf &&
        bytes[3] === 0xa3
      );
    case 'audio/wav':
      return (
        bytes.byteLength >= 12 &&
        bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
        bytes.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    case 'video/mp4':
    case 'video/quicktime':
    case 'audio/mp4':
      return bytes.byteLength >= 8 && bytes.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'audio/mpeg':
      return (
        bytes.byteLength >= 3 &&
        (bytes.subarray(0, 3).toString('ascii') === 'ID3' ||
          (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0))
      );
    case 'audio/aac':
      return bytes.byteLength >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xf0) === 0xf0;
    default:
      if (OOXML_MIMES.has(mime)) {
        return (
          bytes.byteLength >= 4 &&
          bytes[0] === 0x50 &&
          bytes[1] === 0x4b &&
          (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
        );
      }
      if (TEXT_MIMES.has(mime)) {
        // Reject binary payloads containing NUL bytes in plain-text uploads.
        const sample = bytes.subarray(0, Math.min(bytes.byteLength, 4096));
        return !sample.includes(0x00);
      }
      return true;
  }
}

function scanPdfForActiveThreats(bytes: Buffer): UploadSafetyResult | null {
  // Scan Latin-1 text safely across the PDF buffer without executing or decompressing streams.
  const scanText = bytes.toString('latin1');
  for (const pattern of DANGEROUS_PDF_TOKENS) {
    if (pattern.test(scanText)) {
      return {
        safe: false,
        code: 'active-pdf-threat',
        reason: 'PDF contains blocked active content (JavaScript, Launch, EmbeddedFile, or RichMedia).',
      };
    }
  }
  return null;
}

function scanOoxmlArchiveHeaders(bytes: Buffer): UploadSafetyResult | null {
  let offset = 0;
  let totalUncompressed = 0;
  let entries = 0;

  while (offset + 30 <= bytes.byteLength && entries < MAX_ZIP_ENTRIES_SCANNED) {
    if (bytes.readUInt32LE(offset) !== 0x04034b50) break;
    const compressedSize = bytes.readUInt32LE(offset + 18);
    const uncompressedSize = bytes.readUInt32LE(offset + 22);
    const fileNameLen = bytes.readUInt16LE(offset + 26);
    const extraLen = bytes.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > bytes.byteLength) {
      return {
        safe: false,
        code: 'unsafe-archive',
        reason: 'Malformed archive header in uploaded Office document.',
      };
    }
    const entryName = bytes.subarray(nameStart, nameEnd).toString('utf8').toLowerCase();
    if (entryName.includes('..') || entryName.startsWith('/') || entryName.includes('\\')) {
      return {
        safe: false,
        code: 'unsafe-archive',
        reason: 'Archive contains unsafe path traversal entry.',
      };
    }
    if (entryName.endsWith('vbaproject.bin') || entryName.includes('activex')) {
      return {
        safe: false,
        code: 'unsafe-archive',
        reason: 'Macro-enabled or ActiveX Office documents are blocked for security.',
      };
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      return {
        safe: false,
        code: 'unsafe-archive',
        reason: 'Archive expands beyond the safe decompression limit.',
      };
    }
    if (compressedSize > 0 && uncompressedSize / compressedSize > MAX_ZIP_RATIO) {
      return {
        safe: false,
        code: 'unsafe-archive',
        reason: 'Archive compression ratio exceeds the safe anti-bomb threshold.',
      };
    }
    offset = nameEnd + extraLen + compressedSize;
    entries += 1;
  }

  return null;
}

/**
 * Validate uploaded bytes, filename, and MIME type against executables,
 * disguised malware, polyglot XSS, weaponized PDFs, and ZIP-bomb archives.
 */
export function validateUploadedFileSafety(input: {
  readonly bytes: Buffer;
  readonly fileName: string;
  readonly mime: string;
  readonly maxBytes?: number;
}): UploadSafetyResult {
  const { bytes, fileName, mime, maxBytes } = input;
  if (!bytes || bytes.byteLength === 0) {
    return { safe: false, code: 'empty', reason: 'Uploaded file is empty.' };
  }
  if (maxBytes !== undefined && bytes.byteLength > maxBytes) {
    return {
      safe: false,
      code: 'too-large',
      reason: `File exceeds the ${maxBytes} byte upload limit.`,
    };
  }
  if (hasDangerousExtension(fileName)) {
    return {
      safe: false,
      code: 'dangerous-extension',
      reason: 'Executable, script, macro, SVG, or HTML files cannot be uploaded.',
    };
  }
  if (hasExecutableMagic(bytes)) {
    return {
      safe: false,
      code: 'executable-signature',
      reason: 'File binary signature matches an executable or script and was blocked.',
    };
  }
  if (!matchesExpectedMagic(bytes, mime)) {
    return {
      safe: false,
      code: 'mime-mismatch',
      reason: 'File content signature does not match the declared file type.',
    };
  }
  if (mime.startsWith('image/') || TEXT_MIMES.has(mime)) {
    const head = bytes.subarray(0, Math.min(bytes.byteLength, 2048)).toString('utf8');
    if (ACTIVE_MARKUP_RE.test(head)) {
      return {
        safe: false,
        code: 'polyglot-xss',
        reason: 'Uploaded file contains active HTML/SVG/script markup and was blocked.',
      };
    }
  }
  if (mime === 'application/pdf') {
    const pdfThreat = scanPdfForActiveThreats(bytes);
    if (pdfThreat) return pdfThreat;
  }
  if (OOXML_MIMES.has(mime)) {
    const archiveThreat = scanOoxmlArchiveHeaders(bytes);
    if (archiveThreat) return archiveThreat;
  }
  return { safe: true };
}
