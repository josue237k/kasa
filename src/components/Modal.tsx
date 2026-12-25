'use client';

import React, { useEffect, useId, useRef } from 'react';
import { UiIcon } from '@/lib/icons';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  wide?: boolean;
  children: React.ReactNode;
}

export default function Modal({ open, onClose, title, closeLabel, wide = false, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const backdropDownRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.setAttribute('closedby', 'any');

    if (open) {
      if (!el.open) {
        try {
          el.showModal();
        } catch {
          el.setAttribute('open', '');
        }
      }
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    const el = ref.current;
    if (!el || e.target !== el) {
      backdropDownRef.current = false;
      return;
    }
    const r = el.getBoundingClientRect();
    backdropDownRef.current =
      e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handleClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const el = ref.current;
    if (!el || e.target !== el) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;
    if (e.clientX === 0 && e.clientY === 0) return;
    const r = el.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside && backdropDownRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={ref}
      className={wide ? 'kasa-dialog dialog-wide' : 'kasa-dialog'}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
    >
      <div className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="btn-icon" onClick={onClose} aria-label={closeLabel}>
          <UiIcon name="close" size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
