import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Ocorreu um erro inesperado.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-6 text-center text-zinc-200">
          <h2 className="font-display text-lg font-semibold text-white">
            Não foi possível exibir a página
          </h2>
          <p className="mt-2 max-w-md text-xs text-zinc-400">
            Verifique sua conexão ou as permissões do Firebase e tente novamente.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
          >
            Recarregar página
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
