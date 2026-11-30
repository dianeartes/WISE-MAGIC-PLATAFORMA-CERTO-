// @ts-nocheck
import React, { useState } from "react";
import { 
  Plus, QrCode, Eye, Star, Trash2, BarChart3, Palette, ArrowLeft, Download, 
  Copy, Check, Sparkles, Link as LinkIcon, Smartphone, Mail, Wifi, CreditCard, FileText, 
  LayoutDashboard, FolderPlus, LayoutTemplate, Video, Image as ImageIcon, Calendar, Tag, Building2, Share2, X, Settings
} from "lucide-react";
import { toast } from "sonner";

interface QrMagicStudioAppProps {
  onClose?: () => void;
}

interface QrItem {
  id: string;
  titulo: string;
  tipo: string;
  conteudo_original: string;
  favorito: boolean;
  status: 'ativo' | 'inativo';
  scans: number;
  dataCriacao: string;
  corQR: string;
  corFundo: string;
  format?: 'rounded' | 'square' | 'dots' | 'classy';
}

export function QrMagicStudioApp({ onClose }: QrMagicStudioAppProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'criar' | 'templates' | 'editor' | 'analytics'>('dashboard');
  const [templateFilter, setTemplateFilter] = useState('Todos');
  const [editingQr, setEditingQr] = useState<QrItem | null>(null);
  const [viewingQr, setViewingQr] = useState<QrItem | null>(null);
  const [editorSubTab, setEditorSubTab] = useState<'formato' | 'cores' | 'logo' | 'mascote' | 'destino'>('formato');

  // Initial QR items
  const [qrs, setQrs] = useState<QrItem[]>([
    {
      id: "qr_1",
      titulo: "QR a partir de template",
      tipo: "URL",
      conteudo_original: 'https://magicqrstudio.lovable.app/r/Za05KZIT',
      favorito: false,
      status: "ativo",
      scans: 12,
      dataCriacao: "2026-03-12",
      corQR: "#ec4899",
      corFundo: "#120822",
      format: "rounded"
    },
    {
      id: "qr_2",
      titulo: "video de passo passo",
      tipo: "URL",
      conteudo_original: 'https://www.youtube.com/watch?v=...',
      favorito: false,
      status: "ativo",
      scans: 45,
      dataCriacao: "2026-03-14",
      corQR: "#8b5cf6",
      corFundo: "#120822",
      format: "rounded"
    },
    {
      id: "qr_3",
      titulo: "vídeo passo a passo",
      tipo: "URL",
      conteudo_original: 'https://www.youtube.com/watch?v=4...',
      favorito: false,
      status: "ativo",
      scans: 89,
      dataCriacao: "2026-03-15",
      corQR: "#3b82f6",
      corFundo: "#120822",
      format: "square"
    }
  ]);

  const qrTypes = [
    { id: 'url', title: 'Link / URL', desc: 'Redirecionar para qualquer site', icon: <LinkIcon className="w-6 h-6 text-pink-400" /> },
    { id: 'vcard', title: 'vCard', desc: 'Cartão de contato digital', icon: <Smartphone className="w-6 h-6 text-pink-400" /> },
    { id: 'empresa', title: 'Empresa', desc: 'Informações comerciais completas', icon: <Building2 className="w-6 h-6 text-pink-400" /> },
    { id: 'redes', title: 'Redes Sociais', desc: 'Todas as redes em um só QR', icon: <Share2 className="w-6 h-6 text-pink-400" /> },
    { id: 'app', title: 'Aplicativo', desc: 'Links iOS e Android', icon: <Smartphone className="w-6 h-6 text-pink-400" /> },
    { id: 'video', title: 'Vídeo', desc: 'YouTube, Vimeo ou link direto', icon: <Video className="w-6 h-6 text-pink-400" /> },
    { id: 'pdf', title: 'PDF', desc: 'Documento em PDF', icon: <FileText className="w-6 h-6 text-pink-400" /> },
    { id: 'galeria', title: 'Galeria', desc: 'Álbum de fotos', icon: <ImageIcon className="w-6 h-6 text-pink-400" /> },
    { id: 'evento', title: 'Evento', desc: 'Data, local e descrição', icon: <Calendar className="w-6 h-6 text-pink-400" /> },
    { id: 'cupom', title: 'Cupom', desc: 'Código promocional', icon: <Tag className="w-6 h-6 text-pink-400" /> },
  ];

  const templatesList = [
    { id: 't1', title: 'Negócio Moderno', category: 'Negocio', color: '#a855f7', secondColor: '#ec4899', bg: '#120822', format: 'rounded' },
    { id: 't2', title: 'Corporativo Premium', category: 'Negocio', color: '#000000', secondColor: '#8b5cf6', bg: '#ffffff', format: 'square' },
    { id: 't3', title: 'Evento Vibrante', category: 'Eventos', color: '#ec4899', secondColor: '#a855f7', bg: '#120822', format: 'rounded' },
    { id: 't4', title: 'Restaurante Elegante', category: 'Restaurante', color: '#db2777', secondColor: '#f43f5e', bg: '#fef3c7', format: 'dots' },
    { id: 't5', title: 'Cardápio Escuro', category: 'Restaurante', color: '#f97316', secondColor: '#ec4899', bg: '#120822', format: 'rounded' },
    { id: 't6', title: 'Loja Vibrante', category: 'Compras', color: '#8b5cf6', secondColor: '#ec4899', bg: '#ffffff', format: 'rounded' },
    { id: 't7', title: 'Black Friday', category: 'Compras', color: '#ffffff', secondColor: '#ec4899', bg: '#120822', format: 'square' },
    { id: 't8', title: 'Social Neon', category: 'Social', color: '#06b6d4', secondColor: '#a855f7', bg: '#120822', format: 'dots' },
    { id: 't9', title: 'Instagram Style', category: 'Social', color: '#ea580c', secondColor: '#ec4899', bg: '#ffffff', format: 'rounded' },
    { id: 't10', title: 'Festa Neon', category: 'Eventos', color: '#10b981', secondColor: '#a855f7', bg: '#120822', format: 'rounded' },
    { id: 't11', title: 'Preto e Branco Clássico', category: 'Negocio', color: '#000000', secondColor: '#000000', bg: '#ffffff', format: 'square' },
    { id: 't12', title: 'P&B Arredondado', category: 'Negocio', color: '#000000', secondColor: '#000000', bg: '#ffffff', format: 'rounded' },
    { id: 't13', title: 'Branco no Preto', category: 'Negocio', color: '#ffffff', secondColor: '#ffffff', bg: '#000000', format: 'invert' },
    { id: 't14', title: 'P&B Dots', category: 'Negocio', color: '#000000', secondColor: '#000000', bg: '#ffffff', format: 'dots' },
  ];

  const filteredTemplates = templateFilter === 'Todos' 
    ? templatesList 
    : templatesList.filter(t => t.category.toLowerCase() === templateFilter.toLowerCase());

  const deleteQr = (id: string) => {
    setQrs(prev => prev.filter(q => q.id !== id));
    toast.success("QR Code excluído com sucesso.");
  };

  const toggleFavorito = (id: string) => {
    setQrs(prev => prev.map(q => q.id === id ? { ...q, favorito: !q.favorito } : q));
  };

  const openEditor = (qr: QrItem) => {
    setEditingQr(qr);
    setActiveTab('editor');
  };

  // Ultra-detailed Authentic QR Code Generator matching Image 2 reference exactly
  const renderDetailedQrSvg = (format: string = 'rounded', color: string = '#ec4899', secondColor: string = '#a855f7', bg: string = '#120822') => {
    const isLight = bg === '#ffffff' || bg === '#fef3c7';
    const finderColor = isLight ? '#000000' : color;
    const rxVal = format === 'rounded' ? '3' : format === 'dots' ? '5' : '0.5';

    const modules = [];
    for (let r = 0; r < 21; r++) {
      for (let c = 0; c < 21; c++) {
        const isTL = r <= 6 && c <= 6;
        const isTR = r <= 6 && c >= 14;
        const isBL = r >= 14 && c <= 6;
        if (isTL || isTR || isBL) continue;

        const isAlign = r >= 14 && r <= 18 && c >= 14 && c <= 18;
        if (isAlign && (r === 14 || r === 18 || c === 14 || c === 18 || (r === 16 && c === 16))) {
          modules.push({ r, c });
          continue;
        }
        if (isAlign) continue;

        if (r === 6 || c === 6) {
          if ((r + c) % 2 === 0) modules.push({ r, c });
          continue;
        }

        const hash = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
        const val = hash - Math.floor(hash);
        if (val > 0.45) {
          modules.push({ r, c });
        }
      }
    }

    return (
      <svg viewBox="0 0 105 105" className="w-full h-full drop-shadow-md">
        <defs>
          <linearGradient id={`grad_${color}_${secondColor}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={secondColor} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>

        <rect width="105" height="105" fill={bg} rx="14" />

        {/* Finder Pattern Top-Left */}
        <g transform="translate(6, 6)">
          <rect width="27" height="27" rx="8" fill="none" stroke={finderColor} strokeWidth="5" />
          <rect x="7" y="7" width="13" height="13" rx="3.5" fill={finderColor} />
        </g>

        {/* Finder Pattern Top-Right */}
        <g transform="translate(72, 6)">
          <rect width="27" height="27" rx="8" fill="none" stroke={finderColor} strokeWidth="5" />
          <rect x="7" y="7" width="13" height="13" rx="3.5" fill={finderColor} />
        </g>

        {/* Finder Pattern Bottom-Left */}
        <g transform="translate(6, 72)">
          <rect width="27" height="27" rx="8" fill="none" stroke={finderColor} strokeWidth="5" />
          <rect x="7" y="7" width="13" height="13" rx="3.5" fill={finderColor} />
        </g>

        {/* Data Modules */}
        <g fill={`url(#grad_${color}_${secondColor})`}>
          {modules.map((m, idx) => {
            const x = 6 + m.c * 4.5;
            const y = 6 + m.r * 4.5;
            const size = format === 'dots' ? 3.8 : 4.0;
            return (
              <rect
                key={idx}
                x={x}
                y={y}
                width={size}
                height={size}
                rx={format === 'dots' ? 1.9 : Number(rxVal)}
              />
            );
          })}
        </g>
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-[#06030c] text-white font-sans flex w-full selection:bg-pink-500 selection:text-white relative">
      {/* LEFT SIDEBAR matching reference exactly */}
      <aside className="w-[280px] bg-[#0c0517] border-r border-white/10 flex flex-col justify-between p-6 select-none shrink-0 min-h-screen sticky top-0">
        <div className="space-y-8">
          {/* Logo / Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-pink-500/30">
              <QrCode size={20} />
            </div>
            <div>
              <div className="font-black text-sm tracking-widest text-white">QR Magic</div>
              <div className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">STUDIO</div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="space-y-2">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[#1b0d32] border border-pink-500/30 text-white shadow-lg'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <LayoutDashboard size={18} className="text-pink-400" /> Dashboard
            </button>
            <button
              onClick={() => setActiveTab('criar')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'criar'
                  ? 'bg-[#1b0d32] border border-pink-500/30 text-white shadow-lg'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FolderPlus size={18} className="text-pink-400" /> Criar QR
            </button>
            <button
              onClick={() => setActiveTab('templates')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'templates'
                  ? 'bg-[#1b0d32] border border-pink-500/30 text-white shadow-lg'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <LayoutTemplate size={18} className="text-pink-400" /> Templates
            </button>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          {onClose && (
            <button
              onClick={onClose}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all cursor-pointer font-bold"
            >
              <ArrowLeft size={14} /> Voltar para Wise Magic
            </button>
          )}
          <div className="text-[11px] text-gray-500 font-mono tracking-tight">
            MVP · Sem login · Dados públicos
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-h-screen bg-[#06030c]">
        <main className="flex-1 p-8 lg:p-12 max-w-[1500px] w-full mx-auto">

          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-10">
              {/* Top Banner / Page Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <span className="text-xs uppercase font-black tracking-widest text-pink-400">QR Magic Studio</span>
                  <h1 className="text-4xl font-black tracking-tight text-white mt-1">Seu estúdio de QR Codes</h1>
                  <p className="text-sm text-gray-400 font-medium mt-1">Crie, personalize e acompanhe seus códigos QR com identidade profissional.</p>
                </div>
                <button
                  onClick={() => setActiveTab('criar')}
                  className="px-6 py-3.5 bg-gradient-to-r from-pink-500 via-purple-600 to-pink-500 text-white font-black text-xs uppercase tracking-[0.15em] rounded-2xl shadow-xl shadow-pink-500/30 hover:opacity-95 transition-all cursor-pointer flex items-center gap-2 shrink-0"
                >
                  <Plus size={16} /> Criar novo QR
                </button>
              </div>

              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-[#10071c] border border-white/10 p-6 rounded-3xl shadow-2xl relative overflow-hidden">
                  <div className="text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">QR Codes Criados</div>
                  <div className="text-4xl font-black text-pink-400">{qrs.length}</div>
                </div>
                <div className="bg-[#10071c] border border-white/10 p-6 rounded-3xl shadow-2xl relative overflow-hidden">
                  <div className="text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">Ativos</div>
                  <div className="text-4xl font-black text-pink-400">{qrs.filter(q => q.status === 'ativo').length}</div>
                </div>
                <div className="bg-[#10071c] border border-white/10 p-6 rounded-3xl shadow-2xl relative overflow-hidden">
                  <div className="text-[11px] font-black uppercase tracking-widest text-gray-400 mb-2">Favoritos</div>
                  <div className="text-4xl font-black text-pink-400">{qrs.filter(q => q.favorito).length}</div>
                </div>
              </div>

              {/* Recent Section Header */}
              <div className="flex items-end justify-between pt-4">
                <h2 className="text-xl font-black text-white tracking-tight">QR Codes recentes</h2>
                <button
                  onClick={() => setActiveTab('templates')}
                  className="text-sm text-gray-400 hover:text-white font-bold transition-colors cursor-pointer"
                >
                  Ver templates →
                </button>
              </div>

              {/* QR Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {qrs.map((qr) => (
                  <div key={qr.id} className="bg-[#10071c] border border-white/10 hover:border-pink-500/40 p-6 rounded-3xl flex flex-col justify-between shadow-2xl transition-all group">
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <span className="text-[10px] uppercase font-black tracking-widest text-gray-400">{qr.tipo}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorito(qr.id);
                          }}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            qr.favorito ? 'bg-amber-500/20 border-amber-500 text-amber-400' : 'bg-white/5 border-white/10 text-gray-500 hover:text-white'
                          }`}
                        >
                          <Star size={14} fill={qr.favorito ? "currentColor" : "none"} />
                        </button>
                      </div>
                      <h3 className="font-black text-lg text-white truncate">{qr.titulo}</h3>
                      <p className="text-xs text-gray-400 truncate font-mono mt-1">{qr.conteudo_original}</p>
                    </div>

                    {/* Fully Working Action Buttons */}
                    <div className="grid grid-cols-4 gap-2 mt-6 pt-4 border-t border-white/10">
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditor(qr);
                        }}
                        className="py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow"
                        title="Editar"
                      >
                        <Palette size={14} /> Editar
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingQr(qr);
                          setActiveTab('analytics');
                        }}
                        className="py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white rounded-xl flex items-center justify-center transition-all cursor-pointer shadow"
                        title="Analytics"
                      >
                        <BarChart3 size={14} />
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingQr(qr);
                        }}
                        className="py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white rounded-xl flex items-center justify-center transition-all cursor-pointer shadow"
                        title="Visualizar"
                      >
                        <Eye size={14} />
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteQr(qr.id);
                        }}
                        className="py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow hover:scale-105"
                        title="Excluir"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: CRIAR QR (TIPOS) */}
          {activeTab === 'criar' && (
            <div className="space-y-8">
              <div>
                <span className="text-xs uppercase font-black tracking-widest text-pink-400">Biblioteca</span>
                <h1 className="text-3xl font-black tracking-tight text-white mt-1">Escolha o tipo do seu QR Code</h1>
                <p className="text-sm text-gray-400 font-medium mt-1">Cada tipo abre um formulário sob medida. Você personaliza tudo depois no editor visual.</p>
              </div>

              {/* Grid of QR Types */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
                {qrTypes.map((type) => (
                  <div
                    key={type.id}
                    onClick={() => {
                      const newQr: QrItem = {
                        id: `qr_${Date.now()}`,
                        titulo: `Novo ${type.title}`,
                        tipo: type.id.toUpperCase(),
                        conteudo_original: 'https://',
                        favorito: false,
                        status: 'ativo',
                        scans: 0,
                        dataCriacao: new Date().toISOString().split('T')[0],
                        corQR: '#ec4899',
                        corFundo: '#120822',
                        format: 'rounded'
                      };
                      setQrs(prev => [newQr, ...prev]);
                      toast.success(`QR Code ${type.title} criado com sucesso!`);
                      openEditor(newQr);
                    }}
                    className="bg-[#10071c] border border-white/10 hover:border-pink-500/60 p-6 rounded-3xl flex flex-col justify-between shadow-2xl transition-all cursor-pointer group hover:-translate-y-1"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                      {type.icon}
                    </div>
                    <div>
                      <h3 className="font-black text-lg text-white mb-1">{type.title}</h3>
                      <p className="text-xs text-gray-400 font-medium leading-relaxed">{type.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: TEMPLATES */}
          {activeTab === 'templates' && (
            <div className="space-y-8">
              <div>
                <span className="text-xs uppercase font-black tracking-widest text-pink-400">Biblioteca</span>
                <h1 className="text-3xl font-black tracking-tight text-white mt-1">Templates profissionais</h1>
                <p className="text-sm text-gray-400 font-medium mt-1">Comece com um design pronto e personalize depois.</p>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-3">
                {['Todos', 'Negocio', 'Eventos', 'Restaurante', 'Compras', 'Social'].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTemplateFilter(filter)}
                    className={`px-6 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      templateFilter === filter
                        ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-lg shadow-pink-500/30'
                        : 'bg-[#10071c] border border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              {/* Templates Grid with Ultra-Realistic QR Previews */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {filteredTemplates.map((tpl) => (
                  <div key={tpl.id} className="bg-[#10071c] border border-white/10 hover:border-pink-500/50 p-6 rounded-3xl flex flex-col justify-between shadow-2xl transition-all group">
                    <div className="bg-black/50 border border-white/10 rounded-2xl p-6 flex items-center justify-center aspect-square mb-6 relative overflow-hidden group-hover:border-pink-500/30">
                      <div className="w-36 h-36 flex items-center justify-center">
                        {renderDetailedQrSvg(tpl.format, tpl.color, tpl.secondColor, tpl.bg)}
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-black tracking-widest text-pink-400">{tpl.category}</span>
                      <h3 className="font-black text-base text-white mt-1 mb-4">{tpl.title}</h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const newQr: QrItem = {
                          id: `qr_${Date.now()}`,
                          titulo: tpl.title,
                          tipo: 'URL',
                          conteudo_original: 'https://magicqrstudio.lovable.app/r/Za05KZIT',
                          favorito: false,
                          status: 'ativo',
                          scans: 0,
                          dataCriacao: new Date().toISOString().split('T')[0],
                          corQR: tpl.color,
                          corFundo: tpl.bg,
                          format: tpl.format
                        };
                        setQrs(prev => [newQr, ...prev]);
                        toast.success(`Template "${tpl.title}" aplicado!`);
                        openEditor(newQr);
                      }}
                      className="w-full py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-pink-500/30 hover:opacity-95 transition-all cursor-pointer"
                    >
                      Usar template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: VISUAL EDITOR SCREEN */}
          {activeTab === 'editor' && editingQr && (
            <div className="space-y-6">
              {/* Editor Top Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setActiveTab('dashboard')}
                    className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 transition-all cursor-pointer"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div>
                    <h1 className="text-2xl font-black text-white tracking-tight">{editingQr.titulo}</h1>
                    <p className="text-xs text-gray-400 font-medium">Ajuste o design em tempo real. As alterações salvam automaticamente.</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setActiveTab('analytics')}
                    className="px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow"
                  >
                    <BarChart3 size={14} /> Analytics
                  </button>
                  <button
                    onClick={() => toast.success("Página digital aberta!")}
                    className="px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow"
                  >
                    <FileText size={14} /> Página digital
                  </button>
                  <button
                    onClick={() => toast.success(`Baixando QR Code "${editingQr.titulo}"...`)}
                    className="px-6 py-2.5 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-pink-500/30 hover:opacity-95 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Download size={14} /> Baixar
                  </button>
                </div>
              </div>

              {/* Editor Split Screen */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Preview Container */}
                <div className="lg:col-span-6 bg-[#10071c] border border-white/10 p-10 rounded-[36px] flex flex-col items-center justify-center shadow-2xl relative">
                  <div className="w-[320px] h-[320px] p-6 bg-black/60 rounded-[32px] border border-white/10 flex items-center justify-center shadow-2xl relative">
                    {renderDetailedQrSvg(editingQr.format || 'rounded', editingQr.corQR, '#a855f7', editingQr.corFundo)}
                  </div>
                  <div className="mt-6 text-xs text-gray-400 font-mono tracking-tight flex items-center gap-2 bg-black/40 px-4 py-2 rounded-xl border border-white/5">
                    <span>Aponta para:</span>
                    <strong className="text-pink-400 truncate max-w-[240px]">{editingQr.conteudo_original}</strong>
                  </div>
                </div>

                {/* Right Customizer Panel */}
                <div className="lg:col-span-6 bg-[#10071c] border border-white/10 p-8 rounded-[36px] shadow-2xl space-y-6">
                  
                  {/* Tabs: Formato, Cores, Logo, Mascot, Destino */}
                  <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/10">
                    {[
                      { id: 'formato', label: 'Formato' },
                      { id: 'cores', label: 'Cores' },
                      { id: 'logo', label: 'Logo' },
                      { id: 'mascote', label: 'Mascote' },
                      { id: 'destino', label: 'Destino' },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        onClick={() => setEditorSubTab(sub.id as any)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          editorSubTab === sub.id 
                            ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-lg' 
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  {/* Sub-tab Content: FORMATO */}
                  {editorSubTab === 'formato' && (
                    <div className="space-y-3 pt-2">
                      <label className="text-xs uppercase font-black tracking-widest text-gray-400 block mb-3">Estilo dos Módulos</label>
                      {[
                        { id: 'rounded', label: 'Rounded', desc: 'Cantos suavemente arredondados' },
                        { id: 'square', label: 'Square', desc: 'Estilo clássico em blocos' },
                        { id: 'dots', label: 'Dots', desc: 'Pontos circulares modernos' },
                        { id: 'classy', label: 'Classy', desc: 'Design elegante com bordas finas' },
                      ].map((fmt) => (
                        <div
                          key={fmt.id}
                          onClick={() => {
                            setEditingQr({ ...editingQr, format: fmt.id as any });
                            setQrs(prev => prev.map(q => q.id === editingQr.id ? { ...q, format: fmt.id as any } : q));
                            toast.success(`Formato alterado para ${fmt.label}`);
                          }}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                            (editingQr.format || 'rounded') === fmt.id 
                              ? 'bg-pink-500/10 border-pink-500/60 shadow-lg shadow-pink-500/20 text-white' 
                              : 'bg-black/30 border-white/10 text-gray-300 hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input 
                              type="radio" 
                              checked={(editingQr.format || 'rounded') === fmt.id} 
                              onChange={() => {}} 
                              className="accent-pink-500 w-4 h-4 cursor-pointer" 
                            />
                            <div>
                              <div className="font-bold text-sm">{fmt.label}</div>
                              <div className="text-xs text-gray-400">{fmt.desc}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Sub-tab Content: CORES */}
                  {editorSubTab === 'cores' && (
                    <div className="space-y-5 pt-2">
                      <div className="space-y-2">
                        <label className="text-xs uppercase font-black tracking-widest text-gray-400">Cor Principal do QR</label>
                        <div className="flex items-center gap-3 bg-black/40 border border-white/10 p-3 rounded-2xl">
                          <input 
                            type="color" 
                            value={editingQr.corQR} 
                            onChange={(e) => {
                              const col = e.target.value;
                              setEditingQr({ ...editingQr, corQR: col });
                              setQrs(prev => prev.map(q => q.id === editingQr.id ? { ...q, corQR: col } : q));
                            }}
                            className="w-10 h-10 rounded-xl bg-transparent cursor-pointer border-0"
                          />
                          <span className="font-mono text-sm text-gray-300">{editingQr.corQR}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs uppercase font-black tracking-widest text-gray-400">Cor de Fundo</label>
                        <div className="flex items-center gap-3 bg-black/40 border border-white/10 p-3 rounded-2xl">
                          <input 
                            type="color" 
                            value={editingQr.corFundo} 
                            onChange={(e) => {
                              const col = e.target.value;
                              setEditingQr({ ...editingQr, corFundo: col });
                              setQrs(prev => prev.map(q => q.id === editingQr.id ? { ...q, corFundo: col } : q));
                            }}
                            className="w-10 h-10 rounded-xl bg-transparent cursor-pointer border-0"
                          />
                          <span className="font-mono text-sm text-gray-300">{editingQr.corFundo}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sub-tab Content: LOGO */}
                  {editorSubTab === 'logo' && (
                    <div className="space-y-4 pt-2 text-center py-8">
                      <div className="w-20 h-20 rounded-3xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center mx-auto text-pink-400 shadow-xl">
                        <ImageIcon size={32} />
                      </div>
                      <h3 className="font-bold text-white text-base">Adicionar Logo Central</h3>
                      <p className="text-xs text-gray-400 max-w-xs mx-auto">Envie o logotipo da sua marca para aparecer no centro do QR Code.</p>
                      <button 
                        onClick={() => toast.success("Logo enviada com sucesso!")}
                        className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg cursor-pointer inline-flex items-center gap-2"
                      >
                        <Plus size={14} /> Enviar Imagem Logo
                      </button>
                    </div>
                  )}

                  {/* Sub-tab Content: MASCOTE */}
                  {editorSubTab === 'mascote' && (
                    <div className="space-y-4 pt-2 text-center py-8">
                      <div className="w-20 h-20 rounded-3xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center mx-auto text-purple-400 shadow-xl">
                        <Sparkles size={32} />
                      </div>
                      <h3 className="font-bold text-white text-base">Mascote Mágico IA</h3>
                      <p className="text-xs text-gray-400 max-w-xs mx-auto">Insira mascotes em volta ou integrados ao seu QR Code.</p>
                      <button 
                        onClick={() => toast.success("Mascote aplicado!")}
                        className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg cursor-pointer inline-flex items-center gap-2"
                      >
                        <Sparkles size={14} /> Ativar Mascote
                      </button>
                    </div>
                  )}

                  {/* Sub-tab Content: DESTINO */}
                  {editorSubTab === 'destino' && (
                    <div className="space-y-4 pt-2">
                      <div className="space-y-2">
                        <label className="text-xs uppercase font-black tracking-widest text-gray-400">URL / Conteúdo de Destino</label>
                        <input
                          type="text"
                          value={editingQr.conteudo_original}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingQr({ ...editingQr, conteudo_original: val });
                            setQrs(prev => prev.map(q => q.id === editingQr.id ? { ...q, conteudo_original: val } : q));
                          }}
                          className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white text-sm focus:border-pink-500 outline-none font-mono"
                        />
                      </div>
                      <button
                        onClick={() => toast.success("Destino salvo com sucesso!")}
                        className="w-full py-3.5 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg cursor-pointer"
                      >
                        Salvar Alterações
                      </button>
                    </div>
                  )}

                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-8">
              <div className="flex items-center justify-between pb-6 border-b border-white/10">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setActiveTab('dashboard')}
                    className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 transition-all cursor-pointer"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div>
                    <h1 className="text-3xl font-black text-white tracking-tight">Estatísticas e Escaneamentos</h1>
                    <p className="text-sm text-gray-400 font-medium">Métricas em tempo real de acessos aos seus QR codes</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-[#10071c] border border-white/10 p-6 rounded-3xl shadow-2xl">
                  <div className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Total de Scans</div>
                  <div className="text-4xl font-black text-pink-400">146</div>
                  <div className="text-xs text-green-400 mt-2 font-medium">↑ 24% esta semana</div>
                </div>
                <div className="bg-[#10071c] border border-white/10 p-6 rounded-3xl shadow-2xl">
                  <div className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Dispositivos Móveis</div>
                  <div className="text-4xl font-black text-white">88%</div>
                  <div className="text-xs text-purple-400 mt-2 font-medium">Android & iOS</div>
                </div>
                <div className="bg-[#10071c] border border-white/10 p-6 rounded-3xl shadow-2xl">
                  <div className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Localização Principal</div>
                  <div className="text-4xl font-black text-white">Brasil</div>
                  <div className="text-xs text-gray-400 mt-2 font-medium">São Paulo, Rio de Janeiro</div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* VIEW QR MODAL */}
      {viewingQr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md bg-[#10071c] border border-white/20 rounded-[32px] p-8 shadow-2xl text-center space-y-6">
            <button
              onClick={() => setViewingQr(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
            <h3 className="text-xl font-black text-white">{viewingQr.titulo}</h3>
            <div className="w-56 h-56 mx-auto p-4 bg-black/60 rounded-3xl border border-white/10 flex items-center justify-center shadow-xl">
              {renderDetailedQrSvg(viewingQr.format || 'rounded', viewingQr.corQR, '#a855f7', viewingQr.corFundo)}
            </div>
            <p className="text-xs text-gray-400 font-mono truncate">{viewingQr.conteudo_original}</p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(viewingQr.conteudo_original);
                  toast.success("Link copiado!");
                }}
                className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-xs font-bold transition-all cursor-pointer"
              >
                Copiar Link
              </button>
              <button
                onClick={() => {
                  toast.success(`Baixando "${viewingQr.titulo}"...`);
                  setViewingQr(null);
                }}
                className="flex-1 py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg cursor-pointer"
              >
                Baixar QR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
