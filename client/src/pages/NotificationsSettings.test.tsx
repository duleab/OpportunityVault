// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Notifications } from './Notifications';
import { Settings } from './Settings';
import { useAuthStore } from '../store/authStore';
import * as v2SettingsService from '../services/v2SettingsService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Notifications and Settings pages', () => {
  it('shows Not configured status accurately without fabricating Sent receipts on /notifications', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });
    vi.spyOn(v2SettingsService, 'fetchV2SettingsSnapshot').mockResolvedValue(
      v2SettingsService.createInitialV2SettingsSnapshot()
    );

    render(
      <MemoryRouter>
        <Notifications />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Telegram Integration')).toBeTruthy());
    expect(screen.getByText('Not configured')).toBeTruthy();
    expect(screen.getByText('No notification deliveries recorded')).toBeTruthy();
  });

  it('switches across Settings tabs including AI Usage & Cost and Integration & Migration', async () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok', user: { id: 'u1', email: 'a@b.c', name: 'A', ntfyTopic: null, ntfyEnabled: true, ntfyServerUrl: 'https://ntfy.sh', aiProvider: 'gemini', apiKeyConfigured: {}, notifyDaysBefore: [1, 3, 7] } });
    vi.spyOn(v2SettingsService, 'fetchV2SettingsSnapshot').mockResolvedValue(
      v2SettingsService.createInitialV2SettingsSnapshot()
    );

    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('tab', { name: 'AI Usage & Cost' }));
    await waitFor(() => expect(screen.getByText('AI Usage & Cost Controls')).toBeTruthy());

    fireEvent.click(screen.getByRole('tab', { name: 'Integration & Migration' }));
    await waitFor(() => expect(screen.getByText('Google Sheets Integration & Migration')).toBeTruthy());
    expect(screen.getByText('Pending setup')).toBeTruthy();
  });
});
