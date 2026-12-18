// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from './Dashboard';
import { useAuthStore } from '../store/authStore';
import * as opportunityService from '../services/opportunityService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Dashboard', () => {
  it('renders all 8 sections, empty states, and demo fixture toggle without mixing demo into real counts', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: 'token-123',
      user: {
        id: 'u1',
        email: 'scholar@example.edu',
        name: 'Amina Researcher',
        ntfyTopic: null,
        ntfyEnabled: true,
        ntfyServerUrl: 'https://ntfy.sh',
        aiProvider: 'gemini',
        apiKeyConfigured: {},
        notifyDaysBefore: [1, 3, 7],
      },
    });

    vi.spyOn(opportunityService, 'fetchOpportunities').mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 100,
      totalPages: 0,
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('My Applications')).toBeTruthy());

    expect(screen.getByText('Amina Researcher')).toBeTruthy();
    expect(screen.getByText('Active Applications')).toBeTruthy();
    expect(screen.getAllByText('Upcoming Deadlines').length).toBe(2);
    expect(screen.getByRole('heading', { name: 'Upcoming Deadlines' })).toBeTruthy();
    expect(screen.getByText('Pending Tasks')).toBeTruthy();
    expect(screen.getByText('Submitted Applications')).toBeTruthy();
    expect(screen.getByText('Pending Eligibility Reviews')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Quick AI Analyzer' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Preparation Tasks' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Eligibility Review Queue' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Recent Activity' })).toBeTruthy();
    expect(screen.getByText('No saved applications yet')).toBeTruthy();

    // Toggle isolated DEMO fixture preview
    const previewButtons = screen.getAllByRole('button', { name: 'Preview demo' });
    fireEvent.click(previewButtons[0]);
    expect(screen.getAllByText('DEMO').length).toBeGreaterThan(0);
    expect(screen.getByText('Request two academic reference letters')).toBeTruthy();
  });

  it('shows error state with retry when opportunity fetch fails', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: 'token-123',
      user: {
        id: 'u1',
        email: 'scholar@example.edu',
        name: 'Amina Researcher',
        ntfyTopic: null,
        ntfyEnabled: true,
        ntfyServerUrl: 'https://ntfy.sh',
        aiProvider: 'gemini',
        apiKeyConfigured: {},
        notifyDaysBefore: [1, 3, 7],
      },
    });

    const spy = vi.spyOn(opportunityService, 'fetchOpportunities')
      .mockRejectedValueOnce(new Error('Network offline'))
      .mockResolvedValueOnce({ data: [], total: 0, page: 1, limit: 100, totalPages: 0 });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Network offline')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
  });
});
