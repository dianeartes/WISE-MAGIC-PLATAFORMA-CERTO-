import React, { useState, useEffect } from 'react';
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/components/precifique-bordado/lib/firebase';
import { useAuth } from '@/components/precifique-bordado/components/FirebaseProvider';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { Input } from '@/components/precifique-bordado/components/ui/input';
import { Label } from '@/components/precifique-bordado/components/ui/label';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { Phone, Loader2, CheckCircle2 } from 'lucide-react';

export default function Signup() {
  const { user, profile, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [whatsapp, setWhatsapp] = useState('');
  const [tempUser, setTempUser] = useState<any>(null);
  const [step, setStep] = useState<'LOGIN' | 'WHATSAPP'>('LOGIN');
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;

    if (user) {
      if (user.email?.toLowerCase().trim() === 'dianearts58@gmail.com') {
        navigate('/');
        return;
      }
      
      if (profile?.phoneNumber) {
        navigate('/');
      } else if (!tempUser) {
        setTempUser(user);
        setStep('WHATSAPP');
        if (user.email === 'dianearts58@gmail.com') setWhatsapp('86999550248');
      }
    }
  }, [user, profile, authLoading, navigate, tempUser]);

  const handleGoogleSignup = async () => {
    const provider = new GoogleAuthProvider();
    setLoading(true);
    const toastId = toast.loading('Conectando ao Google...');
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      const isMasterAdmin = user.email?.toLowerCase().trim() === 'dianearts58@gmail.com';

      const userEmail = (user.email || '').toLowerCase().trim();
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      // Check if Diane pre-authorized this email in admin panel
      let preAuthData: any = null;
      if (!userDoc.exists() && userEmail) {
        try {
          const preDocRef = doc(db, 'users', 'user_' + userEmail.replace(/[^a-z0-9]/gi, '_'));
          const preSnap = await getDoc(preDocRef);
          if (preSnap.exists()) {
            preAuthData = preSnap.data();
          }
        } catch (e) {
          console.warn('Pre-auth check error:', e);
        }
      }

      const isAuthorizedAlready = isMasterAdmin || preAuthData?.status === 'AUTORIZADA';
      const initialRole = isMasterAdmin ? 'ADMIN' : (preAuthData?.role || 'ARTESÃ');
      const initialStatus = isAuthorizedAlready ? 'AUTORIZADA' : (preAuthData?.status || 'BLOQUEADA');
      const initialPhone = preAuthData?.phoneNumber || (isMasterAdmin ? '86999550248' : (userDoc.data()?.phoneNumber || ''));

      // AUTO-SAVE or update basic info immediately so admin sees the registration right away
      const basicData = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || preAuthData?.displayName || 'Nova Artesã',
        photoURL: user.photoURL || '',
        phoneNumber: initialPhone,
        role: initialRole,
        status: initialStatus,
        createdAt: userDoc.data()?.createdAt || preAuthData?.createdAt || new Date().toISOString(),
      };
      await setDoc(userDocRef, basicData, { merge: true });

      if (userDoc.exists() && userDoc.data()?.phoneNumber) {
        toast.success('Você já possui cadastro!', { id: toastId });
        navigate('/');
        return;
      }

      if (isAuthorizedAlready && initialPhone) {
        toast.success('Acesso liberado pela Diane! Bem-vinda!', { id: toastId });
        navigate('/');
        return;
      }

      toast.success('Login inicial ok! Agora informe seu WhatsApp.', { id: toastId });
      // New user or missing phone number
      setTempUser(user);
      setStep('WHATSAPP');
      if (initialPhone) setWhatsapp(initialPhone);
      else if (isMasterAdmin) setWhatsapp('86999550248');
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        toast.dismiss(toastId);
        toast.info('Cadastro cancelado');
      } else {
        toast.error('Erro ao entrar com Google: ' + error.message, { id: toastId });
      }
    } finally {
      setLoading(false);
    }
  };

  const formatPhone = (value: string) => {
    if (!value) return '';
    let phoneNumber = value.replace(/\D/g, '');
    if (phoneNumber.startsWith('55') && phoneNumber.length > 11) {
      phoneNumber = phoneNumber.slice(2);
    }
    const phoneNumberLength = phoneNumber.length;
    if (phoneNumberLength <= 2) return phoneNumber;
    if (phoneNumberLength <= 6) return `(${phoneNumber.slice(0, 2)}) ${phoneNumber.slice(2)}`;
    if (phoneNumberLength <= 10) return `(${phoneNumber.slice(0, 2)}) ${phoneNumber.slice(2, 6)}-${phoneNumber.slice(6)}`;
    return `(${phoneNumber.slice(0, 2)}) ${phoneNumber.slice(2, 7)}-${phoneNumber.slice(7, 11)}`;
  };

  const handleWhatsappChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value);
    setWhatsapp(formatted);
  };

  const digitsOnly = whatsapp.replace(/\D/g, '');
  const isPhoneValid = digitsOnly.length >= 8;

  const handleFinalizeRegistration = async () => {
    if (!digitsOnly || digitsOnly.length < 8) {
      toast.error('Por favor, informe seu WhatsApp com DDD para liberação do acesso!');
      document.getElementById('whatsapp')?.focus();
      return;
    }

    const currentUser = tempUser || user;
    if (!currentUser) {
      toast.error('Erro de sessão. Por favor, faça o login novamente.');
      setStep('LOGIN');
      return;
    }

    setLoading(true);
    const toastId = toast.loading('Salvando seu cadastro...');
    try {
      const isMasterAdmin = currentUser.email?.toLowerCase().trim() === 'dianearts58@gmail.com';
      const userDocRef = doc(db, 'users', currentUser.uid);
      const existingSnap = await getDoc(userDocRef);
      const existingData = existingSnap.exists() ? existingSnap.data() : null;
      
      const userData = {
        uid: currentUser.uid,
        email: currentUser.email || '',
        displayName: currentUser.displayName || existingData?.displayName || 'Nova Artesã',
        photoURL: currentUser.photoURL || '',
        phoneNumber: whatsapp,
        role: existingData?.role || (isMasterAdmin ? 'ADMIN' : 'ARTESÃ'),
        status: existingData?.status || (isMasterAdmin ? 'AUTORIZADA' : 'BLOQUEADA'),
        createdAt: existingData?.createdAt || new Date().toISOString(),
      };

      await setDoc(userDocRef, userData, { merge: true });

      if (userData.status === 'AUTORIZADA') {
        toast.success('Cadastro finalizado e acesso liberado! Bem-vinda!', { id: toastId });
      } else {
        toast.success('Cadastro finalizado com sucesso! Aguarde a liberação da Diane.', { id: toastId });
      }
      navigate('/');
    } catch (error: any) {
      console.error('Error in handleFinalizeRegistration:', error);
      toast.error('Erro ao finalizar: ' + error.message, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-3 md:p-4 bg-brand-beige">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-sm md:max-w-md bg-white rounded-[2.5rem] p-6 shadow-2xl border-2 border-brand-sand my-auto"
      >
        <div className="mb-4 rounded-2xl overflow-hidden border border-brand-sand shadow-sm bg-stone-100 max-h-36 md:max-h-44">
          <img 
            src="https://lh3.googleusercontent.com/d/1TGOJ9wz6mVLHumy0WGsFI78Zt-Pu3-Uw" 
            alt="Diane Artes Banner" 
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="flex flex-col items-center mb-4 text-center">
          <div className="mb-2">
            <img 
              src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" 
              alt="Precifique Bordado Logo" 
              className="w-48 sm:w-56 md:w-64 h-auto object-contain filter drop-shadow-sm"
              referrerPolicy="no-referrer"
            />
          </div>
          <h1 className="text-2xl md:text-3xl font-serif font-black text-[#5D4037] leading-tight mb-1 uppercase">
            Bem-vinda, Artesã!
          </h1>
          <p className="text-brand-caramel font-bold tracking-widest text-[10px] md:text-xs uppercase mb-3">
            Crie sua conta na Calculadora
          </p>
          
          {step === 'LOGIN' ? (
            <p className="text-brand-muted italic text-xs md:text-sm max-w-xs text-center">
              Comece usando sua conta Google.
            </p>
          ) : (
            <div className="bg-brand-sand/20 p-2.5 rounded-2xl border border-brand-sand w-full">
              <p className="text-[#2E7D32] font-black text-sm uppercase">
                Quase lá, {(tempUser?.displayName || user?.displayName)?.split(' ')[0] || 'Artesã'}!
              </p>
              <p className="text-brand-muted text-xs font-semibold mt-0.5">
                Informe seu WhatsApp com DDD para liberação:
              </p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {step === 'LOGIN' ? (
            <Button 
                onClick={handleGoogleSignup} 
                className="w-full h-14 md:h-16 bg-[#E53935] hover:bg-[#D32F2F] text-white rounded-2xl flex items-center justify-center gap-3 font-black text-lg md:text-xl shadow-lg transition-all active:scale-95 uppercase tracking-wide cursor-pointer"
                disabled={loading}
            >
              {loading ? (
                <Loader2 className="animate-spin" size={24} />
              ) : (
                <div className="bg-white p-1 rounded-full shrink-0">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                </div>
              )}
              {loading ? 'Conectando...' : 'Entrar com Google'}
            </Button>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="whatsapp" className="text-xs font-black uppercase tracking-wider text-[#5D4037] flex items-center gap-1.5 justify-center">
                   <Phone size={14} className="text-[#2E7D32]" /> Seu WhatsApp (com DDD)
                </Label>
                <Input 
                  id="whatsapp"
                  placeholder="(00) 00000-0000" 
                  value={whatsapp}
                  onChange={handleWhatsappChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleFinalizeRegistration();
                    }
                  }}
                  className="sand-input h-14 text-center text-xl font-bold bg-white border-2 border-brand-sand rounded-2xl focus:border-[#2E7D32] transition-all shadow-inner"
                  type="tel"
                  autoFocus
                />
              </div>

              {/* Botão SEMPRE VERDINHO, SEMPRE CLICÁVEL E INSTANTÂNEO */}
              <Button 
                type="button"
                onClick={handleFinalizeRegistration}
                disabled={loading}
                className="w-full h-14 md:h-16 text-lg md:text-xl font-black uppercase tracking-wider rounded-2xl shadow-xl flex items-center justify-center gap-3 transition-all active:scale-95 cursor-pointer bg-[#2E7D32] hover:bg-[#1B5E20] text-white shadow-green-900/30 ring-4 ring-[#2E7D32]/30"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={24} />
                    Salvando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={24} className="shrink-0" />
                    Finalizar Cadastro
                  </>
                )}
              </Button>

              <p className="text-[11px] text-center font-bold text-stone-500">
                {digitsOnly.length >= 10 ? (
                  <span className="text-[#2E7D32] font-black">✓ Número completo! Clique no botão verde acima.</span>
                ) : (
                  <span>Informe seu número com DDD (Ex: 86 99955-0248)</span>
                )}
              </p>
            </div>
          )}

          <div className="pt-2 text-center space-y-1.5 border-t border-brand-sand/40">
            <p className="text-brand-muted font-black text-[10px] uppercase tracking-widest opacity-60">
              Já tem conta?
            </p>
            <button 
              onClick={() => navigate('/login')}
              className="text-[#5D4037] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 mx-auto hover:underline"
            >
              Fazer Login
            </button>
          </div>
        </div>

        <footer className="mt-4 text-center">
          <p className="text-brand-olive font-cursive text-lg">
            Feito por Diane Artes &copy; 2026
          </p>
        </footer>
      </motion.div>
    </div>
  );
}
