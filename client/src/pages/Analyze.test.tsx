// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Analyze } from './Analyze';
import { useAuthStore } from '../store/authStore';
import * as analyzerService from '../services/analyzerService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 AI Analyzer page (/analyze)', () => {
  it('validates missing input, handles unavailable backend without faking stages, and supports cancellation', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'token-1' });

    render(
      <MemoryRouter>
        <Analyze />
      </MemoryRouter>
    );

    // Submitting empty form shows validation alert
    fireEvent.click(screen.getByRole('button', { name: /Analyze Opportunity/i }));
    expect(screen.getByRole('alert').textContent).toContain('Provide an opportunity URL');

    // Provide valid URL, mock pending then reject, test Cancel & Retry
    vi.spyOn(analyzerService, 'submitAnalysisRun').mockRejectedValue(
      new analyzerService.AnalyzerServiceError(
        'ENDPOINT_UNAVAILABLE',
        'Backend V2 AI Analyzer service (/api/v2/analyze) is not enabled yet.'
      )
    );

    fireEvent.change(screen.getByLabelText('Opportunity URL'), {
      target: { value: 'https://example.edu/fellowship' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyze Opportunity/i }));

    await waitFor(() =>
      expect(screen.getByText(/Analysis did not complete/i)).toBeTruthy()
    );
    // No stage should falsely show Confirmed
    expect(screen.queryByText('Confirmed')).toBeNull();
    expect(screen.getAllByRole('button', { name: /Retry/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('supports cancelling an in-flight analysis run', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'token-1' });
    vi.spyOn(analyzerService, 'submitAnalysisRun').mockImplementation(
      (_token, _payload, signal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => {
            reject(new analyzerService.AnalyzerServiceError('ABORTED', 'Analysis run cancelled by user.'));
          });
        })
    );

    render(
      <MemoryRouter>
        <Analyze />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText('Opportunity URL'), {
      target: { value: 'https://example.edu/fellowship' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyze Opportunity/i }));

    const cancelBtn = await screen.findByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);

    await waitFor(() =>
      expect(screen.getAllByText(/Analysis run cancelled by user/i).length).toBeGreaterThanOrEqual(1)
    );
  });

  it('renders all 5 DEMO verdict behaviors accurately', () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'token-1' });

    render(
      <MemoryRouter>
        <Analyze />
      </MemoryRouter>
    );

    // 1. Eligible
    fireEvent.click(screen.getByRole('button', { name: 'Eligible' }));
    expect(screen.getByText(/Eligible and open — Save confirmation & task preview/i)).toBeTruthy();
    expect(screen.getByText('D. Criterion-by-Criterion Comparison')).toBeTruthy();

    // 2. Conditionally Eligible requires explicit checkbox approval
    fireEvent.click(screen.getByRole('button', { name: 'Conditionally Eligible' }));
    const queueBtn = screen.getByRole('button', { name: 'Add to Review Queue' }) as HTMLButtonElement;
    expect(queueBtn.disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(queueBtn.disabled).toBe(false);

    // 3. Not Eligible stops with disqualifying reason and no save button
    fireEvent.click(screen.getByRole('button', { name: 'Not Eligible' }));
    expect(screen.getByText(/Disqualifying rule identified/i)).toBeTruthy();
    expect(screen.queryByText(/Confirm Save/i)).toBeNull();

    // 4. Expired
    fireEvent.click(screen.getByRole('button', { name: 'Expired' }));
    expect(screen.getByText(/Expired \/ Historical Call/i)).toBeTruthy();

    // 5. Unverified
    fireEvent.click(screen.getByRole('button', { name: 'Unverified' }));
    expect(screen.getByText(/Unverified — Missing official evidence/i)).toBeTruthy();
  });
});
