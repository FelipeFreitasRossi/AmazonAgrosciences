import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext.tsx';
import { ApiError } from '@/services/api.ts';

interface Props {
  onExport: () => Promise<void>;
  label?: string;
  /** Mensagem do aviso de sucesso. */
  successMessage?: string;
  variant?: 'secondary' | 'ghost' | 'primary';
}

/** Botão que baixa uma planilha Excel gerada pelo servidor. */
export default function ExportButton({
  onExport,
  label = 'Exportar Excel',
  successMessage = 'A planilha foi baixada.',
  variant = 'secondary',
}: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      await onExport();
      toast.success('Planilha gerada', successMessage);
    } catch (err) {
      toast.error('Não foi possível exportar', err instanceof ApiError ? err.message : 'Tente novamente em instantes.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className={`btn btn-${variant}`} onClick={run} disabled={busy} title="Baixar planilha Excel (.xlsx)">
      {busy ? <span className="spinner" aria-hidden /> : <FileSpreadsheet size={17} aria-hidden />}
      {busy ? 'Gerando...' : label}
    </button>
  );
}
