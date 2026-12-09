// Editor de ajustes finais — RECRIADO no porte, porque o arquivo original
// (ImageEditor.tsx do Flow) se perdeu no envio da dona. Equivalente ao
// original, a partir do uso dele em App.tsx e Gallery.tsx: brilho,
// contraste, saturação, girar 90°, texto sobreposto e salvar cópia.
// No Flow a cópia subia para o Flow.upload; aqui ela fica direto na
// galeria, com o base64 da imagem editada.
import React, { useState } from 'react';
import { RotateCw, Save } from 'lucide-react';
import type { GeneratedImageItem } from '../types.ts';

interface ImageEditorProps {
  image: GeneratedImageItem;
  onSaveCopy: (editedImage: GeneratedImageItem) => void;
  onClose: () => void;
}

export const ImageEditor: React.FC<ImageEditorProps> = ({ image, onSaveCopy, onClose }) => {
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturate, setSaturate] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [overlayText, setOverlayText] = useState<string>('');
  const [textColor, setTextColor] = useState<string>('#FFFFFF');
  const [textPos, setTextPos] = useState<'top' | 'center' | 'bottom'>('bottom');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };
  const handleExportEdited = async () => {
    setIsSaving(true);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = new Image();
      img.src = `data:${image.mimeType};base64,${image.base64}`;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
      });
      canvas.width = img.width;
      canvas.height = img.height;
      // Aplicar transformações
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
      ctx.drawImage(img, 0, 0);
      // Texto sobreposto
      if (overlayText.trim()) {
        ctx.filter = 'none';
        ctx.fillStyle = textColor;
        ctx.font = `bold ${Math.round(canvas.height * 0.05)}px sans-serif`;
        ctx.textAlign = 'center';
        let y = canvas.height * 0.9;
        if (textPos === 'top') y = canvas.height * 0.15;
        if (textPos === 'center') y = canvas.height * 0.5;
        // Sombras para legibilidade
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 10;
        ctx.fillText(overlayText, canvas.width / 2, y);
      }
      const editedDataUrl = canvas.toDataURL('image/png');
      const editedBase64 = editedDataUrl.split(',')[1];
      const newCopy: GeneratedImageItem = {
        ...image,
        id: 'edited_' + Date.now(),
        base64: editedBase64,
        mimeType: 'image/png',
        mediaId: 'edited_' + Date.now(),
        createdAt: Date.now(),
      };
      onSaveCopy(newCopy);
      onClose();
    } catch (err) {
      console.error('Erro ao salvar cópia editada:', err);
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 text-white text-left">
      <div className="bg-[#24212B] border border-[#7541A0] rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto space-y-6">
        <div className="flex justify-between items-center border-b border-[#303038] pb-3">
          <h2 className="text-lg font-bold text-[#D477D7]">EDITOR DE AJUSTES FINAIS</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white font-bold text-lg">
            ✕
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Visualizador do Canvas */}
          <div className="md:col-span-7 bg-[#17151B] p-4 rounded-xl border border-[#303038] flex items-center justify-center overflow-hidden min-h-[300px]">
            <div
              style={{
                filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`,
                transform: `rotate(${rotation}deg)`,
                transition: 'all 0.2s ease',
              }}
              className="relative max-h-[450px]"
            >
              <img
                src={`data:${image.mimeType};base64,${image.base64}`}
                alt="Para Editar"
                className="max-h-[400px] w-auto object-contain rounded-lg"
              />
              {overlayText && (
                <div
                  className={`absolute left-0 right-0 px-4 text-center font-bold text-sm drop-shadow-md pointer-events-none ${
                    textPos === 'top' ? 'top-4' : textPos === 'center' ? 'top-1/2 -translate-y-1/2' : 'bottom-4'
                  }`}
                  style={{ color: textColor }}
                >
                  {overlayText}
                </div>
              )}
            </div>
          </div>
          {/* Painel de Controles */}
          <div className="md:col-span-5 space-y-4">
            <div className="space-y-3 bg-[#17151B] p-4 rounded-xl border border-[#303038]">
              <h3 className="text-xs font-bold text-gray-200">Ajustes de Luz & Cor</h3>
              <div>
                <label className="text-[11px] text-gray-400 flex justify-between">
                  <span>Brilho</span> <span>{brightness}%</span>
                </label>
                <input
                  type="range"
                  min="50"
                  max="150"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-[#B56BE8]"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-400 flex justify-between">
                  <span>Contraste</span> <span>{contrast}%</span>
                </label>
                <input
                  type="range"
                  min="50"
                  max="150"
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-[#B56BE8]"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-400 flex justify-between">
                  <span>Saturação</span> <span>{saturate}%</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="200"
                  value={saturate}
                  onChange={(e) => setSaturate(Number(e.target.value))}
                  className="w-full accent-[#B56BE8]"
                />
              </div>
              <button
                onClick={handleRotate}
                className="w-full py-1.5 bg-[#303038] hover:bg-[#3d3d47] text-xs font-medium rounded-lg flex items-center justify-center gap-1.5"
              >
                <RotateCw size={13} /> Girar 90°
              </button>
            </div>
            {/* Inserção de Texto */}
            <div className="space-y-2 bg-[#17151B] p-4 rounded-xl border border-[#303038]">
              <h3 className="text-xs font-bold text-gray-200">Sobreposição de Texto</h3>
              <input
                type="text"
                placeholder="Digite um texto extra..."
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                className="w-full bg-[#24212B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-1.5 text-white outline-none"
              />
              <div className="flex gap-2 pt-1">
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-8 h-8 rounded border-none cursor-pointer bg-transparent shrink-0"
                  title="Cor do texto"
                />
                {(['top', 'center', 'bottom'] as const).map((pos) => (
                  <button
                    key={pos}
                    onClick={() => setTextPos(pos)}
                    className={`flex-1 py-1 text-[10px] rounded border uppercase font-semibold ${
                      textPos === pos ? 'bg-[#7541A0] border-[#B56BE8]' : 'bg-[#24212B] border-[#303038]'
                    }`}
                  >
                    {pos === 'top' ? 'Topo' : pos === 'center' ? 'Meio' : 'Base'}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleExportEdited}
              disabled={isSaving}
              className="w-full py-3 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white font-bold text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Save size={15} /> {isSaving ? 'SALVANDO...' : 'SALVAR CÓPIA EDITADA'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
