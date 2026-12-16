import { useEffect, useId, useState, type FormEvent } from 'react';
import { TIPOS_BIDON } from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { Bidon, TipoBidon } from '../../types';
import {
  Modal,
  MODAL_GRID_2_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
} from '../ui/Modal';
import { ModalFormError, ModalFormFooter } from './modalShared';

export interface BidonCatalogoModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: Bidon | null;
}

interface BidonCatalogoFormState {
  Codigo: string;
  Nombre: string;
  Tipo_Bidon: TipoBidon;
  ID_Encargado: string;
}

function createInitialState(initialData?: Bidon | null): BidonCatalogoFormState {
  if (initialData) {
    return {
      Codigo: initialData.Codigo,
      Nombre: initialData.Nombre,
      Tipo_Bidon: initialData.Tipo_Bidon,
      ID_Encargado: initialData.ID_Encargado,
    };
  }

  return {
    Codigo: '',
    Nombre: '',
    Tipo_Bidon: TIPOS_BIDON[0],
    ID_Encargado: '',
  };
}

export function BidonCatalogoModal({
  open,
  onClose,
  initialData,
}: BidonCatalogoModalProps): React.JSX.Element | null {
  const { data, createBidon, updateBidon } = useAppContext();
  const formId = useId();
  const isEditing = Boolean(initialData);

  const [form, setForm] = useState<BidonCatalogoFormState>(() =>
    createInitialState(initialData),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setForm(createInitialState(initialData));
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialData]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    if (!form.Codigo.trim()) {
      setError('El código del bidón es obligatorio.');
      return;
    }
    if (!form.Nombre.trim()) {
      setError('El nombre del bidón es obligatorio.');
      return;
    }

    const payload = {
      Codigo: form.Codigo.trim(),
      Nombre: form.Nombre.trim(),
      Tipo_Bidon: form.Tipo_Bidon,
      ID_Encargado: form.ID_Encargado,
    };

    setSubmitting(true);
    try {
      if (initialData) {
        await updateBidon({
          ...payload,
          ID_Bidon: initialData.ID_Bidon,
        });
      } else {
        await createBidon(payload);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el bidón.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Editar bidón ${initialData?.Codigo ?? ''}` : 'Nuevo bidón'}
      subtitle="Catálogo de bidones portátiles y responsable asignado."
      size="md"
      disableBackdropClose={submitting}
      footer={
        <ModalFormFooter
          onClose={onClose}
          submitting={submitting}
          isEditing={isEditing}
          formId={formId}
        />
      }
    >
      <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="font-sans">
        <ModalFormError message={error} />

        <div className={MODAL_GRID_2_CLASS}>
          <div>
            <label htmlFor={`${formId}-codigo`} className={MODAL_LABEL_CLASS}>
              Código *
            </label>
            <input
              id={`${formId}-codigo`}
              type="text"
              required
              value={form.Codigo}
              onChange={(e) => setForm((prev) => ({ ...prev, Codigo: e.target.value }))}
              placeholder="Ej. BID-04"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-tipo`} className={MODAL_LABEL_CLASS}>
              Tipo de combustible
            </label>
            <select
              id={`${formId}-tipo`}
              value={form.Tipo_Bidon}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, Tipo_Bidon: e.target.value as TipoBidon }))
              }
              className={MODAL_INPUT_CLASS}
            >
              {TIPOS_BIDON.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-nombre`} className={MODAL_LABEL_CLASS}>
              Nombre o ubicación *
            </label>
            <input
              id={`${formId}-nombre`}
              type="text"
              required
              value={form.Nombre}
              onChange={(e) => setForm((prev) => ({ ...prev, Nombre: e.target.value }))}
              placeholder="Ej. Bidón Obra Altozano 200L"
              className={MODAL_INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-encargado`} className={MODAL_LABEL_CLASS}>
              Encargado responsable
            </label>
            <select
              id={`${formId}-encargado`}
              value={form.ID_Encargado}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, ID_Encargado: e.target.value }))
              }
              className={MODAL_INPUT_CLASS}
            >
              <option value="">Sin asignar</option>
              {data.choferes.map((chofer) => (
                <option key={chofer.ID_Chofer} value={chofer.ID_Chofer}>
                  {chofer.Nombre_Completo} ({chofer.Area})
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}
