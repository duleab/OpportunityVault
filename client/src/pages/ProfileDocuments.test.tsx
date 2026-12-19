// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Profile } from './Profile';
import { Documents } from './Documents';
import { useAuthStore } from '../store/authStore';
import * as profileDocService from '../services/profileDocumentService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Profile and Documents pages', () => {
  it('warns when EnglishScore is entered in Academic Profile', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });
    vi.spyOn(profileDocService, 'fetchAcademicProfile').mockResolvedValue(null);

    render(
      <MemoryRouter>
        <Profile />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Academic Profile')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Add Language Test/i }));
    fireEvent.change(screen.getByLabelText('Test Name'), {
      target: { value: 'EnglishScore' },
    });

    expect(screen.getByRole('alert').textContent).toContain('EnglishScore cannot be converted automatically');
  });

  it('registers private documents without public permanent URLs', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok', user: { id: 'u1', email: 'a@b.c', name: 'A', ntfyTopic: null, ntfyEnabled: true, ntfyServerUrl: 'https://ntfy.sh', aiProvider: 'gemini', apiKeyConfigured: {}, notifyDaysBefore: [1, 3, 7] } });
    vi.spyOn(profileDocService, 'fetchPrivateDocuments').mockResolvedValue([]);

    render(
      <MemoryRouter>
        <Documents />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Private Document Library')).toBeTruthy());

    const input = screen.getByLabelText('Private Document File') as HTMLInputElement;
    const pdf = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdf] } });
    fireEvent.click(screen.getByRole('button', { name: 'Register Private Document' }));

    expect(screen.getByText(/No public URL/i)).toBeTruthy();
  });
});
