import { describe, expect, it } from 'vitest';
import {
  hasDangerousExtension,
  sanitizeUploadedFilename,
  validateUploadedFileSafety,
} from '@/lib/server/upload-security';

describe('upload-security malware and polyglot shield', () => {
  it('sanitizes filenames against traversal and bidi spoofing', () => {
    expect(sanitizeUploadedFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeUploadedFilename('notes\u202efdp.exe')).toBe('notesfdp.exe');
    expect(hasDangerousExtension('report.php.pdf')).toBe(true);
    expect(hasDangerousExtension('lesson.pptm')).toBe(true);
    expect(hasDangerousExtension('payload.svg')).toBe(true);
    expect(hasDangerousExtension('physics-notes.pdf')).toBe(false);
  });

  it('blocks executable signatures disguised as PDF or PNG', () => {
    const fakePdfExe = Buffer.from('MZ\x90\x00fake-windows-binary', 'latin1');
    expect(
      validateUploadedFileSafety({
        bytes: fakePdfExe,
        fileName: 'notes.pdf',
        mime: 'application/pdf',
      }),
    ).toMatchObject({ safe: false, code: 'executable-signature' });

    const elf = Buffer.from('\x7fELF\x02\x01\x01\x00linux-bin', 'latin1');
    expect(
      validateUploadedFileSafety({
        bytes: elf,
        fileName: 'diagram.png',
        mime: 'image/png',
      }),
    ).toMatchObject({ safe: false, code: 'executable-signature' });

    const shebang = Buffer.from('#!/bin/sh\nrm -rf /\n', 'utf8');
    expect(
      validateUploadedFileSafety({
        bytes: shebang,
        fileName: 'notes.txt',
        mime: 'text/plain',
      }),
    ).toMatchObject({ safe: false, code: 'executable-signature' });
  });

  it('blocks weaponized PDFs containing JavaScript or Launch actions', () => {
    const badPdf = Buffer.from(
      '%PDF-1.7\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n',
      'latin1',
    );
    expect(
      validateUploadedFileSafety({
        bytes: badPdf,
        fileName: 'slides.pdf',
        mime: 'application/pdf',
      }),
    ).toMatchObject({ safe: false, code: 'active-pdf-threat' });

    const cleanPdf = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n', 'latin1');
    expect(
      validateUploadedFileSafety({
        bytes: cleanPdf,
        fileName: 'slides.pdf',
        mime: 'application/pdf',
      }),
    ).toEqual({ safe: true });
  });

  it('blocks HTML/SVG XSS polyglots in text uploads and mismatched PNG headers', () => {
    const htmlInTxt = Buffer.from('<script>alert(1)</script>', 'utf8');
    expect(
      validateUploadedFileSafety({
        bytes: htmlInTxt,
        fileName: 'notes.txt',
        mime: 'text/plain',
      }),
    ).toMatchObject({ safe: false, code: 'polyglot-xss' });

    const badPng = Buffer.from('not a real png file', 'utf8');
    expect(
      validateUploadedFileSafety({
        bytes: badPng,
        fileName: 'pic.png',
        mime: 'image/png',
      }),
    ).toMatchObject({ safe: false, code: 'mime-mismatch' });

    const cleanPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    expect(
      validateUploadedFileSafety({
        bytes: cleanPng,
        fileName: 'pic.png',
        mime: 'image/png',
      }),
    ).toEqual({ safe: true });
  });

  it('blocks OOXML zip traversal and macro payloads without expanding bombs', () => {
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0); // PK\x03\x04
    header.writeUInt32LE(10, 18); // compressed
    header.writeUInt32LE(10, 22); // uncompressed
    const name = Buffer.from('word/vbaProject.bin', 'utf8');
    header.writeUInt16LE(name.length, 26);
    header.writeUInt16LE(0, 28);
    const badDocx = Buffer.concat([header, name, Buffer.alloc(10)]);
    expect(
      validateUploadedFileSafety({
        bytes: badDocx,
        fileName: 'lesson.docx',
        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    ).toMatchObject({ safe: false, code: 'unsafe-archive' });
  });
});
