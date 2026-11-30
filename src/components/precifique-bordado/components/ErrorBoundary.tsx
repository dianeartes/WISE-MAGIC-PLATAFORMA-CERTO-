import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public props: Props;
  public state: State;

  constructor(props: Props) {
    super(props);
    this.props = props;
    this.state = {
      hasError: false
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-brand-beige flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl border-2 border-brand-sand text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-sm">
              <AlertCircle size={32} />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-serif font-bold text-brand-olive">
                Ops, algo inesperado aconteceu
              </h2>
              <p className="text-sm text-brand-muted font-sans leading-relaxed">
                Não se preocupe, seus dados estão seguros! Clique no botão abaixo para recarregar ou voltar para o início.
              </p>
              {this.state.error?.message && (
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-[11px] text-stone-600 font-mono text-left overflow-auto max-h-24">
                  {this.state.error.message}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <Button
                onClick={() => window.location.reload()}
                className="w-full bg-[#2E7D32] hover:bg-[#1B5E20] text-white font-bold h-12 rounded-2xl flex items-center justify-center gap-2 uppercase tracking-wide text-xs"
              >
                <RefreshCw size={16} />
                Recarregar Página
              </Button>
              <Button
                onClick={() => {
                  window.location.href = '/';
                }}
                variant="outline"
                className="w-full border-2 border-brand-sand text-brand-olive hover:bg-brand-sand/20 font-bold h-12 rounded-2xl flex items-center justify-center gap-2 uppercase tracking-wide text-xs"
              >
                <Home size={16} />
                Voltar ao Início
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
