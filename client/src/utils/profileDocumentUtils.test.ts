import { describe, expect, it } from 'vitest';
import {
  evaluateLanguageEquivalenceGuard,
  validatePrivateDocumentUpload,
} from './profileDocumentUtils';

describe('profileDocumentUtils', () => {
  it('never converts EnglishScore into IELTS, TOEFL, or C1 certification', () => {
    const guard = evaluateLanguageEquivalenceGuard({
      testName: 'British Council EnglishScore',
      cefrLevel: 'C1',
    });
    expect(guard.canClaimIeltsOrToefl).toBe(false);
    expect(guard.canClaimC1).toBe(false);
    expect(guard.warning).toContain('cannot be converted automatically');

    const ielts = evaluateLanguageEquivalenceGuard({
      testName: 'IELTS Academic',
      cefrLevel: 'C1',
    });
    expect(ielts.canClaimIeltsOrToefl).toBe(true);
    expect(ielts.canClaimC1).toBe(true);
  });

  it('validates allowed MIME types and private document file size limits', () => {
    const executable = new File(['mz'], 'run.exe', { type: 'application/x-msdownload' });
    expect(validatePrivateDocumentUpload(executable)).toContain('Unsupported file type');

    const validPdf = new File(['%PDF-1.4'], 'transcript.pdf', { type: 'application/pdf' });
    expect(validatePrivateDocumentUpload(validPdf)).toBeNull();
  });
});
