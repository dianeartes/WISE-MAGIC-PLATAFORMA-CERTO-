import React, { useState, useEffect, useMemo } from 'react';
import { Search, Sparkles, FolderArchive, ArrowLeft, RefreshCw, AlertCircle } from 'lucide-react';
import { listarProjetos, listarCategorias, Projeto, Categoria } from './supabaseClient';
import { ProjectCard } from './ProjectCard';
import { ProjectDetailModal } from './ProjectDetailModal';

export function BibliotecaPremiumApp({ onBack }: { onBack?: () => void }) {
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [busca, setBusca] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState('Todos');
  const [projetoSelecionado, setProjetoSelecionado] = useState<Projeto | null>(null);

  const carregarDados = async () => {
    setLoading(true);
    setError(null);
    try {
      const [projs, cats] = await Promise.all([listarProjetos(), listarCategorias()]);
      setProjetos(projs);
      setCategorias(cats);
    } catch (err: any) {
      console.error('Erro ao carregar dados da biblioteca:', err);
      setError('Não foi possível conectar à base de dados no momento.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const categoriasDisponiveis = useMemo(() => {
    return ['Todos', ...categorias.map((c) => c.nome)];
  }, [categorias]);

  const projetosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return projetos.filter((p) => {
      const naCategoria = categoriaAtiva === 'Todos' || p.categoria === categoriaAtiva;
      const naBusca =
        !termo ||
        `${p.nome} ${p.categoria} ${p.descricao || ''}`.toLowerCase().includes(termo);
      return naCategoria && naBusca;
    });
  }, [projetos, busca, categoriaAtiva]);

  return (
    <div className="min-h-screen bg-[#100420] text-white flex flex-col font-sans selection:bg-pink-500 selection:text-white">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-[#140628]/95 backdrop-blur-xl border-b border-purple-500/25 px-4 sm:px-8 py-4">
        <div className="mx-auto flex max-w-7xl flex-col md:flex-row items-center justify-between gap-4">
          {/* Logo & Navigation */}
          <div className="flex items-center gap-4 w-full md:w-auto justify-between">
            <div className="flex items-center gap-3">
              {onBack && (
                <button
                  onClick={onBack}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs lg:text-sm uppercase tracking-wider border border-white/15 transition-all cursor-pointer mr-1"
                >
                  <ArrowLeft className="size-4" />
                  <span className="hidden sm:inline">Voltar</span>
                </button>
              )}
              <div className="size-11 rounded-2xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] flex items-center justify-center shadow-[0_0_20px_rgba(236,72,153,0.5)] shrink-0">
                <Sparkles className="size-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl lg:text-2xl font-black tracking-tight leading-tight">
                  Biblioteca <span className="bg-gradient-to-r from-[#a855f7] to-[#ec4899] bg-clip-text text-transparent">Premium</span>
                </h1>
                <p className="text-[11px] lg:text-sm text-zinc-400 font-medium">
                  Moldes, artes, fotos para divulgação e vídeos
                </p>
              </div>
            </div>

            <button
              onClick={carregarDados}
              title="Recarregar projetos"
              className="size-9 rounded-xl bg-purple-900/40 hover:bg-purple-800/60 border border-purple-500/30 flex items-center justify-center text-zinc-300 hover:text-white transition-all md:hidden"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative w-full md:max-w-md">
            <div className="rounded-full p-[1.5px] bg-gradient-to-r from-purple-500 to-pink-500 shadow-[0_0_15px_rgba(168,85,247,0.3)]">
              <div className="relative rounded-full bg-[#120726]">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-purple-400" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por nome, categoria ou tema..."
                  className="h-11 w-full rounded-full bg-transparent pl-11 pr-5 text-xs sm:text-sm lg:text-base text-white placeholder:text-zinc-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Desktop Refresh Button */}
          <button
            onClick={carregarDados}
            title="Recarregar projetos"
            className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-950/60 hover:bg-purple-900 border border-purple-500/40 text-xs lg:text-sm font-semibold text-zinc-300 hover:text-white transition-all cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col">
        {/* Hero Section */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1d0b38] via-[#290d45] to-[#1a0733] border-2 border-purple-500/35 p-6 sm:p-10 text-center shadow-[0_10px_40px_rgba(168,85,247,0.25)] mb-8">
          <div className="relative z-10 max-w-3xl lg:max-w-4xl mx-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-900/60 border border-purple-400/40 text-[11px] font-bold uppercase tracking-widest text-pink-300 mb-3">
              <Sparkles className="size-3.5 text-pink-400" /> Vitrine Digital Oficial
            </span>
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-tight">
              Tudo o que você precisa <br className="hidden sm:inline" />
              <span className="bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#ec4899] bg-clip-text text-transparent">
                em um só lugar
              </span>
            </h2>
            <p className="mt-3 text-xs sm:text-base lg:text-lg text-purple-200/80 leading-relaxed max-w-2xl lg:max-w-3xl mx-auto">
              Moldes em tamanho real, artes prontas para sublimação, fotos de alta qualidade para suas redes sociais e vídeos passo a passo para você costurar e vender.
            </p>
          </div>
        </div>

        {/* Categories Bar */}
        <div className="mb-8 overflow-x-auto pb-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-max">
            {categoriasDisponiveis.map((cat) => {
              const ativo = categoriaAtiva === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setCategoriaAtiva(cat)}
                  className={`px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm lg:text-base font-bold tracking-wide transition-all cursor-pointer ${
                    ativo
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white shadow-[0_0_18px_rgba(236,72,153,0.5)] scale-105'
                      : 'bg-[#180c2e] hover:bg-[#231242] text-zinc-300 hover:text-white border border-purple-500/30'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Area */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 gap-4">
            <div className="size-12 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
            <p className="text-sm lg:text-base font-bold text-purple-300 animate-pulse">
              Carregando os arquivos da Biblioteca Premium...
            </p>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="size-14 rounded-2xl bg-red-950/50 border border-red-500/40 text-red-400 flex items-center justify-center mb-4">
              <AlertCircle className="size-7" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Erro de Carregamento</h3>
            <p className="text-sm text-zinc-400 max-w-md mb-6 lg:text-base">{error}</p>
            <button
              onClick={carregarDados}
              className="px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-bold text-xs uppercase tracking-wider transition-all lg:text-sm"
            >
              Tentar Novamente
            </button>
          </div>
        ) : projetosFiltrados.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl bg-[#140a24]/60 border border-purple-500/20">
            <div className="size-14 rounded-2xl bg-purple-950/60 border border-purple-500/30 text-purple-400 flex items-center justify-center mb-4">
              <FolderArchive className="size-7" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Nenhum projeto encontrado</h3>
            <p className="text-sm text-zinc-400 max-w-md lg:text-base">
              Não encontramos projetos com o filtro selecionado. Tente mudar a categoria ou limpar a busca.
            </p>
            {(busca || categoriaAtiva !== 'Todos') && (
              <button
                onClick={() => {
                  setBusca('');
                  setCategoriaAtiva('Todos');
                }}
                className="mt-5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-pink-300 font-bold text-xs transition-all lg:text-sm"
              >
                Limpar filtros de busca
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {projetosFiltrados.map((projeto) => (
              <ProjectCard
                key={projeto.id}
                projeto={projeto}
                onSelect={(proj) => setProjetoSelecionado(proj)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Project Details Modal */}
      <ProjectDetailModal
        projeto={projetoSelecionado}
        onClose={() => setProjetoSelecionado(null)}
      />
    </div>
  );
}

export default BibliotecaPremiumApp;
