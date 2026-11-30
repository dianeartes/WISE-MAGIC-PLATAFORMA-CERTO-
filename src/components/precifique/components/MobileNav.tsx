import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, Package, Box, Users, FileText, ShoppingCart, Menu } from "lucide-react";
import { cn } from "@/components/precifique/lib/utils";
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/precifique/components/ui/sheet";
import { Button } from "@/components/precifique/components/ui/button";

const mainNavItems = [
  { label: "Home", path: "/dashboard", icon: LayoutDashboard },
  { label: "Materiais", path: "/materiais", icon: Package },
  { label: "Produtos", path: "/produtos", icon: Box },
  { label: "Clientes", path: "/clientes", icon: Users },
  { label: "Mais", path: "menu", icon: Menu },
];

const moreNavItems = [
  { label: "Orçamentos", path: "/orcamentos", icon: FileText },
  { label: "Vendas", path: "/vendas", icon: ShoppingCart },
  { label: "Relatórios", path: "/relatorios" },
  { label: "Configurações", path: "/configuracoes" },
  { label: "Calculadora de Preços", path: "/calculadora" },
  { label: "Calculadora de Material", path: "/calculadora-material" },
  { label: "Ajuda", path: "/ajuda" },
];

export function MobileNav() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t border-border z-40 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-16">
        {mainNavItems.map((item) => {
          if (item.path === "menu") {
            return (
              <Sheet key="menu" open={isOpen} onOpenChange={setIsOpen}>
                <SheetTrigger asChild>
                  <button className="flex flex-col items-center justify-center min-w-[64px] min-h-[44px] px-2 py-1 text-muted-foreground active:scale-95 transition-transform">
                    <item.icon className="h-5 w-5" />
                    <span className="text-[10px] mt-1">{item.label}</span>
                  </button>
                </SheetTrigger>
                <SheetContent side="bottom" className="h-auto max-h-[70vh]">
                  <div className="grid grid-cols-2 gap-3 py-4">
                    {moreNavItems.map((navItem) => (
                      <Link
                        key={navItem.path}
                        to={navItem.path}
                        onClick={() => setIsOpen(false)}
                      >
                        <Button
                          variant={location.pathname === navItem.path ? "default" : "outline"}
                          className="w-full justify-start min-h-[44px]"
                        >
                          {navItem.label}
                        </Button>
                      </Link>
                    ))}
                  </div>
                </SheetContent>
              </Sheet>
            );
          }

          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center justify-center min-w-[64px] min-h-[44px] px-2 py-1 transition-all active:scale-95",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <item.icon className={cn("h-5 w-5", isActive && "text-primary")} />
              <span className={cn("text-[10px] mt-1", isActive && "font-semibold")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
