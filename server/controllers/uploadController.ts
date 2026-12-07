import crypto from 'node:crypto';
import path from 'node:path';
import type { Request, Response } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import type { AttachmentContext } from '../types.ts';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXTRACTED_CHARS = 60_000;

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

export async function handleUpload(req: Request, res: Response) {
  const file = req.file;
  if (!file) {
    res.status(400).json({
      error: 'No file provided. Please upload a PDF or TXT file (max 5 MB).',
    });
    return;
  }

  if (file.size === 0) {
    res.status(400).json({ error: 'The uploaded file is empty.' });
    return;
  }

  const ext = path.extname(file.originalname).toLowerCase();
  const isPdf = ext === '.pdf' || file.mimetype === 'application/pdf';
  const isText =
    ext === '.txt' ||
    file.mimetype === 'text/plain';

  if (!isPdf && !isText) {
    res.status(415).json({
      error: 'Unsupported file type. Please upload a .pdf or .txt file.',
    });
    return;
  }

  try {
    let extractedText = '';

    if (isPdf) {
      const parser = new PDFParse({ data: file.buffer });
      try {
        const parsedPdf = await parser.getText();
        extractedText = parsedPdf.text || '';
      } finally {
        await parser.destroy().catch(() => undefined);
      }
    } else {
      extractedText = file.buffer.toString('utf8');
    }

    const normalized = extractedText
      .replace(/\r\n/g, '\n')
      .replace(/\u0000/g, '')
      .trim();

    if (!normalized) {
      res.status(422).json({
        error: isPdf
          ? 'Could not extract readable text from this PDF. It may be scanned/image-only, encrypted, or empty.'
          : 'The uploaded text file contains no readable content.',
      });
      return;
    }

    const truncated = normalized.length > MAX_EXTRACTED_CHARS;
    const text = truncated
      ? `${normalized.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Document truncated at ${MAX_EXTRACTED_CHARS.toLocaleString()} characters]`
      : normalized;

    const attachment: AttachmentContext = {
      id: crypto.randomUUID(),
      name: path.basename(file.originalname).slice(0, 200),
      size: file.size,
      mimeType: isPdf ? 'application/pdf' : 'text/plain',
      charCount: text.length,
      text,
      truncated,
    };

    res.status(200).json({ attachment });
  } catch {
    res.status(422).json({
      error:
        'Failed to extract readable text from this document. Verify the file is not corrupted or password-protected.',
    });
  }
}
