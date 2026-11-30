import React from 'react';
import { MemoryRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { FirebaseProvider } from './components/FirebaseProvider';
import { Toaster } from '@/components/precifique-bordado/components/ui/sonner';
import Dashboard from './pages/Dashboard';
import Calculator from './pages/Calculator';
import Navigation from './components/Navigation';
import { ErrorBoundary } from './components/ErrorBoundary';

interface PrecifiqueBordadoAppProps {
  onClose?: () => void;
}

export function PrecifiqueBordadoApp({ onClose }: PrecifiqueBordadoAppProps) {
  return (
    <FirebaseProvider>
      <ErrorBoundary>
        <Router initialEntries={['/']}>
          <div className="min-h-screen bg-brand-beige text-brand-dark">
            <Navigation onBack={onClose} />
            <div className="lg:pl-64 min-h-screen">
              <Routes>
                <Route path="/" element={<Dashboard onBack={onClose} />} />
                <Route path="/calculator" element={<Calculator />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </div>
          <Toaster position="top-center" />
        </Router>
      </ErrorBoundary>
    </FirebaseProvider>
  );
}

export default PrecifiqueBordadoApp;
