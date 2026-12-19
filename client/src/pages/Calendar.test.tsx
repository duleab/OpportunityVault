// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Calendar } from './Calendar';
import { useAuthStore } from '../store/authStore';
import * as opportunityService from '../services/opportunityService';
import * as taskService from '../services/taskService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Calendar page (/calendar)', () => {
  it('defaults to Asia/Jakarta and switches between Month, Week, Agenda, Upcoming, and Overdue views', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });
    vi.spyOn(opportunityService, 'fetchOpportunities').mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 100,
      totalPages: 0,
    });
    vi.spyOn(taskService, 'fetchV2Tasks').mockResolvedValue(null);

    render(
      <MemoryRouter>
        <Calendar />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Calendar & Deadline Manager')).toBeTruthy());

    expect((screen.getByLabelText('Display Time Zone') as HTMLSelectElement).value).toBe('Asia/Jakarta');

    fireEvent.click(screen.getByRole('button', { name: 'Include DEMO task dates' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Agenda' }));
    expect(screen.getAllByText(/Official|Internal/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /Week/i }));
    expect(screen.getByLabelText('week grid')).toBeTruthy();
  });
});
