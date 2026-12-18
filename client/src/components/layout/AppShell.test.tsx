// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { useAuthStore } from '../../store/authStore';

afterEach(cleanup);

describe('V2 AppShell and navigation', () => {
  it('renders all 10 V2 navigation destinations, collapsible sidebar, and account menu when authenticated', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      accessToken: 'test-token',
      refreshToken: null,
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
      refresh: vi.fn().mockResolvedValue(true),
      logout: vi.fn().mockResolvedValue(undefined),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<div>Dashboard Content</div>} />
            <Route path="/analyze" element={<div>Analyzer Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Dashboard Content')).toBeTruthy());

    const expectedLinks = [
      'Dashboard',
      'AI Analyzer',
      'Opportunities',
      'My Applications',
      'Tasks',
      'Calendar',
      'Academic Profile',
      'Documents',
      'Notifications',
      'Settings',
    ];
    for (const label of expectedLinks) {
      expect(screen.getAllByRole('link', { name: new RegExp(label, 'i') }).length).toBeGreaterThan(0);
    }

    const collapseBtn = screen.getByRole('button', { name: 'Collapse sidebar' });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole('button', { name: 'Expand sidebar' }).getAttribute('aria-expanded')).toBe('false');

    const accountBtn = screen.getByRole('button', { name: 'Account menu' });
    fireEvent.click(accountBtn);
    expect(screen.getByRole('menu', { name: 'Account options' })).toBeTruthy();
  });

  it('redirects unauthenticated visitors to /login', async () => {
    useAuthStore.setState({
      isAuthenticated: false,
      accessToken: null,
      refreshToken: null,
      user: null,
      refresh: vi.fn().mockResolvedValue(false),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<div>Dashboard Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Login Page')).toBeTruthy());
  });
});
