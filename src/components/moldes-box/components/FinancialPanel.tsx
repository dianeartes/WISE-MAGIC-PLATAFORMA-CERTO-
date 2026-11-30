import React, { useEffect, useState, useMemo } from 'react';
import { collection, onSnapshot, addDoc, serverTimestamp, query, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { DollarSign, TrendingUp, Calendar, Trash2, PlusCircle, CheckCircle2 } from 'lucide-react';

export const FinancialPanel: React.FC = () => {
  const [sales, setSales] = useState<any[]>([]);
  const [newSale, setNewSale] = useState({ clientName: '', clientEmail: '', planName: 'Acesso Vitalício', amount: '37,00', paymentMethod: 'Pix' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'sales'), orderBy('date', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const salesData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: data.date?.toDate() || new Date(),
        };
      });
      setSales(salesData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const firstDayMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const firstDayYear = new Date(today.getFullYear(), 0, 1);

    const totalToday = sales.filter(s => s.date >= today).reduce((sum, s) => sum + s.amount, 0);
    const totalMonth = sales.filter(s => s.date >= firstDayMonth).reduce((sum, s) => sum + s.amount, 0);
    const totalYear = sales.filter(s => s.date >= firstDayYear).reduce((sum, s) => sum + s.amount, 0);
    const salesCountMonth = sales.filter(s => s.date >= firstDayMonth).length;

    return { totalToday, totalMonth, totalYear, salesCountMonth };
  }, [sales]);

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSale.clientName || !newSale.clientEmail || !newSale.amount) return;

    try {
      await addDoc(collection(db, 'sales'), {
        clientName: newSale.clientName,
        clientEmail: newSale.clientEmail,
        planName: newSale.planName,
        amount: parseFloat(newSale.amount.replace(',', '.')),
        paymentMethod: newSale.paymentMethod,
        date: serverTimestamp(),
        createdBy: auth.currentUser?.uid
      });
      setNewSale({ clientName: '', clientEmail: '', planName: 'Acesso Vitalício', amount: '37,00', paymentMethod: 'Pix' });
      alert("Venda registrada com sucesso!");
    } catch (error) {
      console.error(error);
      alert("Erro ao registrar venda.");
    }
  };

  const deleteSale = async (id: string) => {
    if (confirm("Deseja excluir este registro de venda?")) {
      await deleteDoc(doc(db, 'sales', id));
    }
  };

  if (loading) return <div className="p-8 text-center font-bold text-marrom">Carregando dados financeiros...</div>;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-white/20 rounded-lg"><DollarSign className="w-8 h-8" /></div>
              <span className="text-sm font-black uppercase opacity-70">Venda do Dia</span>
            </div>
            <p className="text-5xl font-black">R$ {stats.totalToday.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-sm uppercase font-black mt-3 opacity-60">Hoje, {new Date().toLocaleDateString('pt-BR')}</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-600 to-pink-700 text-white border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-white/20 rounded-lg"><TrendingUp className="w-8 h-8" /></div>
              <span className="text-sm font-black uppercase opacity-70">Total do Mês</span>
            </div>
            <p className="text-5xl font-black">R$ {stats.totalMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-sm uppercase font-black mt-3 opacity-60">{stats.salesCountMonth} vendas este mês</p>
          </CardContent>
        </Card>

        <Card className="bg-marrom text-white border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-white/20 rounded-lg"><Calendar className="w-8 h-8" /></div>
              <span className="text-sm font-black uppercase opacity-70">Total do Ano</span>
            </div>
            <p className="text-5xl font-black">R$ {stats.totalYear.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-sm uppercase font-black mt-3 opacity-40">Acumulado de 2026</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Register New Sale */}
        <Card className="border-marrom/10 shadow-xl overflow-hidden">
          <CardHeader className="bg-marrom text-creme px-8 py-6">
            <CardTitle className="text-2xl flex items-center gap-3">
              <PlusCircle className="w-6 h-6 text-verde" />
              Registrar Nova Venda
            </CardTitle>
          </CardHeader>
          <CardContent className="p-8">
            <form onSubmit={handleAddSale} className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase text-marrom/60 ml-2">Cliente</Label>
                  <Input 
                    placeholder="Nome do Cliente" 
                    value={newSale.clientName}
                    onChange={e => setNewSale({...newSale, clientName: e.target.value})}
                    className="h-12 rounded-xl border-marrom/30 bg-creme/20 text-marrom font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase text-marrom/60 ml-2">E-mail</Label>
                  <Input 
                    type="email"
                    placeholder="email@exemplo.com" 
                    value={newSale.clientEmail}
                    onChange={e => setNewSale({...newSale, clientEmail: e.target.value})}
                    className="h-12 rounded-xl border-marrom/30 bg-creme/20 text-marrom font-bold"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase text-marrom/60 ml-2">Valor (R$)</Label>
                  <Input 
                    value={newSale.amount}
                    onChange={e => setNewSale({...newSale, amount: e.target.value})}
                    className="h-12 rounded-xl border-marrom/30 bg-creme/20 text-marrom font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-black uppercase text-marrom/60 ml-2">Pagamento</Label>
                  <select 
                    className="w-full h-12 px-4 border border-marrom/30 rounded-xl text-base font-bold bg-creme/20 text-marrom"
                    value={newSale.paymentMethod}
                    onChange={e => setNewSale({...newSale, paymentMethod: e.target.value})}
                  >
                    <option>Pix</option>
                    <option>Cartão</option>
                    <option>Boleto</option>
                    <option>Outros</option>
                  </select>
                </div>
              </div>

              <Button type="submit" className="w-full bg-verde text-marrom font-black h-14 hover:bg-verde/80 rounded-2xl text-lg shadow-lg">
                Salvar Venda
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Sales History */}
        <Card className="border-marrom/10 shadow-xl overflow-hidden">
          <CardHeader className="bg-creme border-b border-marrom/10 px-8 py-6">
            <CardTitle className="text-2xl text-marrom flex items-center gap-3">
              <Calendar className="w-6 h-6 text-laranja" />
              Histórico Recente
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-[500px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <tbody className="text-marrom">
                {sales.map((s) => (
                  <tr key={s.id} className="border-b border-marrom/5 hover:bg-creme/30 transition-colors">
                    <td className="p-6">
                      <p className="text-lg font-black">{s.clientName}</p>
                      <p className="text-sm font-bold text-marrom/50">{s.date.toLocaleDateString('pt-BR')}</p>
                    </td>
                    <td className="p-6">
                      <div className="text-lg font-black text-verde">R$ {s.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                      <div className="text-xs uppercase font-black text-marrom/40 tracking-widest">{s.paymentMethod}</div>
                    </td>
                    <td className="p-6 text-right">
                      <Button variant="ghost" size="icon" onClick={() => deleteSale(s.id)} className="h-10 w-10 text-red-500 hover:bg-red-50 rounded-full">
                        <Trash2 className="w-5 h-5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
