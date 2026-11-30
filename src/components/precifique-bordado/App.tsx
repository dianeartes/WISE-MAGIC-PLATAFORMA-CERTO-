import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { FirebaseProvider, useAuth } from './components/FirebaseProvider';
import { Toaster } from '@/components/precifique-bordado/components/ui/sonner';
import { LogOut, Lock, CreditCard } from 'lucide-react';
import { auth } from '@/components/precifique-bordado/lib/firebase';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { motion } from 'motion/react';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Calculator from './pages/Calculator';
import Finance from './pages/Finance';
import Admin from './pages/Admin';
import Navigation from './components/Navigation';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import { ErrorBoundary } from './components/ErrorBoundary';

const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-beige">
        <div className="flex flex-col items-center gap-6">
          <motion.img 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
            src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" 
            className="w-48 h-48 md:w-56 md:h-56 object-contain" 
            alt="Logo" 
          />
          <p className="text-brand-olive font-serif text-xl font-bold italic animate-pulse">Iniciando Precifique Bordado...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" />;

  const isMasterAdmin = user.email?.toLowerCase().trim() === 'dianearts58@gmail.com';

  // If loading is finished and profile is missing, redirect to signup to create/complete it
  if (!loading && !profile && !isMasterAdmin && window.location.pathname !== '/signup') {
    return <Navigate to="/signup" />;
  }

  // Still loading or missing profile for master
  if (!profile && !isMasterAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-beige">
        <div className="flex flex-col items-center gap-6">
          <motion.img 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
            src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" 
            className="w-48 h-48 md:w-56 md:h-56 object-contain filter drop-shadow-lg" 
            alt="Logo" 
          />
          <p className="text-brand-olive font-serif text-xl font-bold italic animate-pulse">Sincronizando perfil...</p>
          <p className="text-[10px] text-brand-muted font-sans mt-2">Logada como: <span className="font-bold">{user.email}</span></p>
          <div className="flex flex-col gap-2 mt-6">
            <Button onClick={() => window.location.reload()} variant="outline" className="text-xs uppercase font-bold">Recarregar</Button>
            <Button onClick={() => auth.signOut()} variant="ghost" className="text-xs uppercase font-bold text-brand-muted">Sair</Button>
          </div>
        </div>
      </div>
    );
  }

  // Blocked status check
  if (profile?.status === 'BLOQUEADA' && !isMasterAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-beige p-6 text-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white rounded-[3rem] p-8 shadow-2xl border-2 border-brand-sand space-y-8"
        >
          <div className="w-32 h-32 md:w-36 md:h-36 bg-brand-beige rounded-full flex items-center justify-center mx-auto border-4 border-brand-sand overflow-hidden p-3 shadow-md">
            <img src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" className="w-full h-full object-contain" alt="Logo" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl font-serif font-black text-brand-olive uppercase tracking-tight">Acesso Pendente</h1>
            <p className="text-brand-muted font-bold text-sm uppercase tracking-widest">Precifique Bordado</p>
          </div>
          
          <p className="text-brand-dark font-medium leading-relaxed bg-brand-beige/50 p-6 rounded-3xl border border-brand-sand/50 italic">
            Olá! Seu cadastro foi recebido. Para liberar todas as ferramentas de precificação, realize o pagamento pelo link oficial ou fale com o suporte.
          </p>

          <div className="flex flex-col gap-4">
            <Button 
              onClick={() => window.open('https://www.dianeartes.com.br/produto/calculadora-de-bordado/2606627-0', '_blank')}
              className="bg-brand-olive hover:bg-brand-dark text-white rounded-2xl h-16 font-black text-lg transition-all active:scale-95 shadow-lg flex items-center justify-center gap-3 uppercase tracking-wider"
            >
              <CreditCard size={24} />
              Pagar Acesso Agora
            </Button>

            <Button 
              onClick={() => window.open('https://wa.me/5586999550248?text=Olá Diane, já realizei meu cadastro e gostaria de saber sobre a liberação do Precifique Bordado.', '_blank')}
              variant="outline"
              className="border-2 border-brand-sand text-brand-olive hover:bg-brand-beige rounded-2xl h-14 font-bold text-base flex items-center justify-center gap-2 uppercase tracking-tight"
            >
              <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
              </svg>
              Falar com Suporte
            </Button>

            <Button onClick={() => auth.signOut()} variant="ghost" className="text-brand-muted hover:text-brand-dark text-xs uppercase font-bold tracking-widest pt-4">
              Sair da conta
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Admin required check
  if (requireAdmin && profile?.role !== 'ADMIN' && !isMasterAdmin) {
    return <Navigate to="/" />;
  }

  return (
    <div className="min-h-screen bg-brand-beige">
      <Navigation />
      <div className="lg:pl-64 min-h-screen">
        {children}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <FirebaseProvider>
      <ErrorBoundary>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route 
              path="/" 
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/calculator" 
              element={
                <ProtectedRoute>
                  <Calculator />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin" 
              element={
                <ProtectedRoute requireAdmin>
                  <Admin />
                </ProtectedRoute>
              } 
            />
          </Routes>
        </Router>
        <Toaster position="top-center" />
        <PWAInstallPrompt />
      </ErrorBoundary>
    </FirebaseProvider>
  );
}
