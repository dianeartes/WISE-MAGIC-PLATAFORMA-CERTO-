import { Card, CardContent, CardHeader, CardTitle } from "@/components/precifique/components/ui/card";
import { Button } from "@/components/precifique/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/precifique/components/ui/dialog";
import { HelpCircle, MessageCircle, BookOpen, Video, Mail, Phone, Clock, CheckCircle } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { supabase } from "@/components/precifique/integrations/supabase/client";

interface TutorialVideo {
  id: string;
  titulo: string;
  descricao: string | null;
  youtube_url: string;
}

export default function Ajuda() {
  const suporteRef = useRef<HTMLDivElement>(null);
  const [videos, setVideos] = useState<TutorialVideo[]>([]);

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    const { data } = await supabase
      .from("tutorial_videos")
      .select("id, titulo, descricao, youtube_url")
      .eq("ativo", true)
      .order("ordem", { ascending: true });

    if (data) {
      setVideos(data);
    }
  };

  const getYouTubeEmbedUrl = (url: string) => {
    const videoId = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/)?.[1];
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
  };

  const scrollToSuporte = () => {
    suporteRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-2 text-[#1e3836]">Guia de Uso do Sistema</h2>
        <p className="text-[#607d7b]">Aprenda a usar todas as funcionalidades do sistema de gestão de ateliê</p>
      </div>

      {/* Cards de Tutoriais e Suporte */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Dialog>
          <DialogTrigger asChild>
            <Card className="text-center hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6">
                <div className="mx-auto p-3 rounded-full bg-primary/10 w-fit mb-3">
                  <Video className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold mb-1">Tutoriais em Vídeo</h3>
                <p className="text-sm text-muted-foreground">Aprenda visualmente</p>
              </CardContent>
            </Card>
          </DialogTrigger>
          <DialogContent className="bg-[#e8f5f3] max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="!text-black">Tutoriais em Vídeo</DialogTitle>
            </DialogHeader>
            {videos.length === 0 ? (
              <div className="text-center py-8">
                <Video className="h-16 w-16 text-primary mx-auto mb-4" />
                <p className="text-muted-foreground">Em breve! Estamos preparando tutoriais em vídeo para você.</p>
                <p className="text-sm text-muted-foreground mt-2">Fique atento às atualizações.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {videos.map((video) => {
                  const embedUrl = getYouTubeEmbedUrl(video.youtube_url);
                  return (
                    <div key={video.id} className="space-y-2">
                      <h4 className="font-semibold text-black">{video.titulo}</h4>
                      {video.descricao && (
                        <p className="text-sm text-muted-foreground">{video.descricao}</p>
                      )}
                      {embedUrl ? (
                        <div className="aspect-video rounded-lg overflow-hidden">
                          <iframe
                            src={embedUrl}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      ) : (
                        <a
                          href={video.youtube_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          Assistir no YouTube
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Card 
          className="text-center hover:shadow-lg transition-shadow cursor-pointer"
          onClick={scrollToSuporte}
        >
          <CardContent className="p-6">
            <div className="mx-auto p-3 rounded-full bg-primary/10 w-fit mb-3">
              <MessageCircle className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-semibold mb-1">Suporte</h3>
            <p className="text-sm text-muted-foreground">Fale conosco</p>
          </CardContent>
        </Card>
      </div>

      {/* 1. Escolhendo o Plano Ideal */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">1</span>
            Escolhendo o Plano Ideal
          </CardTitle>
          <p className="text-sm text-muted-foreground">Entenda qual plano é melhor para você</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold">Plano Básico - R$ 29/mês</h4>
            <p className="text-sm text-muted-foreground mb-2">Ideal para quem está começando:</p>
            <ul className="text-sm space-y-1 ml-4">
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Cadastro de produtos ilimitados</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Cadastro de clientes ilimitados</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Até 50 orçamentos por mês</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Relatórios simples</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Relatórios simples</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold">Plano Profissional - R$ 79/mês</h4>
            <p className="text-sm text-muted-foreground mb-2">Para ateliês em crescimento:</p>
            <ul className="text-sm space-y-1 ml-4">
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Produtos e clientes ilimitados</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Gestão completa de materiais</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Gestão completa de materiais</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Relatórios detalhados e gráficos</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Controle de vendas</li>
              <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Suporte prioritário</li>
            </ul>
          </div>
          <div className="bg-[#fffbe6] border border-[#f0e6b8] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">💡 Dica:</span> Comece com o Plano Básico e faça upgrade quando precisar de mais recursos!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 2. Como Fazer Cadastro e Login */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">2</span>
            Como Fazer Cadastro e Login
          </CardTitle>
          <p className="text-sm text-muted-foreground">Primeiros passos no sistema</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold mb-2">Criar sua conta:</h4>
            <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
              <li>Clique em "Criar conta" na página inicial</li>
              <li>Digite seu e-mail e crie uma senha segura</li>
              <li>Clique em "Cadastrar"</li>
              <li>Escolha seu plano (Básico ou Profissional)</li>
              <li>Faça o pagamento via Mercado Pago</li>
              <li>Pronto! Você já pode usar o sistema</li>
            </ol>
          </div>
          <div>
            <h4 className="font-semibold mb-2">Fazer login:</h4>
            <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
              <li>Digite seu e-mail e senha</li>
              <li>Clique em "Entrar"</li>
              <li>Você será direcionado para o Dashboard</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* 3. Como Cadastrar Materiais */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">3</span>
            Como Cadastrar Materiais
          </CardTitle>
          <p className="text-sm text-muted-foreground">Cadastre os materiais que você usa na produção</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
            <li>Clique em "Materiais" no menu</li>
            <li>Clique no botão "Novo Material"</li>
            <li>Escolha o tipo de material:
              <ul className="ml-6 mt-1 space-y-1">
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Simples:</strong> Materiais com preço por unidade (ex: botões, zíperes)</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Por Área:</strong> Materiais calculados por m² (ex: tecidos, couros)</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Sublimação:</strong> Para custos de sublimação (tinta, papel, energia)</li>
              </ul>
            </li>
            <li>Preencha as informações:
              <ul className="ml-6 mt-1 space-y-1">
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Nome:</strong> Ex: "Tecido Oxford"</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Unidade:</strong> metro, unidade, m², etc.</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Preço:</strong> Custo do material</li>
              </ul>
            </li>
            <li>Clique em "Salvar"</li>
          </ol>
          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">✅ Dica:</span> Cadastre todos os materiais antes de criar seus produtos para facilitar o cálculo de custos!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 4. Como Cadastrar Produtos */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">4</span>
            Como Cadastrar Produtos
          </CardTitle>
          <p className="text-sm text-muted-foreground">Adicione os produtos que você vende</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
            <li>Clique em "Produtos" no menu</li>
            <li>Clique no botão "Adicionar Produto"</li>
            <li>Preencha as informações:
              <ul className="ml-6 mt-1 space-y-1">
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Nome:</strong> Ex: "Vestido Floral"</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Descrição:</strong> Detalhes do produto</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Preço:</strong> Valor de venda</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Categoria:</strong> Ex: "Roupas", "Acessórios"</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Materiais:</strong> Componentes usados na produção</li>
              </ul>
            </li>
            <li>Clique em "Salvar"</li>
          </ol>
          <div className="bg-[#e8f5f3] border border-[#c8e6e0] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">✅ Dica:</span> Cadastre todos os seus produtos de uma vez para facilitar a criação de orçamentos!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 5. Como Cadastrar Clientes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">5</span>
            Como Cadastrar Clientes
          </CardTitle>
          <p className="text-sm text-muted-foreground">Organize seus clientes</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
            <li>Clique em "Clientes" no menu</li>
            <li>Clique no botão "Adicionar Cliente"</li>
            <li>Preencha as informações:
              <ul className="ml-6 mt-1 space-y-1">
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Nome:</strong> Nome completo do cliente</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>E-mail:</strong> Para contato</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Telefone:</strong> Para contato direto</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Endereço:</strong> (opcional)</li>
              </ul>
            </li>
            <li>Clique em "Salvar"</li>
          </ol>
          <div className="bg-[#fffbe6] border border-[#f0e6b8] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">📱 Dica:</span> Sempre peça o telefone do cliente para facilitar o contato!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 6. Como Criar Orçamentos */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">6</span>
            Como Criar Orçamentos
          </CardTitle>
          <p className="text-sm text-muted-foreground">Faça orçamentos profissionais para seus clientes</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
            <li>Clique em "Orçamentos" no menu</li>
            <li>Clique no botão "Novo Orçamento"</li>
            <li>Selecione o cliente (ou cadastre um novo)</li>
            <li>Adicione os produtos:
              <ul className="ml-6 mt-1 space-y-1">
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Clique em "Adicionar Produto"</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Escolha o produto da lista</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> Defina a quantidade</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> O valor total é calculado automaticamente</li>
              </ul>
            </li>
            <li>Adicione observações (opcional)</li>
            <li>Clique em "Salvar Orçamento"</li>
            <li>Você pode imprimir ou enviar por e-mail</li>
          </ol>
          <div className="bg-[#fff3e6] border border-[#f0d6b8] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">📝 Dica:</span> Revise sempre o orçamento antes de enviar para o cliente!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 7. Como Registrar Vendas */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">7</span>
            Como Registrar Vendas
          </CardTitle>
          <p className="text-sm text-muted-foreground">Controle todas as suas vendas</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
            <li>Clique em "Vendas" no menu</li>
            <li>Clique no botão "Nova Venda"</li>
            <li>Selecione o cliente</li>
            <li>Adicione os produtos vendidos</li>
            <li>Escolha a forma de pagamento</li>
            <li>Clique em "Finalizar Venda"</li>
            <li>A venda é registrada automaticamente nos relatórios</li>
          </ol>
        </CardContent>
      </Card>

      {/* 8. Como Ver Relatórios */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="bg-primary text-primary-foreground px-2 py-0.5 rounded text-sm">8</span>
            Como Ver Relatórios
          </CardTitle>
          <p className="text-sm text-muted-foreground">Acompanhe o desempenho do seu ateliê</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="text-sm space-y-1 ml-4 list-decimal list-inside">
            <li>Clique em "Relatórios" no menu</li>
            <li>Escolha o tipo de relatório:
              <ul className="ml-6 mt-1 space-y-1">
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Vendas:</strong> Total de vendas por período</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Produtos:</strong> Produtos mais vendidos</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Clientes:</strong> Clientes mais frequentes</li>
                <li className="flex items-center gap-2"><span className="text-muted-foreground">•</span> <strong>Financeiro:</strong> Receitas e despesas</li>
              </ul>
            </li>
            <li>Selecione o período (dia, semana, mês, ano)</li>
            <li>Veja os gráficos e dados</li>
          </ol>
          <div className="bg-[#e6f3ff] border border-[#b8d6f0] rounded-lg p-3">
            <p className="text-sm !text-black">
              <span className="font-semibold">📊 Dica:</span> Consulte os relatórios semanalmente para acompanhar o crescimento do seu negócio!
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Dúvidas Frequentes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-primary" />
            Dúvidas Frequentes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold">Como cancelo minha assinatura?</h4>
            <p className="text-sm text-muted-foreground">Acesse "Configurações" e clique em "Gerenciar Assinatura".</p>
          </div>
          <div>
            <h4 className="font-semibold">Meus dados estão seguros?</h4>
            <p className="text-sm text-muted-foreground">Sim! Todos os dados são armazenados com segurança e os pagamentos são processados de forma segura.</p>
          </div>
          <div>
            <h4 className="font-semibold">Posso usar em mais de um dispositivo?</h4>
            <p className="text-sm text-muted-foreground">Sim! Você pode acessar o sistema de qualquer dispositivo (computador, tablet, celular) usando seu e-mail e senha.</p>
          </div>
        </CardContent>
      </Card>

      {/* Precisa de Ajuda? */}
      <Card ref={suporteRef}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-primary" />
            Precisa de Ajuda?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Se você ainda tem dúvidas ou precisa de ajuda, entre em contato conosco:</p>
          <div className="space-y-2">
            <a 
              href="mailto:dianearts58@gmail.com" 
              className="flex items-center gap-2 text-sm hover:text-primary transition-colors"
            >
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span>Enviar E-mail</span>
            </a>
            <a 
              href="https://wa.me/5586995614665" 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm hover:text-primary transition-colors"
            >
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span>Falar pelo WhatsApp</span>
            </a>
            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>Horário de atendimento: Segunda a Sexta, 9h às 18h</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
