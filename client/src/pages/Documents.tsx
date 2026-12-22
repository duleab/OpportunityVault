import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Lock, Trash2 } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { deletePrivateDocument, fetchPrivateDocuments } from '../services/profileDocumentService';
import {
  DOCUMENT_CATEGORIES,
  validatePrivateDocumentUpload,
  type DocumentCategory,
  type PrivateDocumentRecord,
} from '../utils/profileDocumentUtils';
import type { EvidenceTier } from '../types/v2.types';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { FileUpload } from '../components/ui/FileUpload';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, LoadingState } from '../components/ui/StateFeedback';

export function Documents() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const [documents, setDocuments] = useState<PrivateDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<DocumentCategory>('Academic CV');
  const [evidenceTier, setEvidenceTier] = useState<EvidenceTier>('Uploaded supporting document');
  const [aiAuthorized, setAiAuthorized] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const docs = await fetchPrivateDocuments(accessToken);
      if (docs) setDocuments(docs);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Choose a private file to register.');
      return;
    }
    const validationErr = validatePrivateDocumentUpload(selectedFile);
    if (validationErr) {
      setUploadError(validationErr);
      return;
    }
    setUploadError(null);

    const existing = documents.find((d) => d.category === category && d.fileName === selectedFile.name);
    const nowIso = new Date().toISOString();

    if (existing) {
      const nextVersion = existing.currentVersion + 1;
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === existing.id
            ? {
                ...d,
                sizeBytes: selectedFile.size,
                currentVersion: nextVersion,
                aiTransmissionAuthorized: aiAuthorized,
                evidenceTier,
                uploadedAt: nowIso,
                versions: [
                  ...d.versions,
                  {
                    version: nextVersion,
                    uploadedAt: nowIso,
                    sizeBytes: selectedFile.size,
                    checksumLabel: 'pending-server-sha256',
                  },
                ],
              }
            : d
        )
      );
      toast.success(`Registered v${nextVersion} privately (no public URL created).`);
    } else {
      const created: PrivateDocumentRecord = {
        id: `doc-${Date.now()}`,
        ownerId: user?.id ?? 'current-user',
        category,
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        sizeBytes: selectedFile.size,
        storageKey: `private/${user?.id ?? 'owner'}/${Date.now()}-${selectedFile.name}`,
        evidenceTier,
        aiTransmissionAuthorized: aiAuthorized,
        currentVersion: 1,
        versions: [
          {
            version: 1,
            uploadedAt: nowIso,
            sizeBytes: selectedFile.size,
            checksumLabel: 'pending-server-sha256',
          },
        ],
        uploadedAt: nowIso,
      };
      setDocuments((prev) => [created, ...prev]);
      toast.success('Document registered in private vault (session preview; backend storage endpoint pending).');
    }
    setSelectedFile(null);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    const target = documents.find((d) => d.id === pendingDeleteId);
    setPendingDeleteId(null);
    if (target?.persisted && accessToken) {
      try {
        await deletePrivateDocument(accessToken, target.id);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Unable to delete document.');
        return;
      }
    }
    setDocuments((prev) => prev.filter((d) => d.id !== target?.id));
    toast.success('Document removed.');
  };

  if (loading) return <LoadingState label="Loading private document library…" rows={4} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="border-b border-[var(--ov-border)] pb-4">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[var(--ov-navy)]" aria-hidden="true" />
          <h1>Private Document Library</h1>
        </div>
        <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
          Authorized private storage only. No public permanent URLs are generated, and entire files are never sent to AI providers without explicit authorization.
        </p>
      </header>

      <form onSubmit={handleUpload} className="card p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
          Upload Private Document
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Document Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
          >
            {DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </Select>

          <Select
            label="Evidence Tier"
            value={evidenceTier}
            onChange={(e) => setEvidenceTier(e.target.value as EvidenceTier)}
          >
            <option value="Uploaded supporting document">Uploaded supporting document</option>
            <option value="Verified extracted document evidence">Verified extracted document evidence</option>
          </Select>
        </div>

        <FileUpload
          label="Private Document File"
          accept=".pdf,.docx,.txt,image/png,image/jpeg,image/webp"
          helperText="Allowed: PDF, DOCX, TXT, PNG, JPEG, WebP up to 15 MB."
          file={selectedFile}
          onFileSelect={(f) => {
            setSelectedFile(f);
            setUploadError(null);
          }}
          error={uploadError ?? undefined}
          maxSizeBytes={15 * 1024 * 1024}
        />

        <label className="flex items-start gap-2 text-xs text-[var(--ov-text)] cursor-pointer">
          <input
            type="checkbox"
            checked={aiAuthorized}
            onChange={(e) => setAiAuthorized(e.target.checked)}
            className="mt-0.5 rounded border-[var(--ov-border-strong)]"
          />
          <span>Explicitly authorize AI extraction on this document (disabled by default for privacy).</span>
        </label>

        <Button type="submit">Register Private Document</Button>
      </form>

      <section aria-label="Stored private documents" className="card">
        <div className="border-b border-[var(--ov-border)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ov-navy)]">Stored Documents ({documents.length})</h2>
        </div>

        {documents.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No private documents uploaded"
              description="Upload your Academic CV, transcripts, degree certificates, or language certificates privately."
            />
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ov-border)]">
            {documents.map((doc) => (
              <li key={doc.id} className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--ov-navy)]">
                    {doc.fileName} <span className="font-mono text-xs text-[var(--ov-text-muted)]">v{doc.currentVersion}</span>
                  </p>
                  <p className="text-xs text-[var(--ov-text-muted)]">
                    Category: {doc.category} · Tier: {doc.evidenceTier} · AI extraction:{' '}
                    {doc.aiTransmissionAuthorized ? 'Authorized' : 'Blocked by default'}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--ov-text-dim)]">
                    Private key: {doc.storageKey} (No public URL)
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPendingDeleteId(doc.id)}
                  aria-label={`Delete ${doc.fileName}`}
                >
                  <Trash2 className="h-4 w-4 text-[var(--ov-danger)]" aria-hidden="true" />
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Delete private document"
        message="Remove this private document and its version history?"
        confirmLabel="Yes, delete"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}
