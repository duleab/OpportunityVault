// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Button } from './Button';
import { Input, Textarea } from './Input';
import { Select } from './Select';
import { FileUpload } from './FileUpload';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadingState, EmptyState, ErrorState } from './StateFeedback';
import { Pagination } from './Pagination';

afterEach(cleanup);

describe('V2 shared UI primitives', () => {
  it('associates labels and errors accessibly on Input, Textarea, and Select', () => {
    render(
      <div>
        <Input label="Opportunity URL" error="Valid URL required" />
        <Textarea label="Announcement Text" helperText="Paste full text" />
        <Select label="Provider">
          <option value="automatic">Automatic</option>
          <option value="gemini">Gemini</option>
        </Select>
      </div>
    );

    const urlInput = screen.getByLabelText('Opportunity URL');
    expect(urlInput.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toContain('Valid URL required');
    expect(screen.getByLabelText('Announcement Text')).toBeTruthy();
    expect(screen.getByLabelText('Provider')).toBeTruthy();
  });

  it('validates file size and selection in FileUpload', () => {
    const onSelect = vi.fn();
    render(<FileUpload label="Upload PDF" file={null} onFileSelect={onSelect} maxSizeBytes={100} />);

    const fileInput = screen.getByLabelText('Upload PDF') as HTMLInputElement;
    const oversized = new File([new Uint8Array(150)], 'big.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [oversized] } });
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('exceeds');

    const valid = new File(['hello'], 'call.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [valid] } });
    expect(onSelect).toHaveBeenCalledWith(valid);
  });

  it('renders loading, empty, error with retry, confirm dialog, and pagination controls', () => {
    const onRetry = vi.fn();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const onPageChange = vi.fn();

    render(
      <div>
        <LoadingState label="Fetching applications" />
        <EmptyState title="No items" description="Add one to begin" action={<Button>Add</Button>} />
        <ErrorState message="Request failed" onRetry={onRetry} />
        <ConfirmDialog
          open
          title="Delete record"
          message="Are you sure?"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
        <Pagination page={1} totalPages={3} total={50} limit={20} onPageChange={onPageChange} />
      </div>
    );

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('No items')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});
