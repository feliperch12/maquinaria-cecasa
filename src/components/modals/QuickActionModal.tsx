import { useState, type ComponentType } from 'react';
import { Container, Fuel, Receipt, Wrench } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { BidonRegistroModal } from './BidonRegistroModal';
import { CombustibleModal } from './CombustibleModal';
import { GastoModal } from './GastoModal';
import { MantenimientoModal } from './MantenimientoModal';

export interface QuickActionModalProps {
  open: boolean;
  onClose: () => void;
}

type QuickActionTarget = 'combustible' | 'gasto' | 'bidon' | 'mantenimiento';

interface QuickActionOption {
  id: QuickActionTarget;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const QUICK_ACTIONS: readonly QuickActionOption[] = [
  {
    id: 'combustible',
    title: 'Carga de Combustible',
    description: 'Registrar litros, precio por litro, odómetro y rendimiento de unidad.',
    icon: Fuel,
  },
  {
    id: 'gasto',
    title: 'Gasto / Reparación',
    description: 'Capturar refacciones, llantas, servicios, documentación o reparaciones.',
    icon: Receipt,
  },
  {
    id: 'bidon',
    title: 'Recarga de Bidón',
    description: 'Registrar recarga de combustible en bidones portátiles de obra.',
    icon: Container,
  },
  {
    id: 'mantenimiento',
    title: 'Mantenimiento',
    description: 'Documentar servicio preventivo o correctivo realizado en taller.',
    icon: Wrench,
  },
] as const;

export function QuickActionModal({
  open,
  onClose,
}: QuickActionModalProps): React.JSX.Element {
  const [activeTarget, setActiveTarget] = useState<QuickActionTarget | null>(null);

  const handleSelectAction = (target: QuickActionTarget): void => {
    onClose();
    setActiveTarget(target);
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Acción rápida"
        subtitle="Selecciona el tipo de movimiento operativo que deseas registrar."
        size="md"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 font-sans">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => handleSelectAction(action.id)}
                className="group flex flex-col items-start gap-2.5 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-4 text-left transition-colors hover:border-[#176180] hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:hover:border-[#1E7A9E] dark:hover:bg-[#0F273B] dark:focus-visible:ring-[#1E7A9E]"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors group-hover:bg-[#003557] group-hover:text-white dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#BAE6FD] dark:group-hover:bg-[#1E7A9E] dark:group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden={true} />
                </span>
                <div>
                  <span className="block text-sm font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                    {action.title}
                  </span>
                  <span className="mt-1 block text-xs leading-4 text-[#58595B] dark:text-[#94A3B8]">
                    {action.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>

      <CombustibleModal
        open={activeTarget === 'combustible'}
        onClose={() => setActiveTarget(null)}
      />
      <GastoModal
        open={activeTarget === 'gasto'}
        onClose={() => setActiveTarget(null)}
      />
      <BidonRegistroModal
        open={activeTarget === 'bidon'}
        onClose={() => setActiveTarget(null)}
      />
      <MantenimientoModal
        open={activeTarget === 'mantenimiento'}
        onClose={() => setActiveTarget(null)}
      />
    </>
  );
}
