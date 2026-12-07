import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, User, LogOut, X, Sparkles, ShieldCheck, Heart, Crown } from 'lucide-react';
import { triggerMagicSparkles } from '../utils/sparkles.ts';
import { statusLabel, useAuth } from '../auth/AuthContext.tsx';

interface HeaderProps {
  onToggleMobile: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobile }) => {
  const [showClientModal, setShowClientModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  // Conta de verdade (login): nada aqui é fixo. Sem sessão (vitrine pública),
  // o modal convida a entrar na plataforma.
  const { user, logout } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? '';
  const initials = user
    ? user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]!.toUpperCase())
        .join('')
    : 'WM';
  const periodEnd = user?.subscription.currentPeriodEnd
    ? new Date(user.subscription.currentPeriodEnd).toLocaleDateString('pt-BR')
    : null;

  return (
    <>
      <header className="w-full flex items-center justify-between px-3 sm:px-8 pt-3 sm:pt-4 pb-2.5 sm:pb-3 z-30 select-none">
        {/* Mobile Left: Menu Toggle + WiseMagic Brand */}
        <div className="flex items-center gap-2 sm:gap-3 lg:hidden">
          <button
            onClick={onToggleMobile}
            aria-label="Abrir menu lateral"
            className="p-2 rounded-xl bg-purple-950/70 border border-purple-800 text-purple-200 hover:text-white cursor-pointer active:scale-95 transition-transform"
          >
            <Menu className="w-5 h-5" />
          </button>

          <img
            src="/images/wisemagic_logo.png"
            alt="WiseMagic"
            className="h-7 sm:h-8 w-auto object-contain drop-shadow-[0_2px_10px_rgba(247,37,133,0.45)]"
          />
        </div>

        {/* Spacer on Desktop */}
        <div className="hidden lg:block" />

        {/* Top-Right "Admin | Cliente | Sair" */}
        <div className="flex items-center gap-2 sm:gap-3 text-sm sm:text-lg font-bold tracking-wide ml-auto">
          {/* Admin CMS: só a dona vê o botão. Cliente nem vê que existe. */}
          {user?.role === "owner" && (
            <>
              <button
                onClick={(e) => {
                  triggerMagicSparkles(e);
                  window.dispatchEvent(new Event('wisemagic_open_admin'));
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-[0_0_15px_rgba(236,72,153,0.6)] hover:scale-105 transition-all cursor-pointer border border-pink-400/50"
                title="Painel do Administrador (Conteúdos e Arquivos)"
              >
                <Crown className="w-4 h-4 text-amber-300 animate-pulse" />
                <span className="hidden sm:inline">Admin CMS</span>
                <span className="sm:hidden">Admin</span>
              </button>

              <span className="text-purple-400/50 font-normal select-none">|</span>
            </>
          )}
          <button
            onClick={(e) => {
              triggerMagicSparkles(e);
              setShowClientModal(true);
            }}
            className="text-gray-200 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.7)]"
            title="Conta do Cliente"
          >
            <span>{firstName || 'Cliente'}</span>
          </button>

          <span className="text-purple-400/50 font-normal select-none">|</span>

          <button
            onClick={(e) => {
              triggerMagicSparkles(e);
              setShowLogoutModal(true);
            }}
            className="text-pink-400 hover:text-pink-300 transition-colors cursor-pointer flex items-center gap-1 hover:drop-shadow-[0_0_8px_rgba(244,63,134,0.8)]"
            title="Sair da Plataforma"
          >
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Cliente Modal */}
      <AnimatePresence>
        {showClientModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md rounded-3xl bg-[#17092e] border border-purple-500/40 p-6 shadow-[0_0_40px_rgba(236,72,153,0.3)] text-white"
            >
              <button
                onClick={() => setShowClientModal(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3.5 mb-5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-white text-xl font-black shadow-lg">
                  {initials}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white">{user?.name ?? 'Visitante'}</h3>
                    {user?.role === 'owner' && <Crown className="w-4 h-4 text-amber-400" />}
                  </div>
                  <p className="text-xs text-purple-300">{user?.email ?? 'Sem sessão — vitrine pública'}</p>
                  <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30">
                    {user
                      ? user.role === 'owner'
                        ? 'Dono da plataforma'
                        : 'Assinante'
                      : 'Visitante'}
                  </span>
                </div>
              </div>

              {user ? (
                <div className="space-y-2.5 my-4">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-purple-950/50 border border-purple-800/40 text-xs">
                    <span className="text-purple-200">Plano</span>
                    <span className="font-bold text-pink-400">
                      {user.subscription.plan} • R$ {user.subscription.priceBRL.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-purple-950/50 border border-purple-800/40 text-xs">
                    <span className="text-purple-200">Status da Conta</span>
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {statusLabel(user.subscription.status)}
                      {periodEnd ? ` até ${periodEnd}` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="my-4 text-sm text-purple-200 leading-relaxed">
                  Você está vendo a vitrine pública da loja. Entre com sua
                  conta para usar todas as ferramentas da plataforma.
                </p>
              )}

              <button
                onClick={() => {
                  setShowClientModal(false);
                  if (user) {
                    window.dispatchEvent(new Event('wisemagic_open_account'));
                  } else {
                    window.location.href = '/';
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold text-xs uppercase tracking-wider hover:opacity-95 shadow-md cursor-pointer mt-2"
              >
                {user ? 'Minha conta' : 'Entrar / Criar conta'}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Logout Modal */}
      <AnimatePresence>
        {showLogoutModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-sm rounded-3xl bg-[#17092e] border border-pink-500/40 p-6 shadow-[0_0_40px_rgba(244,63,94,0.4)] text-white text-center"
            >
              <div className="w-12 h-12 rounded-full bg-pink-500/20 text-pink-400 border border-pink-500/40 mx-auto flex items-center justify-center mb-3">
                <LogOut className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Deseja sair?</h3>
              <p className="text-xs text-purple-200 mb-5 leading-relaxed">
                Suas criações recentes no ateliê estão salvas com segurança na sua nuvem.
              </p>

              <div className="flex gap-2">
                <button
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
                >
                  Continuar Criando ✨
                </button>
                <button
                  onClick={() => {
                    setShowLogoutModal(false);
                    triggerMagicSparkles();
                    // Encerra a sessão de verdade no servidor e volta para a
                    // tela de login (o portão do App mostra o LoginScreen).
                    logout();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-red-500 text-white text-xs font-bold shadow cursor-pointer"
                >
                  Sair
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
