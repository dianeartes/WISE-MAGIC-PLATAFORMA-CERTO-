import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db, auth, localQuotesKey } from '@/components/precifique-bordado/lib/firebase';
import { useAuth, handleFirestoreError } from '@/components/precifique-bordado/components/FirebaseProvider';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/precifique-bordado/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/precifique-bordado/components/ui/table';
import { Plus, Trash2, FileText, LogOut, Scissors, BookOpen, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Quote, OperationType } from '@/components/precifique-bordado/types';
import { motion } from 'motion/react';
import ConfirmModal from '@/components/precifique-bordado/components/ConfirmModal';
import ManualModal from '@/components/precifique-bordado/components/ManualModal';
import { generateTutorialPDF } from '@/components/precifique-bordado/lib/manualPdf';

interface DashboardProps {
  onBack?: () => void;
}

export default function Dashboard({ onBack }: DashboardProps) {
  const { user } = useAuth();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [quoteToDelete, setQuoteToDelete] = useState<Quote | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchQuotes = async () => {
      try {
        const localRaw = localStorage.getItem(localQuotesKey(user?.uid));
        const localQuotes: Quote[] = localRaw ? JSON.parse(localRaw) : [];
        let fetchedQuotes: Quote[] = [];

        try {
          if (user?.uid) {
            const q = query(
              collection(db, 'quotes'),
              where('userId', '==', user.uid),
              orderBy('createdAt', 'desc')
            );
            const querySnapshot = await getDocs(q);
            querySnapshot.forEach((doc) => {
              fetchedQuotes.push({ id: doc.id, ...doc.data() } as Quote);
            });
          }
        } catch (fErr) {
          console.warn("Firestore list notice, continuing with local storage:", fErr);
        }

        const map = new Map<string, Quote>();
        fetchedQuotes.forEach(q => {
          if (q.id) map.set(q.id, q);
        });
        localQuotes.forEach(q => {
          if (q.id && !map.has(q.id)) map.set(q.id, q);
        });
        const combined = Array.from(map.values()).sort((a, b) => 
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        setQuotes(combined);
      } catch (err) {
        console.error("Quotes fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuotes();
  }, [user]);

  const handleDelete = (quote: Quote) => {
    setQuoteToDelete(quote);
  };

  const confirmDeleteQuote = async () => {
    if (!quoteToDelete || !quoteToDelete.id) return;
    setIsDeleting(true);
    const deleteId = quoteToDelete.id;
    try {
      await deleteDoc(doc(db, 'quotes', deleteId));
    } catch (err) {
      console.warn("Firestore delete err:", err);
    }
    const updated = quotes.filter(q => q.id !== deleteId);
    setQuotes(updated);
    try {
      localStorage.setItem(localQuotesKey(user?.uid), JSON.stringify(updated));
    } catch {}
    toast.success('Orçamento excluído com sucesso!');
    setQuoteToDelete(null);
    setIsDeleting(false);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <motion.img 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
          src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" 
          className="w-24 h-24 object-contain" 
          alt="Logo" 
        />
        <p className="text-brand-olive font-serif text-lg font-bold italic animate-pulse">Carregando seus orçamentos...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-8">
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Top Header with Back to WiseMagic */}
        {onBack && (
          <div className="mb-4 flex items-center justify-between">
            <Button
              onClick={onBack}
              variant="outline"
              className="border-brand-sand text-brand-olive hover:bg-brand-sand/30 font-bold uppercase text-xs lg:text-sm rounded-xl gap-2 h-10 px-4 cursor-pointer"
            >
              <Scissors className="w-4 h-4 rotate-180" />
              Voltar ao WiseMagic
            </Button>
            <span className="text-xs lg:text-sm font-semibold text-brand-muted">Precifique Bordado Pro</span>
          </div>
        )}

        {/* Cover Banner */}
        <div className="mb-8 rounded-3xl overflow-hidden border-2 border-brand-sand shadow-xl bg-white flex items-center justify-center p-2 md:p-4">
          <img 
            src="https://lh3.googleusercontent.com/d/1TGOJ9wz6mVLHumy0WGsFI78Zt-Pu3-Uw" 
            alt="Dianne Artes Banner" 
            className="w-full h-auto max-h-[600px] md:max-h-[700px] object-contain rounded-2xl"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Card Destaque: Manual Passo a Passo */}
        <div className="mb-10 p-6 bg-gradient-to-r from-[#FBF8F2] to-[#F5EFE4] border-2 border-brand-sand rounded-3xl shadow-md flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-brand-olive text-white rounded-2xl shadow-sm shrink-0">
              <BookOpen size={30} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] lg:text-sm uppercase font-black tracking-widest text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Guia Oficial
                </span>
                <span className="text-[10px] lg:text-sm uppercase font-black tracking-widest text-brand-caramel">
                  Diane Arts 2026
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold font-serif text-brand-olive mt-1">Manual Passo a Passo da Calculadora</h3>
              <p className="text-xs sm:text-sm lg:text-base text-stone-700 font-medium mt-1 leading-relaxed max-w-2xl">
                Aprenda a calcular lote de peças, caixinha de conserto da máquina, depreciação, cortes de entretela, tecidos e sua margem de lucro real sem duplicar custos.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0">
            <Button
              onClick={() => setShowManualModal(true)}
              variant="outline"
              className="flex-1 md:flex-none border-2 border-brand-olive text-brand-olive hover:bg-brand-olive/10 font-black uppercase tracking-wider text-xs lg:text-sm gap-2 rounded-xl h-12 px-5 cursor-pointer shadow-xs"
            >
              <BookOpen size={16} /> Ler na Tela
            </Button>
            <Button
              onClick={() => {
                generateTutorialPDF();
                toast.success('Baixando Manual Passo a Passo em PDF!');
              }}
              className="flex-1 md:flex-none bg-[#2E7D32] hover:bg-[#1B5E20] text-white font-black uppercase tracking-wider text-xs lg:text-sm gap-2 rounded-xl h-12 px-6 shadow-md cursor-pointer"
            >
              <Download size={18} /> Baixar PDF
            </Button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <img 
              src="https://lh3.googleusercontent.com/d/1xehz3zGTdNhIhxOUVKhxRHxLgTsvHhmi" 
              alt="Precifique Bordado Pro Logo" 
              className="w-48 sm:w-56 md:w-64 h-auto object-contain filter drop-shadow-sm"
              referrerPolicy="no-referrer"
            />
            <div>
              <h2 className="text-4xl font-bold text-brand-olive font-serif">Meus Orçamentos</h2>
              <p className="text-brand-dark font-bold italic text-base">Gerencie seus cálculos de precificação.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button 
              onClick={() => {
                generateTutorialPDF();
                toast.success('Baixando Manual Passo a Passo (PDF)!');
              }} 
              variant="outline" 
              className="border-2 border-brand-olive text-brand-olive hover:bg-brand-olive/10 font-bold uppercase tracking-wider text-xs lg:text-sm gap-2 rounded-xl h-11 cursor-pointer"
            >
              <BookOpen size={18} /> Manual Passo a Passo (PDF)
            </Button>
            <Button onClick={() => navigate('/calculator')} className="olive-btn gap-2 rounded-xl h-11">
              <Plus size={20} /> Novo Orçamento
            </Button>
          </div>
        </div>

        {quotes.length === 0 ? (
          <Card className="artisanal-card p-12 text-center border-dashed border-2 flex flex-col items-center justify-center">
            <FileText size={48} className="text-brand-muted/30 mb-4" />
            <h3 className="text-xl font-serif text-brand-olive mb-2">Nenhum orçamento encontrado</h3>
            <p className="text-brand-muted max-w-xs mb-6 italic">Comece a calcular custos e preços de venda para seus bordados agora mesmo.</p>
            <Button onClick={() => navigate('/calculator')} variant="outline" className="border-brand-caramel text-brand-caramel hover:bg-brand-caramel/10 rounded-full px-8">
              Criar Primeiro Orçamento
            </Button>
          </Card>
        ) : (
          <div className="grid gap-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="artisanal-card overflow-hidden"
            >
              <Table>
                <TableHeader className="bg-brand-sand/70">
                  <TableRow className="border-brand-sand border-b-2">
                    <TableHead className="font-black uppercase tracking-widest text-base text-brand-dark">Projeto</TableHead>
                    <TableHead className="hidden md:table-cell font-black uppercase tracking-widest text-base text-brand-dark">Data</TableHead>
                    <TableHead className="font-black uppercase tracking-widest text-base text-brand-dark">Custo Produção</TableHead>
                    <TableHead className="font-black uppercase tracking-widest text-base text-brand-dark">Valor de Venda</TableHead>
                    <TableHead className="text-right font-black uppercase tracking-widest text-base text-brand-dark">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotes.map((quote) => (
                    <TableRow key={quote.id} className="border-brand-sand border-b hover:bg-brand-sand/20 transition-colors">
                      <TableCell className="font-bold text-brand-dark">
                        <div className="flex flex-col">
                          <span className="font-serif text-2xl">{quote.projectName}</span>
                          <span className="text-base text-brand-dark md:hidden uppercase tracking-wider font-extrabold">
                            {new Date(quote.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xl text-brand-dark font-black">
                        {new Date(quote.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-xl font-black text-brand-dark">
                        R$ {Number(quote.totalCost || 0).toFixed(2)}
                      </TableCell>
                      <TableCell className="font-black text-brand-olive text-2xl">
                        R$ {Number(quote.finalPrice || 0).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-brand-caramel hover:text-brand-caramel hover:bg-brand-caramel/10 rounded-full"
                            onClick={() => navigate(`/calculator?edit=${quote.id}`)}
                          >
                            <FileText size={18} />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-full"
                            onClick={() => handleDelete(quote)}
                          >
                            <Trash2 size={18} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </motion.div>
          </div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-4 py-8 border-t-2 border-brand-sand/50 text-center">
        <p className="text-brand-olive font-cursive text-2xl">
          Feito por Diane Artes &copy; 2026
        </p>
      </footer>

      <ConfirmModal
        isOpen={!!quoteToDelete}
        onClose={() => !isDeleting && setQuoteToDelete(null)}
        onConfirm={confirmDeleteQuote}
        loading={isDeleting}
        title="Excluir Orçamento?"
        description={
          quoteToDelete ? (
            <span>
              Tem certeza que deseja excluir o orçamento de{' '}
              <strong className="text-brand-dark">{quoteToDelete.projectName}</strong>
              {quoteToDelete.clientName ? ` (Cliente: ${quoteToDelete.clientName})` : ''}?
            </span>
          ) : ''
        }
        confirmText="Sim, Excluir Orçamento"
        cancelText="Cancelar"
      />

      <ManualModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
      />
    </div>
  );
}
