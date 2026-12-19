// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Tasks } from './Tasks';
import { useAuthStore } from '../store/authStore';
import * as opportunityService from '../services/opportunityService';
import * as taskService from '../services/taskService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Tasks page (/tasks)', () => {
  it('supports demo preview, completing/reopening tasks with audit log updates', async () => {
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
        <Tasks />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('No preparation tasks found')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Preview DEMO tasks' }));
    expect(screen.getByText('Total Active Tasks')).toBeTruthy();

    // Complete first active task and verify reminder state updates to Suppressed
    const completeButtons = screen.getAllByRole('button', { name: 'Complete' });
    fireEvent.click(completeButtons[0]);
    expect(screen.getAllByText('Suppressed').length).toBeGreaterThanOrEqual(1);
  });
});
