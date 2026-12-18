import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import ui from '../../constants/ui.json';
import { useScrollLock } from '../../hooks/useScrollLock';
import { initFocusModalityTracker, isKeyboardModality } from '../../utils/focusModality';

interface ModalProps {
  isOpen: boolean;
  maxWidthClass?: string;
  ariaLabel?: string;
  onClose?: () => void;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  isOpen,
  maxWidthClass = 'max-w-lg',
  ariaLabel = ui.common.confirmDialog.defaultTitle,
  onClose,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const openedViaKeyboardRef = useRef(false);
  useScrollLock(isOpen);

  useEffect(() => {
    initFocusModalityTracker();
  }, []);

  useEffect(() => {
    if (isOpen) {
      openedViaKeyboardRef.current = isKeyboardModality();
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      panelRef.current?.focus({ preventScroll: true });
    } else if (previousFocusRef.current) {
      if (openedViaKeyboardRef.current) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
      previousFocusRef.current = null;
      openedViaKeyboardRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !onClose) return;
    const handleEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const focusables = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    ).filter((el) => el.tabIndex !== -1 && el.offsetParent !== null);

    if (focusables.length === 0) {
      e.preventDefault();
      panelRef.current.focus();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-950/75 p-4"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto overscroll-contain rounded-2xl bg-white p-6 shadow-xl outline-none`}
      >
        {children}
      </div>
    </div>
  );
}
