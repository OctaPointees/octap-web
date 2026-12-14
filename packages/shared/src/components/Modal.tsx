import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Dialog } from '@base-ui/react/dialog';
import { X } from 'phosphor-react';
import { useEffect, useId, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { Button } from './Button';
import { cn } from '../utils';
import { t } from '../i18n';

const backdrop =
  'fixed inset-0 z-50 bg-black/40 transition-opacity duration-(--motion-base) ease-enter data-ending-style:duration-(--motion-fast) data-starting-style:opacity-0 data-ending-style:opacity-0';
/** Capped by its size on smaller screens; half the window on wide ones (`xl` and up). */
const popup =
  'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-3rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-box bg-base-100 shadow-2xl outline-none transition-[scale,opacity] duration-(--motion-base) ease-enter data-ending-style:duration-(--motion-fast) xl:w-1/2 xl:max-w-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0';

type ModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Added to the dialog, such as a fixed width where half a wide window is too much. */
  className?: string;
  /** Runs once the close animation has finished: the time to clear what the dialog showed. */
  onExited?: () => void;
};

// The larger sizes keep their width where half the window would be narrower.
const SIZES = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-xl xl:min-w-xl',
  xl: 'max-w-2xl xl:min-w-2xl',
};

/**
 * A centered dialog built on Base UI: it animates in and out, traps focus, closes on Escape and
 * the backdrop, and has dialog semantics.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  onExited,
  className,
}: ModalProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => onOpenChange(o)}
      onOpenChangeComplete={(o) => !o && onExited?.()}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={backdrop} />
        <Dialog.Popup className={cn(popup, SIZES[size], className)}>
          <div className="flex items-start justify-between gap-4 border-b border-base-300 p-5">
            <div>
              <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="mt-1 text-sm opacity-70">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Button
              className="btn-ghost btn-sm btn-square min-w-0"
              aria-label={t('components.modal.close')}
              onClick={() => onOpenChange(false)}
            >
              <X size={18} />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
          {footer && (
            <div className="flex justify-end gap-2 border-t border-base-300 p-4">{footer}</div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * `translate-x-(--panel-shift)` moves a panel left while others are stacked on it (see
 * `useStackDepth`); the slide in and out overrides it while it plays.
 */
const panel =
  'fixed inset-y-0 right-0 z-50 flex h-dvh w-full flex-col bg-base-100 shadow-2xl outline-none translate-x-(--panel-shift) transition-transform duration-(--motion-slow) ease-drawer data-ending-style:duration-(--motion-base) data-starting-style:translate-x-full data-ending-style:translate-x-full';

/** How far each panel above moves the one under it to the left. */
const STACK_SHIFT_REM = 2;

/**
 * The side panels open right now, oldest first. Kept outside React so panels that aren't nested in
 * each other's tree (a member opened from the assistant, say) still know about each other.
 */
let openPanels: string[] = [];
const stackListeners = new Set<() => void>();
const subscribeStack = (listener: () => void) => {
  stackListeners.add(listener);
  return () => stackListeners.delete(listener);
};
const readStack = () => openPanels;
const setStack = (next: string[]) => {
  openPanels = next;
  stackListeners.forEach((listener) => listener());
};

/**
 * How many side panels are open on top of this one: 0 for the top one. It joins the stack when it
 * opens and leaves as it starts to close, so the ones under it slide back as it slides away.
 */
function useStackDepth(open: boolean) {
  const id = useId();
  useEffect(() => {
    if (!open) return;
    setStack([...openPanels, id]);
    return () => setStack(openPanels.filter((panelId) => panelId !== id));
  }, [open, id]);
  const stack = useSyncExternalStore(subscribeStack, readStack, readStack);
  const index = stack.indexOf(id);
  return index < 0 ? 0 : stack.length - 1 - index;
}

/**
 * A dialog that slides in from the right and takes the full height, for forms too large for a
 * centered modal. The header and footer stay put; only the body scrolls, and only when the
 * screen is too small for it. Opened over another side panel, it moves that one 2rem to the
 * left, so its edge shows behind the new one; a third moves each one under it further.
 */
export function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  footerClassName,
  headerActions,
}: Omit<ModalProps, 'size' | 'onExited'> & {
  className?: string;
  /** Buttons beside the close button, such as a toggle for a wider panel. */
  headerActions?: ReactNode;
  /** Added to the footer bar, such as `border-t-0` for a footer that should flow into the body. */
  footerClassName?: string;
}) {
  const depth = useStackDepth(open);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => onOpenChange(o)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={backdrop} />
        <Dialog.Popup
          className={cn(panel, 'max-w-5xl', className)}
          style={{ '--panel-shift': `${-STACK_SHIFT_REM * depth}rem` } as CSSProperties}
        >
          <div className="flex items-start justify-between gap-4 border-b border-base-300 px-6 py-4">
            <div>
              <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="mt-0.5 text-sm opacity-70">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {headerActions}
              <Button
                className="btn-ghost btn-sm btn-square min-w-0"
                aria-label={t('components.modal.close')}
                onClick={() => onOpenChange(false)}
              >
                <X size={18} />
              </Button>
            </div>
          </div>
          <div data-panel-body className="flex-1 overflow-y-auto px-6 py-3">
            {children}
          </div>
          {footer && (
            <div
              className={cn(
                'flex justify-end gap-2 border-t border-base-300 px-6 py-3',
                footerClassName,
              )}
            >
              {footer}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type ConfirmProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'error' | 'warning';
  loading?: boolean;
  onConfirm: () => void;
  /** Turns the confirm button off, such as when what it would act on has changed. */
  confirmDisabled?: boolean;
  children?: ReactNode;
};

/** An alert dialog that asks the user to confirm or cancel an action. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = t('components.modal.confirm'),
  tone = 'primary',
  loading,
  onConfirm,
  confirmDisabled = false,
  children,
}: ConfirmProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => onOpenChange(o)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={backdrop} />
        <AlertDialog.Popup className={cn(popup, 'max-w-md gap-4 p-5')}>
          <AlertDialog.Title className="text-lg font-bold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="text-sm opacity-75">
            {description}
          </AlertDialog.Description>
          {children}
          <div className="flex justify-end gap-2">
            <Button className="btn-ghost" onClick={() => onOpenChange(false)}>
              {t('components.modal.cancel')}
            </Button>
            <Button
              className={cn({
                'btn-primary': tone === 'primary',
                'btn-error': tone === 'error',
                'btn-warning': tone === 'warning',
              })}
              loading={loading}
              disabled={confirmDisabled}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
