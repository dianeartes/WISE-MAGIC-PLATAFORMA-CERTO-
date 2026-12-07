// @ts-nocheck
import React, { useRef, useState, useEffect } from "react";
import {
  Check, Sparkles, Download, ArrowLeft, Upload, Scissors, RefreshCw, X,
  Grid3x3, Smartphone, FileImage, Edit3, Trash2, Plus, Move, ZoomIn, ZoomOut
} from "lucide-react";

interface MagicSplitAppProps {
  onClose?: () => void;
}

interface CutLine {
  id: string;
  type: 'h' | 'v';
  pos: number; // 0 to 100 percentage
}

export function MagicSplitApp({ onClose }: MagicSplitAppProps) {
  const [format, setFormat] = useState<'feed' | 'story'>('feed');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [step, setStep] = useState<'upload' | 'preview' | 'results' | 'editor'>('upload');
  const [splitResult, setSplitResult] = useState<any[]>([]);
  const [splitTime, setSplitTime] = useState("0.07s");
  
  // Manual Editor state using unified lines with type ('h' or 'v')
  const [lines, setLines] = useState<CutLine[]>([
    { id: 'h1', type: 'h', pos: 33.3 },
    { id: 'h2', type: 'h', pos: 66.6 },
    { id: 'v1', type: 'v', pos: 33.3 },
    { id: 'v2', type: 'v', pos: 66.6 },
  ]);
  const [zoom, setZoom] = useState(100);
  const [draggingLineId, setDraggingLineId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageWrapperRef = useRef<HTMLDivElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        setImageSize({ width: img.width, height: img.height });
        setSelectedImage(dataUrl);
        if (format === 'feed') {
          setLines([
            { id: 'h1', type: 'h', pos: 33.3 },
            { id: 'h2', type: 'h', pos: 66.6 },
            { id: 'v1', type: 'v', pos: 33.3 },
            { id: 'v2', type: 'v', pos: 66.6 },
          ]);
        } else {
          setLines([
            { id: 'h1', type: 'h', pos: 25 },
            { id: 'h2', type: 'h', pos: 50 },
            { id: 'h3', type: 'h', pos: 75 },
            { id: 'v1', type: 'v', pos: 50 },
          ]);
        }
        setStep('preview');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const executeCutting = () => {
    if (!selectedImage) return;
    const startTime = performance.now();
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const imgW = img.width;
      const imgH = img.height;

      const hPos = [0, ...lines.filter(l => l.type === 'h').map(l => l.pos).sort((a,b)=>a-b), 100];
      const vPos = [0, ...lines.filter(l => l.type === 'v').map(l => l.pos).sort((a,b)=>a-b), 100];

      const tiles = [];
      let tileIndex = 1;

      for (let r = 0; r < hPos.length - 1; r++) {
        for (let c = 0; c < vPos.length - 1; c++) {
          const yStart = Math.round((hPos[r] / 100) * imgH);
          const yEnd = Math.round((hPos[r+1] / 100) * imgH);
          const xStart = Math.round((vPos[c] / 100) * imgW);
          const xEnd = Math.round((vPos[c+1] / 100) * imgW);

          const w = xEnd - xStart;
          const h = yEnd - yStart;

          if (w <= 10 || h <= 10) continue;

          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(
            img,
            xStart, yStart, w, h,
            0, 0, w, h
          );

          tiles.push({
            id: `img_${tileIndex}`,
            dataUrl: canvas.toDataURL("image/jpeg", 0.95),
            width: w,
            height: h
          });
          tileIndex++;
        }
      }

      const endTime = performance.now();
      const duration = ((endTime - startTime) / 1000).toFixed(2) + "s";
      setSplitTime(duration);
      setSplitResult(tiles);
      setStep('results');
    };
    img.src = selectedImage;
  };

  const downloadTile = (tile: any, index: number) => {
    const a = document.createElement("a");
    a.href = tile.dataUrl;
    a.download = `${format}_0${index + 1}.jpg`;
    a.click();
  };

  const downloadAll = () => {
    splitResult.forEach((tile, index) => {
      setTimeout(() => downloadTile(tile, index), index * 200);
    });
  };

  // Arrastar da linha de corte — Pointer Events (mouse e toque). Antes era
  // só mousemove/mouseup, então no celular o dedo não movia a linha.
  useEffect(() => {
    const handleGlobalPointerMove = (e: PointerEvent) => {
      if (!draggingLineId || !imageWrapperRef.current) return;
      const rect = imageWrapperRef.current.getBoundingClientRect();
      const line = lines.find(l => l.id === draggingLineId);
      if (!line) return;

      if (line.type === 'h') {
        const y = e.clientY - rect.top;
        const percent = Math.max(1, Math.min(99, (y / rect.height) * 100));
        setLines(prev => prev.map(l => l.id === draggingLineId ? { ...l, pos: percent } : l));
      } else {
        const x = e.clientX - rect.left;
        const percent = Math.max(1, Math.min(99, (x / rect.width) * 100));
        setLines(prev => prev.map(l => l.id === draggingLineId ? { ...l, pos: percent } : l));
      }
    };

    const handleGlobalPointerUp = () => {
      setDraggingLineId(null);
    };

    if (draggingLineId) {
      window.addEventListener('pointermove', handleGlobalPointerMove);
      window.addEventListener('pointerup', handleGlobalPointerUp);
      window.addEventListener('pointercancel', handleGlobalPointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerUp);
    };
  }, [draggingLineId, lines]);

  return (
    <div className="min-h-screen bg-[#08080C] text-gray-100 font-sans p-6 md:p-10 flex flex-col justify-between select-none">
      {/* Top Header */}
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between mb-8">
        {onClose ? (
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-5 py-2.5 text-sm bg-[#12121A] border border-gray-800 hover:border-purple-500 rounded-xl text-gray-200 hover:text-white transition-all cursor-pointer shadow-lg font-bold"
          >
            <ArrowLeft size={18} /> Voltar para Wise Magic
          </button>
        ) : <div />}
        <div className="flex items-center gap-3 font-black text-2xl text-white tracking-tight">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-pink-500 flex items-center justify-center text-white shadow-xl shadow-purple-500/40">
            <Sparkles size={20} />
          </div>
          Magic Split
        </div>
      </div>

      <main className="max-w-6xl mx-auto w-full flex-1 flex flex-col items-center justify-center py-4">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept="image/*"
          className="hidden"
        />

        {/* STEP 1: UPLOAD */}
        {step === 'upload' && (
          <div className="w-full max-w-2xl text-center space-y-8">
            <div className="space-y-3">
              <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight">
                Separe carrosséis em <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-amber-300">segundos</span>
              </h1>
              <p className="text-gray-300 text-base sm:text-lg font-medium">
                Envie um mosaico com vários quadros e o Magic Split detecta e recorta cada um automaticamente.
              </p>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="bg-[#12121A] border-2 border-dashed border-gray-700 hover:border-pink-500 rounded-[36px] p-16 flex flex-col items-center justify-center cursor-pointer transition-all shadow-2xl group"
            >
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-purple-600 via-pink-600 to-amber-500 flex items-center justify-center text-white mb-6 shadow-2xl shadow-pink-500/40 group-hover:scale-105 transition-transform">
                <Upload size={38} />
              </div>
              <p className="text-white font-black text-xl mb-2">Arraste sua imagem aqui</p>
              <p className="text-gray-400 text-sm font-medium">ou clique para selecionar · PNG ou JPG</p>
            </div>
          </div>
        )}

        {/* STEP 2: PREVIEW & FORMAT SELECTOR */}
        {step === 'preview' && selectedImage && (
          <div className="w-full flex flex-col items-center space-y-8">
            <div className="flex flex-col items-center gap-3">
              <span className="text-sm font-bold text-gray-300 uppercase tracking-widest">Formato</span>
              <div className="inline-flex p-2 rounded-2xl bg-[#12121A] border border-gray-800 gap-3">
                <button
                  onClick={() => {
                    setFormat('feed');
                    setLines([
                      { id: 'h1', type: 'h', pos: 33.3 },
                      { id: 'h2', type: 'h', pos: 66.6 },
                      { id: 'v1', type: 'v', pos: 33.3 },
                      { id: 'v2', type: 'v', pos: 66.6 },
                    ]);
                  }}
                  className={`flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    format === 'feed'
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-xl shadow-purple-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Grid3x3 size={16} /> Feed (3x3)
                </button>
                <button
                  onClick={() => {
                    setFormat('story');
                    setLines([
                      { id: 'h1', type: 'h', pos: 25 },
                      { id: 'h2', type: 'h', pos: 50 },
                      { id: 'h3', type: 'h', pos: 75 },
                      { id: 'v1', type: 'v', pos: 50 },
                    ]);
                  }}
                  className={`flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    format === 'story'
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-xl shadow-purple-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Smartphone size={16} /> Story (2x4)
                </button>
              </div>
            </div>

            {/* Image Preview Container */}
            <div className="bg-[#12121A] p-6 rounded-[36px] border border-gray-800 shadow-2xl max-w-2xl w-full flex items-center justify-center relative">
              <div className="relative rounded-2xl overflow-hidden max-h-[500px] flex items-center justify-center bg-black w-full">
                <img src={selectedImage} alt="Preview" className="max-h-[500px] object-contain rounded-xl w-full" />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-5">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-8 py-3.5 bg-[#12121A] border border-gray-800 hover:border-gray-600 text-gray-200 rounded-2xl font-bold text-sm uppercase tracking-wider transition-all cursor-pointer shadow-lg"
              >
                Trocar imagem
              </button>
              <button
                onClick={executeCutting}
                className="px-10 py-3.5 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white font-black text-sm uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-pink-500/30 hover:opacity-95 transition-all cursor-pointer flex items-center gap-3"
              >
                <Scissors size={18} /> Recortar agora
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: RESULTS GRID */}
        {step === 'results' && (
          <div className="w-full space-y-8">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-4xl font-black text-white tracking-tight">Pronto!</h2>
                <p className="text-sm text-gray-300 font-medium mt-1">
                  {splitResult.length} imagens separadas em <span className="text-pink-400 font-bold">{splitTime}</span>
                </p>
              </div>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setStep('editor')}
                  className="px-6 py-3 bg-[#12121A] border border-gray-800 hover:border-purple-500 text-gray-100 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-xl"
                >
                  <Edit3 size={16} /> Editar cortes
                </button>
                <button
                  onClick={downloadAll}
                  className="px-8 py-3 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-pink-500/30 hover:opacity-95 transition-all cursor-pointer flex items-center gap-2"
                >
                  <Download size={16} /> Baixar tudo
                </button>
              </div>
            </div>

            {/* Results Grid - Spread wider */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 max-h-[560px] overflow-y-auto p-3">
              {splitResult.map((tile, index) => (
                <div key={tile.id} className="bg-[#12121A] border border-gray-800 rounded-3xl p-5 flex flex-col justify-between shadow-2xl group">
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-square mb-4 border border-gray-800">
                    <img src={tile.dataUrl} alt={`Quadro ${index + 1}`} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex items-center justify-between text-sm text-gray-300 mb-4 px-1">
                    <span className="font-bold text-white">{format}_0{index + 1}</span>
                    <span className="font-mono text-xs">{tile.width}×{tile.height}</span>
                  </div>
                  <button
                    onClick={() => downloadTile(tile, index)}
                    className="w-full py-3 bg-[#1a1a24] hover:bg-white hover:text-black border border-gray-800 text-gray-100 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                  >
                    <Download size={16} /> Baixar JPG
                  </button>
                </div>
              ))}
            </div>

            {/* Bottom actions */}
            <div className="flex items-center justify-center gap-6 pt-6 border-t border-gray-800/80">
              <button
                onClick={() => { setSelectedImage(null); setStep('upload'); }}
                className="px-8 py-3.5 bg-[#12121A] border border-gray-800 hover:border-purple-500 text-gray-200 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-lg"
              >
                <FileImage size={16} /> Nova imagem
              </button>
              <button
                onClick={() => { setSelectedImage(null); setStep('upload'); }}
                className="px-8 py-3.5 bg-[#12121A] border border-gray-800 hover:border-red-500/50 text-red-400 rounded-2xl font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-lg"
              >
                <Trash2 size={16} /> Limpar projeto
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: MANUAL EDITOR */}
        {step === 'editor' && selectedImage && (
          <div className="w-full space-y-6">
            {/* Toolbar matching reference screenshot */}
            <div className="bg-[#12121A] p-5 rounded-3xl border border-gray-800 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
              <div className="flex flex-wrap items-center gap-3">
                <button className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-2xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-pink-500/30">
                  <Move size={16} /> Mover linhas
                </button>
                <button onClick={() => {
                  setLines([
                    { id: 'h1', type: 'h', pos: 33.3 },
                    { id: 'h2', type: 'h', pos: 66.6 },
                    { id: 'v1', type: 'v', pos: 33.3 },
                    { id: 'v2', type: 'v', pos: 66.6 },
                  ]);
                }} className="px-5 py-2.5 bg-[#1a1a24] hover:bg-[#222230] border border-gray-800 text-gray-200 rounded-2xl text-sm font-bold cursor-pointer shadow-md">
                  Grade 3x3
                </button>
                <button onClick={() => setZoom(Math.min(200, zoom + 25))} className="p-2.5 bg-[#1a1a24] hover:bg-[#222230] border border-gray-800 text-gray-200 rounded-2xl cursor-pointer shadow-md" title="Zoom In">
                  <ZoomIn size={18} />
                </button>
                <span className="text-sm font-bold text-gray-300 px-1">{zoom}%</span>
                <button onClick={() => setZoom(Math.max(50, zoom - 25))} className="p-2.5 bg-[#1a1a24] hover:bg-[#222230] border border-gray-800 text-gray-200 rounded-2xl cursor-pointer shadow-md" title="Zoom Out">
                  <ZoomOut size={18} />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => setLines([...lines, { id: `h_${Date.now()}`, type: 'h', pos: 50 }])} className="px-4 py-2.5 bg-[#1a1a24] hover:bg-[#222230] border border-gray-800 text-gray-200 rounded-2xl text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-md">
                  + Linha horizontal
                </button>
                <button onClick={() => setLines([...lines, { id: `v_${Date.now()}`, type: 'v', pos: 50 }])} className="px-4 py-2.5 bg-[#1a1a24] hover:bg-[#222230] border border-gray-800 text-gray-200 rounded-2xl text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-md">
                  + Linha vertical
                </button>
              </div>
            </div>

            {/* Editor Canvas Container - Strictly Bounded to Image Dimensions */}
            <div className="bg-[#12121A] p-8 rounded-[36px] border border-gray-800 shadow-2xl flex items-center justify-center relative min-h-[520px] overflow-auto w-full">
              <div
                className="relative rounded-3xl overflow-hidden border border-gray-800 bg-black inline-block"
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'center', transition: 'transform 0.1s ease' }}
              >
                {/* The actual image wrapper strictly bounded */}
                <div ref={imageWrapperRef} className="relative inline-block leading-none">
                  <img src={selectedImage} alt="Manual Edit" className="max-h-[550px] object-contain block select-none pointer-events-none" />
                  
                  {/* Render Cut Lines strictly inside the image with individual delete '×' button */}
                  {lines.map((line) => {
                    const isH = line.type === 'h';
                    return (
                      <div
                        key={line.id}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setDraggingLineId(line.id);
                        }}
                        title="Arraste para reposicionar a linha de corte."
                        // Área de toque de 24px (a linha visível continua com
                        // 3px no meio): no celular a linha fina era impossível
                        // de pegar com o dedo. touch-none evita que a página
                        // role no meio do arraste.
                        className={`absolute z-20 touch-none transition-all ${
                          isH
                            ? 'left-0 right-0 h-6 -translate-y-1/2 cursor-[ns-resize]'
                            : 'top-0 bottom-0 w-6 -translate-x-1/2 cursor-[ew-resize]'
                        }`}
                        style={isH ? { top: `${line.pos}%` } : { left: `${line.pos}%` }}
                      >
                        <div
                          aria-hidden
                          className={isH
                            ? 'absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-500 shadow-[0_0_12px_rgba(236,72,153,0.9)]'
                            : 'absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-gradient-to-b from-pink-500 via-fuchsia-500 to-purple-500 shadow-[0_0_12px_rgba(236,72,153,0.9)]'}
                        />
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setLines(prev => prev.filter(l => l.id !== line.id));
                          }}
                          title="Apagar esta linha"
                          className={`absolute flex items-center gap-1.5 text-white bg-black/90 hover:bg-red-600 rounded px-2 py-0.5 text-[10px] font-black shadow border border-pink-500/50 cursor-pointer select-none ${
                            isH ? 'right-2 -top-3.5' : 'bottom-2 -left-3.5 rotate-90'
                          }`}
                        >
                          <span>{isH ? '⇄ H' : '⇅ V'}</span>
                          <span className="text-red-400 hover:text-white font-black text-xs ml-0.5">×</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Editor Footer Actions */}
            <div className="flex items-center justify-between pt-3">
              <p className="text-sm text-gray-300 font-medium italic">Dica: Clique no '×' junto ao indicador de qualquer linha para apagá-la individualmente. Arraste para reposicionar.</p>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setStep('results')}
                  className="px-8 py-3 bg-[#12121A] border border-gray-800 hover:border-gray-600 text-gray-200 rounded-2xl font-bold text-sm cursor-pointer shadow-lg"
                >
                  Cancelar
                </button>
                <button
                  onClick={executeCutting}
                  className="px-10 py-3 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-pink-500/30 hover:opacity-95 transition-all cursor-pointer"
                >
                  Confirmar cortes
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-white/5 py-6 text-center text-sm text-gray-400 mt-12">
        © {new Date().getFullYear()} Magic Split · Feito com 💜 para criadores
      </footer>
    </div>
  );
}
