// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Applications } from './Applications';
import { ApplicationDetail } from './ApplicationDetail';
import { useAuthStore } from '../store/authStore';
import * as opportunityService from '../services/opportunityService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Applications and ApplicationDetail', () => {
  it('supports filtering, Kanban toggle, and isolated DEMO record on /applications', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });
    vi.spyOn(opportunityService, 'fetchOpportunities').mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });

    render(
      <MemoryRouter initialEntries={['/applications']}>
        <Routes>
          <Route path="/applications" element={<Applications />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('No matching applications')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Inspect DEMO record' }));
    expect(screen.getAllByText(/ETH Zurich ESOP Master Scholarship/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }));
    expect(screen.getByLabelText('Applications Kanban board')).toBeTruthy();
  });

  it('prevents marking Submitted without evidence and opens delete confirmation on /applications/:id', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });

    render(
      <MemoryRouter initialEntries={['/applications/demo-app-eth']}>
        <Routes>
          <Route path="/applications/:id" element={<ApplicationDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText(/ETH Zurich ESOP Master Scholarship/i)).toBeTruthy());

    const statusSelect = screen.getByLabelText('Application Status');
    fireEvent.change(statusSelect, { target: { value: 'Submitted' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Status' }));

    expect(screen.getByRole('alert').textContent).toContain('Submission confirmation reference');

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });
});
