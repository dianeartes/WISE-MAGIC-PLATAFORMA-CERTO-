import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Calculator, HelpCircle, LayoutDashboard, Package, Box, Users, FileText, ShoppingCart, BarChart3, Settings } from "lucide-react";
import { Button } from "@/components/precifique/components/ui/button";
import { cn } from "@/components/precifique/lib/utils";
import logo from "@/components/precifique/assets/logo.png";

const navItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, color: "text-blue-500" },
  { label: "Configurações", path: "/configuracoes", icon: Settings, color: "text-slate-500" },
  { label: "Clientes", path: "/clientes", icon: Users, color: "text-green-500" },
  { label: "Orçamentos", path: "/orcamentos", icon: FileText, color: "text-cyan-500" },
  { label: "Materiais", path: "/materiais", icon: Package, color: "text-amber-600" },
  { label: "Produtos", path: "/produtos", icon: Box, color: "text-purple-500" },
  { label: "Vendas", path: "/vendas", icon: ShoppingCart, color: "text-rose-500" },
  { label: "Relatórios", path: "/relatorios", icon: BarChart3, color: "text-indigo-500" },
];

const specialItems = [
  { label: "Calc. Preços", path: "/calculadora", icon: Calculator, color: "text-emerald-500" },
  { label: "Calc. Material", path: "/calculadora-material", icon: Calculator, color: "text-orange-500" },
  { label: "Ajuda", path: "/ajuda", icon: HelpCircle, color: "text-sky-500" },
];

export interface HeaderProps {
  onClose?: () => void;
}

export function Header({ onClose }: HeaderProps) {
  const location = useLocation();

  return (
    <header className="w-full px-3 sm:px-6 md:px-10 py-4 md:py-6 bg-[#f5f7f5]">
      <div className="max-w-[1700px] lg:max-w-[2200px] w-full mx-auto">
        {/* Top section with logo and Voltar ao WiseMagic */}
        <div className="flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-3 md:gap-4">
            <img src={logo} alt="Precifiq Artes" className="h-14 w-14 md:h-20 md:w-20 object-contain" />
            <div>
              <h1 className="text-xl md:text-4xl font-bold tracking-tight">
                <span className="text-[#1e3836]">Precifiq</span>{" "}
                <span className="text-[#d96b27]">Artes</span>
              </h1>
              <p className="text-xs md:text-base text-[#607d7b] hidden sm:block">
                Sua ferramenta para sublimação e costura criativa
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-2 bg-[#d96b27] hover:bg-[#c65d1d] text-white font-bold text-xs sm:text-base px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl transition-all shadow-md cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                title="Voltar ao WiseMagic"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>Voltar ao WiseMagic</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation - Hidden on mobile (MobileNav handles it) */}
        <nav className="hidden md:flex flex-wrap gap-2.5 justify-center mt-6">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path}>
                <button
                  type="button"
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 text-sm md:text-base font-semibold rounded-xl text-white transition-all shadow-sm cursor-pointer",
                    isActive
                      ? "bg-[#be5a1b] shadow-md ring-2 ring-[#d96b27] ring-offset-2 ring-offset-[#f5f7f5]"
                      : "bg-[#d96b27] hover:bg-[#c65d1d]",
                  )}
                >
                  <span>{item.label}</span>
                  <item.icon className="h-4 w-4 md:h-5 md:w-5 text-white/90" />
                </button>
              </Link>
            );
          })}
        </nav>

        {/* Special items - Hidden on mobile */}
        <div className="hidden md:flex gap-2.5 justify-center mt-3">
          {specialItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path}>
                <button
                  type="button"
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 text-sm md:text-base font-semibold rounded-xl text-white transition-all shadow-sm cursor-pointer",
                    isActive
                      ? "bg-[#be5a1b] shadow-md ring-2 ring-[#d96b27] ring-offset-2 ring-offset-[#f5f7f5]"
                      : "bg-[#d96b27] hover:bg-[#c65d1d]",
                  )}
                >
                  <span>{item.label}</span>
                  <item.icon className="h-4 w-4 md:h-5 md:w-5 text-white/90" />
                </button>
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
