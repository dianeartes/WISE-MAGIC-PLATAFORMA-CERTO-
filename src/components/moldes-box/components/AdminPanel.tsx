import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, UserX, UserCheck, Shield, ShieldCheck, Download, Smartphone, Trash2 } from 'lucide-react';

export const AdminPanel: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const exportToCSV = () => {
    const headers = ['Nome', 'Email', 'WhatsApp', 'Status', 'Nivel', 'Ultimo Login'];
    const rows = users.map(u => [
      u.displayName || 'Sem nome',
      u.email,
      u.whatsapp || 'N/A',
      u.isAuthorized ? 'Autorizada' : 'Bloqueada',
      u.role === 'admin' ? 'Admin' : 'Artesã',
      u.lastLogin?.toDate ? u.lastLogin.toDate().toLocaleString('pt-BR') : 'N/A'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `contatos_atelier_${new Date().toLocaleDateString()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    const q = collection(db, 'users');
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const usersData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        // Sort in memory so documents without lastLogin are never omitted by Firestore
        usersData.sort((a: any, b: any) => {
          const timeA = a.lastLogin?.toMillis
            ? a.lastLogin.toMillis()
            : a.createdAt?.toMillis
            ? a.createdAt.toMillis()
            : 0;
          const timeB = b.lastLogin?.toMillis
            ? b.lastLogin.toMillis()
            : b.createdAt?.toMillis
            ? b.createdAt.toMillis()
            : 0;
          return timeB - timeA;
        });
        setUsers(usersData);
        setLoading(false);
      },
      (error) => {
        console.error("Erro ao carregar lista de usuários:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const toggleAuthorization = async (userId: string, currentState: boolean) => {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { isAuthorized: !currentState });
  };

  const toggleRole = async (userId: string, currentRole: string) => {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { role: currentRole === 'admin' ? 'user' : 'admin' });
  };

  const deleteUser = async (userId: string, userEmail: string) => {
    if (window.confirm(`Tem certeza que deseja excluir a usuária ${userEmail || 'selecionada'}? Esta ação não pode ser desfeita.`)) {
      try {
        const userRef = doc(db, 'users', userId);
        await deleteDoc(userRef);
      } catch (error) {
        console.error('Erro ao excluir usuária:', error);
      }
    }
  };

  if (loading) return <div className="p-8 text-center font-bold text-marrom">Carregando usuários...</div>;

  return (
    <div className="space-y-6">
      <Card className="border-marrom/10 shadow-xl">
        <CardHeader className="bg-marrom text-creme rounded-t-xl flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-2xl flex items-center gap-2">
              <ShieldCheck className="w-8 h-8 text-verde" />
              Controle de Usuários
            </CardTitle>
            <CardDescription className="text-creme/70 font-bold text-base">Gerencie quem tem acesso à sua calculadora.</CardDescription>
          </div>
          <Button 
            onClick={exportToCSV}
            className="bg-verde text-marrom hover:bg-verde/80 font-black text-sm uppercase rounded-xl h-12 px-6"
          >
            <Download className="w-5 h-5 mr-2" />
            Exportar Contatos
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-creme text-marrom uppercase tracking-widest text-sm font-black">
                  <th className="p-5 border-b border-marrom/10">Usuária</th>
                  <th className="p-5 border-b border-marrom/10">E-mail</th>
                  <th className="p-5 border-b border-marrom/10">Contato</th>
                  <th className="p-5 border-b border-marrom/10">Status</th>
                  <th className="p-5 border-b border-marrom/10">Nível</th>
                  <th className="p-5 border-b border-marrom/10">Ações</th>
                </tr>
              </thead>
              <tbody className="text-marrom">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-creme/50 border-b border-marrom/5 transition-colors">
                    <td className="p-5">
                      <div className="flex items-center gap-4">
                        {u.photoURL ? (
                          <img src={u.photoURL} className="w-10 h-10 rounded-full border border-marrom/10" alt="" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-verde/20 flex items-center justify-center text-xs font-black">
                            {u.displayName?.charAt(0)}
                          </div>
                        )}
                        <span className="font-bold text-lg">{u.displayName}</span>
                      </div>
                    </td>
                    <td className="p-5 text-base font-bold text-marrom/70">{u.email}</td>
                    <td className="p-5">
                      {u.whatsapp ? (
                         <a 
                            href={`https://wa.me/55${u.whatsapp.replace(/\D/g,'')}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-verde hover:text-verde/80 font-black transition-colors"
                         >
                            <Smartphone className="w-5 h-5" />
                            {u.whatsapp}
                         </a>
                      ) : (
                         <span className="text-marrom/30 font-bold italic text-sm">Não informado</span>
                      )}
                    </td>
                    <td className="p-5">
                      {u.isAuthorized ? (
                        <div className="flex items-center gap-1 text-verde text-sm font-black uppercase">
                          <CheckCircle2 className="w-5 h-5" /> Autorizada
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-red-500 text-sm font-black uppercase">
                          <XCircle className="w-5 h-5" /> Bloqueada
                        </div>
                      )}
                    </td>
                    <td className="p-5">
                      <div className={`inline-flex items-center px-4 py-1.5 rounded-full text-sm font-black uppercase border ${u.role === 'admin' ? 'bg-marrom text-creme border-marrom' : 'bg-verde/10 text-marrom border-verde/20'}`}>
                        {u.role === 'admin' ? 'Admin' : 'Artesã'}
                      </div>
                    </td>
                    <td className="p-5">
                      <div className="flex items-center gap-3">
                        <Button 
                          size="sm" 
                          variant={u.isAuthorized ? "outline" : "default"}
                          onClick={() => toggleAuthorization(u.id, u.isAuthorized)}
                          className={`h-11 px-6 rounded-xl text-sm font-black ${u.isAuthorized ? 'text-red-500 border-red-200 hover:bg-red-50' : 'bg-verde text-marrom hover:bg-verde/80'}`}
                        >
                          {u.isAuthorized ? <UserX className="w-5 h-5 mr-2" /> : <UserCheck className="w-5 h-5 mr-2" />}
                          {u.isAuthorized ? 'Bloquear' : 'Autorizar'}
                        </Button>
                        {/* Only allow changing role if it's not the bootstrap admin */}
                        {u.email !== 'dianearts58@gmail.com' && (
                          <>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => toggleRole(u.id, u.role)}
                              className="h-11 px-6 rounded-xl text-sm font-black hover:bg-marrom/5"
                            >
                              <Shield className="w-5 h-5 mr-2" />
                              Mudar Nível
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => deleteUser(u.id, u.email)}
                              className="h-11 px-3 rounded-xl text-sm font-black text-red-500 hover:text-red-700 hover:bg-red-50"
                              title="Excluir Usuária"
                            >
                              <Trash2 className="w-5 h-5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
