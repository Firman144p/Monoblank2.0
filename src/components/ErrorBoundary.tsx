import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan pada aplikasi.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('MonoDesk ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.errorMessage;
      try {
        const obj = JSON.parse(this.state.errorMessage);
        if (obj && obj.error) {
          parsedMsg = `${obj.error} (${obj.operationType || 'operasi'} · ${obj.path || ''})`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen bg-[#06070B] text-[#FAFAFA] flex items-center justify-center p-6 relative">
          <div aria-hidden="true" className="glass-backdrop">
            <div className="glass-backdrop-orb-a" />
            <div className="glass-backdrop-orb-b" />
          </div>
          <div className="relative z-10 w-full max-w-md bento-card p-6 space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#FAFAFA] shrink-0" />
              <h2 className="text-base font-semibold">Terjadi Gangguan Layanan</h2>
            </div>
            <p className="text-sm text-[#8E8E93] leading-relaxed break-words">
              {parsedMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm btn-primary rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang MonoDesk
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
