import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { LoadingState } from './components/ui/StateFeedback';
import { V2ModulePage } from './pages/V2ModulePage';

const Landing       = lazy(() => import('./pages/Landing').then((m) => ({ default: m.Landing })));
const Login         = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));
const Register      = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })));
const Dashboard     = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Analyze       = lazy(() => import('./pages/Analyze').then((m) => ({ default: m.Analyze })));
const Applications  = lazy(() => import('./pages/Applications').then((m) => ({ default: m.Applications })));
const ApplicationDetail = lazy(() => import('./pages/ApplicationDetail').then((m) => ({ default: m.ApplicationDetail })));
const Opportunities = lazy(() => import('./pages/Opportunities').then((m) => ({ default: m.Opportunities })));
const Add           = lazy(() => import('./pages/Add').then((m) => ({ default: m.Add })));
const AddManual     = lazy(() => import('./pages/AddManual').then((m) => ({ default: m.AddManual })));
const Detail        = lazy(() => import('./pages/Detail').then((m) => ({ default: m.Detail })));
const Settings      = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));

function RouteFallback() {
  return (
    <div className="p-4">
      <LoadingState label="Loading page…" rows={4} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#ffffff',
              color: '#172033',
              border: '1px solid #E2E8F0',
              borderRadius: '6px',
              boxShadow: '0 4px 12px rgba(16, 42, 67, 0.08)',
              fontSize: '0.875rem',
            },
            success: { iconTheme: { primary: '#0D9488', secondary: '#ffffff' } },
            error:   { iconTheme: { primary: '#B91C1C', secondary: '#ffffff' } },
          }}
        />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/"          element={<Landing />} />
            <Route path="/login"     element={<Login />} />
            <Route path="/register"  element={<Register />} />
            <Route element={<AppShell />}>
              <Route path="/dashboard"         element={<Dashboard />} />
              <Route path="/analyze"           element={<Analyze />} />
              <Route path="/opportunities"     element={<Opportunities />} />
              <Route path="/opportunities/:id" element={<Detail />} />
              <Route path="/applications"      element={<Applications />} />
              <Route path="/applications/:id"  element={<ApplicationDetail />} />
              <Route
                path="/tasks"
                element={
                  <V2ModulePage
                    title="Tasks"
                    description="Track preparation checklists, recommendation letters, language proofs, and official vs. internal deadlines."
                    nextHref="/dashboard"
                    nextLabel="Return to Dashboard"
                  />
                }
              />
              <Route
                path="/calendar"
                element={
                  <V2ModulePage
                    title="Calendar & Deadlines"
                    description="View verified official cutoffs and internal preparation targets with timezone clarity."
                    nextHref="/opportunities"
                    nextLabel="Browse Deadlines"
                  />
                }
              />
              <Route
                path="/profile"
                element={
                  <V2ModulePage
                    title="Academic Profile"
                    description="Maintain verified degrees, GPA, languages, publications, and eligibility facts for automated matching."
                    nextHref="/settings"
                    nextLabel="Open Account Settings"
                  />
                }
              />
              <Route
                path="/documents"
                element={
                  <V2ModulePage
                    title="Documents"
                    description="Private document vault for CVs, transcripts, language certificates, and recommendation drafts."
                    nextHref="/dashboard"
                    nextLabel="Return to Dashboard"
                  />
                }
              />
              <Route
                path="/notifications"
                element={
                  <V2ModulePage
                    title="Notifications"
                    description="Review upcoming deadline reminder schedules, ntfy.sh alerts, and dry-run delivery previews."
                    nextHref="/settings"
                    nextLabel="Configure Notification Channels"
                  />
                }
              />
              <Route path="/add"               element={<Add />} />
              <Route path="/add/manual"        element={<AddManual />} />
              <Route path="/settings"          element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
