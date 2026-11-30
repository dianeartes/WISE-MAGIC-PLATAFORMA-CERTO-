import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Calculator, ArrowLeft } from 'lucide-react';

interface NavigationProps {
  onBack?: () => void;
}

export default function Navigation({ onBack }: NavigationProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { icon: Home, label: 'Início', path: '/' },
    { icon: Calculator, label: 'Calcular', path: '/calculator' },
  ];

  const handleBackToHub = () => {
    if (onBack) {
      onBack();
    } else {
      navigate('/');
    }
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 h-screen bg-white border-r border-brand-sand fixed left-0 top-0 z-30">
        <div className="p-8 border-b border-brand-sand flex flex-col items-center gap-4 text-center">
            <div className="w-24 h-24 rounded-full bg-brand-olive flex items-center justify-center text-white shadow-xl overflow-hidden border-3 border-brand-sand">
                <img src="https://lh3.googleusercontent.com/d/1TGOJ9wz6mVLHumy0WGsFI78Zt-Pu3-Uw" alt="Diane Artes" className="w-full h-full object-cover" />
            </div>
            <div>
                <h1 className="font-serif font-bold text-brand-olive text-lg leading-tight">Precifique<br/>Bordado Pro</h1>
                <p className="text-[10px] uppercase tracking-widest font-black text-brand-caramel mt-1">Diane Artes</p>
            </div>
        </div>

        <nav className="flex-1 p-4 space-y-2 mt-4" translate="no">
          {menuItems.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              translate="no"
              className={`notranslate w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all font-bold uppercase text-sm tracking-wider ${
                location.pathname === item.path
                  ? 'bg-brand-sand text-brand-olive shadow-sm'
                  : 'text-brand-muted hover:bg-brand-sand/30 hover:text-brand-dark'
              }`}
            >
              <item.icon size={20} className="shrink-0" />
              <span className="notranslate" translate="no">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-brand-sand">
          <button
            onClick={handleBackToHub}
            type="button"
            translate="no"
            className="notranslate w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-stone-700 bg-stone-50 hover:bg-stone-100 border border-stone-200 font-bold uppercase text-xs tracking-wider transition-all shadow-xs cursor-pointer"
            title="Voltar para a tela principal do WiseMagic"
          >
            <ArrowLeft size={18} className="shrink-0 text-brand-olive" />
            <span className="notranslate truncate" translate="no">Voltar ao WiseMagic</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav translate="no" className="notranslate lg:hidden fixed bottom-0 left-0 right-0 h-20 bg-white border-t border-brand-sand flex items-center justify-around px-2 pb-2 z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
        {menuItems.map((item) => (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            translate="no"
            className={`notranslate flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${
              location.pathname === item.path
                ? 'text-brand-olive font-black'
                : 'text-brand-muted'
            }`}
          >
            <div className={`p-2 rounded-2xl transition-all ${location.pathname === item.path ? 'bg-brand-sand text-brand-olive' : ''}`}>
                <item.icon size={22} />
            </div>
            <span className="notranslate text-[10px] uppercase font-bold tracking-tight" translate="no">{item.label}</span>
          </button>
        ))}
        <button
            onClick={handleBackToHub}
            type="button"
            translate="no"
            className="notranslate flex flex-col items-center gap-1 p-2 text-stone-700"
            title="Voltar ao WiseMagic"
        >
            <div className="p-2 rounded-2xl bg-stone-100">
                <ArrowLeft size={22} className="text-brand-olive" />
            </div>
            <span className="notranslate text-[10px] uppercase font-bold tracking-tight" translate="no">Voltar</span>
        </button>
      </nav>
    </>
  );
}

