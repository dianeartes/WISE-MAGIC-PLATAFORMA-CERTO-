import { Toaster } from "@/components/precifique/components/ui/toaster";
import { Toaster as Sonner } from "@/components/precifique/components/ui/sonner";
import { TooltipProvider } from "@/components/precifique/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Materiais from "./pages/Materiais";
import Produtos from "./pages/Produtos";
import Clientes from "./pages/Clientes";
import Orcamentos from "./pages/Orcamentos";
import Vendas from "./pages/Vendas";
import Relatorios from "./pages/Relatorios";
import Configuracoes from "./pages/Configuracoes";
import Calculadora from "./pages/Calculadora";
import CalculadoraMaterial from "./pages/CalculadoraMaterial";
import Ajuda from "./pages/Ajuda";

import { setPrecifiqUser } from "./integrations/supabase/client";
import { PRECIFIQ_IMPORT_KEY } from "./lib/importarDoCostura";
import "./index.css";

const queryClient = new QueryClient();

export interface PrecifiqueArtesAppProps {
  onClose?: () => void;
  /** E-mail da conta logada na WiseMagic: os cálculos, materiais e gastos
   * ficam separados por conta. Sem ele, usa os dados da dona (como antes). */
  userEmail?: string;
}

export function PrecifiqueArtesApp({ onClose, userEmail }: PrecifiqueArtesAppProps) {
  // Define de quem são os dados antes das telas carregarem (o cliente
  // local lê as tabelas do navegador por conta).
  setPrecifiqUser(userEmail);
  // Se o Magic Costura mandou materiais, o Precifiq já abre na tela de
  // Produtos, onde a entrega vira um produto com os materiais.
  const temImportacaoPendente = (() => {
    try {
      return window.localStorage.getItem(PRECIFIQ_IMPORT_KEY) !== null;
    } catch {
      return false;
    }
  })();
  return (
    <div className="precifique-artes-app min-h-screen bg-[#f5f7f5] text-[#1e3836] antialiased selection:bg-[#d96b27]/20">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <MemoryRouter initialEntries={[temImportacaoPendente ? "/produtos" : "/dashboard"]}>
            <Layout onClose={onClose}>
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/materiais" element={<Materiais />} />
                <Route path="/produtos" element={<Produtos />} />
                <Route path="/clientes" element={<Clientes />} />
                <Route path="/orcamentos" element={<Orcamentos />} />
                <Route path="/vendas" element={<Vendas />} />
                <Route path="/relatorios" element={<Relatorios />} />
                <Route path="/configuracoes" element={<Configuracoes />} />
                <Route path="/calculadora" element={<Calculadora />} />
                <Route path="/calculadora-material" element={<CalculadoraMaterial />} />
                <Route path="/ajuda" element={<Ajuda />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Layout>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </div>
  );
}

export default PrecifiqueArtesApp;
