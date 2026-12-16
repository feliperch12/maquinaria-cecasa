import { useRef, useState, type ChangeEvent } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import type { AttachmentCategory } from '../../types';
import { parseAttachmentRef } from '../../utils/formatters';
import { AttachmentBadge } from './AttachmentBadge';
import { MODAL_INPUT_CLASS, MODAL_LABEL_CLASS } from './Modal';

export interface FileUploadFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  category: AttachmentCategory;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}

export function FileUploadField({
  id,
  label,
  value,
  onChange,
  category,
  placeholder = 'Folio, ruta o enlace de Google Drive',
  required = false,
  disabled = false,
}: FileUploadFieldProps): React.JSX.Element {
  const { uploadAttachment, readOnly, pushToast } = useAppContext();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const parsed = parseAttachmentRef(value);
  const isDisabled = disabled || readOnly || uploading;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    setLocalError(null);
    setUploading(true);
    try {
      const result = await uploadAttachment(file, category);
      onChange(result.fileUrl);
      pushToast('success', 'Archivo subido a Google Drive', result.fileName);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo subir el archivo.';
      setLocalError(message);
      pushToast('error', 'Error al subir archivo', message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className={MODAL_LABEL_CLASS}>
          {label}
          {required ? ' *' : ''}
        </label>
        <span className="text-[10px] text-[#58595B] dark:text-[#94A3B8]">
          PDF, JPG, PNG o WEBP · máx. 8 MB
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <input
          id={id}
          type="text"
          required={required}
          disabled={disabled || uploading}
          value={value}
          onChange={(e) => {
            setLocalError(null);
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          className={`${MODAL_INPUT_CLASS} min-w-0 flex-1`}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.18)] bg-[#EDF4F8] px-3 text-xs font-semibold text-[#003557] transition-colors hover:bg-[#003557] hover:text-white disabled:opacity-50 dark:border-[#1E7A9E]/35 dark:bg-[#0F273B] dark:text-[#BAE6FD] dark:hover:bg-[#1E7A9E] dark:hover:text-white"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Subiendo…</span>
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Subir archivo</span>
            </>
          )}
        </button>

        {value.trim() && !disabled && !uploading ? (
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              onChange('');
            }}
            title="Limpiar referencia"
            aria-label="Limpiar referencia de archivo"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#58595B] transition-colors hover:border-[#C62828]/40 hover:text-[#C62828] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {parsed.kind !== 'empty' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(0,53,87,0.08)] bg-[#F6F9FB] px-2.5 py-1.5 text-[11px] dark:border-[rgba(255,255,255,0.06)] dark:bg-[#192234]">
          <AttachmentBadge value={value} urlLabel="Abrir archivo guardado" />
          {parsed.kind === 'appsheet' ? (
            <span className="text-[10px] text-[#58595B] dark:text-[#94A3B8]">
              Ruta legacy de AppSheet conservada (sube un archivo para reemplazarla)
            </span>
          ) : null}
        </div>
      ) : null}

      {localError ? (
        <p className="text-[11px] font-medium text-[#C62828] dark:text-[#FCA5A5]">
          {localError}
        </p>
      ) : null}
    </div>
  );
}
