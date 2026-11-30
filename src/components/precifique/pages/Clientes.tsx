import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Button } from "@/components/precifique/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/precifique/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/precifique/components/ui/dialog";
import { Input } from "@/components/precifique/components/ui/input";
import { Label } from "@/components/precifique/components/ui/label";
import { Textarea } from "@/components/precifique/components/ui/textarea";
import { Plus, Edit, Trash2, Phone, Mail } from "lucide-react";
import { supabase } from "@/components/precifique/integrations/supabase/client";
import { toast } from "sonner";

const db = supabase as any;

interface Cliente {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  dataNascimento: string;
  endereco: string;
  outrasInformacoes: string;
  logo: string;
}

export default function Clientes() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null);
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    telefone: "",
    cidade: "",
    dataNascimento: "",
    endereco: "",
    outrasInformacoes: "",
    logo: "",
  });

  const carregarClientes = async () => {
    setLoading(true);
    const { data, error } = await db.from("clientes").select("*").order("nome");
    if (error) {
      toast.error("Erro ao carregar clientes: " + error.message);
      setLoading(false);
      return;
    }
    setClientes(
      (data || []).map((c: any) => ({
        id: c.id,
        nome: c.nome,
        email: c.email || "",
        telefone: c.telefone || "",
        cidade: c.cidade || "",
        dataNascimento: c.data_nascimento || "",
        endereco: c.endereco || "",
        outrasInformacoes: c.outras_informacoes || "",
        logo: c.logo_url || "",
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    carregarClientes();
  }, []);

  const resetForm = () => {
    setFormData({
      nome: "",
      email: "",
      telefone: "",
      cidade: "",
      dataNascimento: "",
      endereco: "",
      outrasInformacoes: "",
      logo: "",
    });
    setClienteEditando(null);
  };

  const handleOpenDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditar = (cliente: Cliente) => {
    setClienteEditando(cliente);
    setFormData({
      nome: cliente.nome,
      email: cliente.email,
      telefone: cliente.telefone,
      cidade: cliente.cidade,
      dataNascimento: cliente.dataNascimento,
      endereco: cliente.endereco,
      outrasInformacoes: cliente.outrasInformacoes,
      logo: cliente.logo,
    });
    setIsDialogOpen(true);
  };

  const handleLogoUpload = async (file: File) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return "";
    const reader = new FileReader();
    return new Promise<string>((resolve) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  };

  const handleSalvar = async () => {
    if (!formData.nome.trim()) {
      toast.error("Informe o nome do cliente");
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Você precisa estar logado");
      return;
    }

    const payload: any = {
      nome: formData.nome,
      email: formData.email,
      telefone: formData.telefone,
      cidade: formData.cidade,
      data_nascimento: formData.dataNascimento || null,
      endereco: formData.endereco,
      outras_informacoes: formData.outrasInformacoes,
      logo_url: formData.logo,
    };

    if (clienteEditando) {
      const { error } = await db.from("clientes").update(payload).eq("id", clienteEditando.id);
      if (error) {
        toast.error("Erro ao atualizar: " + error.message);
        return;
      }
      toast.success("Cliente atualizado!");
    } else {
      payload.user_id = user.id;
      const { error } = await db.from("clientes").insert(payload);
      if (error) {
        toast.error("Erro ao salvar: " + error.message);
        return;
      }
      toast.success("Cliente cadastrado!");
    }

    setIsDialogOpen(false);
    resetForm();
    carregarClientes();
  };

  const handleExcluir = async (id: string) => {
    const { error } = await db.from("clientes").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir: " + error.message);
      return;
    }
    setClientes(clientes.filter(c => c.id !== id));
    toast.success("Cliente excluído");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1e3836]">Clientes</h2>
        <Button className="gap-2 bg-[#d96b27] hover:bg-[#c65d1d] text-white font-semibold rounded-xl px-5 py-2.5 shadow-sm" onClick={handleOpenDialog}>
          <Plus className="h-4 w-4" />
          Novo Cliente
        </Button>
      </div>

      <Card className="bg-white border border-[#e2ebe3] rounded-2xl shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="text-[#1e3836] font-bold text-lg">Clientes Cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12 text-[#607d7b]">Carregando...</div>
          ) : clientes.length === 0 ? (
            <div className="text-center py-12 text-[#607d7b]">
              <p className="font-medium">Nenhum cliente cadastrado</p>
              <p className="text-sm mt-1">Clique em "Novo Cliente" para começar</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-[#e2ede4] border-b border-[#d2e0d4]">
                  <TableHead className="font-bold text-[#1e3836]">Nome</TableHead>
                  <TableHead className="font-bold text-[#1e3836]">E-mail</TableHead>
                  <TableHead className="font-bold text-[#1e3836]">Telefone</TableHead>
                  <TableHead className="font-bold text-[#1e3836]">Cidade</TableHead>
                  <TableHead className="text-right font-bold text-[#1e3836]">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientes.map((cliente) => (
                  <TableRow key={cliente.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {cliente.logo && (
                          <img src={cliente.logo} alt="" className="w-8 h-8 rounded-full object-cover" />
                        )}
                        {cliente.nome}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        {cliente.email || "-"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        {cliente.telefone || "-"}
                      </span>
                    </TableCell>
                    <TableCell>{cliente.cidade || "-"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button variant="ghost" size="icon" onClick={() => handleEditar(cliente)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleExcluir(cliente.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[550px] bg-[#e8f5f3] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold !text-black">
              {clienteEditando ? "Editar Cliente" : "Novo Cliente"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input
                  value={formData.telefone}
                  onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Cidade</Label>
                <Input
                  value={formData.cidade}
                  onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
              <div className="space-y-2">
                <Label>Data de Nascimento</Label>
                <Input
                  type="date"
                  value={formData.dataNascimento}
                  onChange={(e) => setFormData({ ...formData, dataNascimento: e.target.value })}
                  className="bg-white border-gray-300"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Endereço</Label>
              <Textarea
                value={formData.endereco}
                onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            <div className="space-y-2">
              <Label>Outras Informações</Label>
              <Textarea
                value={formData.outrasInformacoes}
                onChange={(e) => setFormData({ ...formData, outrasInformacoes: e.target.value })}
                className="bg-white border-gray-300"
              />
            </div>

            <div className="space-y-2">
              <Label>Logo do Cliente (Opcional - Para Orçamentos/Recibos)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const dataUrl = await handleLogoUpload(file);
                    setFormData({ ...formData, logo: dataUrl });
                  }
                }}
                className="cursor-pointer bg-white border-gray-300"
              />
              {formData.logo && (
                <img src={formData.logo} alt="Logo" className="w-16 h-16 object-contain mt-2" />
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSalvar}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
