import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#13031F] flex items-center justify-center p-4 text-white font-sans">
          <div className="max-w-md w-full bg-[#1A052A] border border-[#BA66F2]/30 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] flex items-center justify-center text-white shadow-lg shadow-[#E615A8]/30">
              <AlertTriangle className="w-8 h-8 text-white" />
            </div>

            <h2 className="text-xl font-extrabold text-white">
              Wise Magic &bull; Meu Ateliê
            </h2>

            <p className="text-sm text-[#F2E5FF]/80 leading-relaxed">
              Detectamos uma oscilação na visualização. Não se preocupe, seus dados estão seguros!
            </p>

            <button
              onClick={this.handleReset}
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#BA137A] to-[#E615A8] hover:opacity-95 text-white font-extrabold text-sm shadow-lg shadow-[#BA137A]/30 flex items-center justify-center gap-2 cursor-pointer transition transform active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recarregar Painel</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
