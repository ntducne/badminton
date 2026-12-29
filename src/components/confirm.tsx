'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Textarea } from '@heroui/react';
import { LABELS } from '@/lib/labels';
import { buttonClass, flatButtonClass, quietIconButtonClass, textareaClassNames } from './styles';

export interface ConfirmOptions {
  message: string;
  reasonLabel?: string;
  tone?: 'accent' | 'warning' | 'danger';
}

export interface ConfirmResult {
  confirmed: boolean;
  reason?: string;
}

export type Confirm = (options: ConfirmOptions) => Promise<ConfirmResult>;

const confirmToneClasses = {
  accent: 'bg-accent text-on-accent',
  warning: 'bg-warning text-on-warning',
  danger: 'bg-danger text-on-danger',
};

const ConfirmContext = createContext<Confirm>(async () => ({ confirmed: false }));

export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions>({ message: '' });
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState('');
  const resolver = useRef<((result: ConfirmResult) => void) | null>(null);

  const settle = useCallback((result: ConfirmResult) => {
    const resolve = resolver.current;
    resolver.current = null;
    setIsOpen(false);
    resolve?.(result);
  }, []);

  const confirm = useCallback<Confirm>((next) => new Promise((resolve) => {
    resolver.current?.({ confirmed: false });
    resolver.current = resolve;
    setOptions(next);
    setReason('');
    setIsOpen(true);
  }), []);

  useEffect(() => {
    const cancel = () => settle({ confirmed: false });
    window.addEventListener('popstate', cancel);
    return () => window.removeEventListener('popstate', cancel);
  }, [settle]);

  const blocked = Boolean(options.reasonLabel) && !reason.trim();

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        isOpen={isOpen}
        onClose={() => settle({ confirmed: false })}
        placement="center"
        backdrop="opaque"
        scrollBehavior="inside"
        shadow="none"
        size="sm"
        classNames={{
          wrapper: 'p-4',
          base: 'bg-surface rounded-lg text-ink m-0 w-full',
          header: 'py-4 pl-4 pr-14',
          body: 'px-4 py-0',
          footer: 'pt-2 pb-4 px-4 gap-2',
          closeButton: `top-1 right-1 flex items-center justify-center ${quietIconButtonClass}`,
        }}
      >
        <ModalContent>
          <ModalHeader className="text-sm font-semibold leading-relaxed break-words">
            {options.message}
          </ModalHeader>
          <ModalBody>
            {options.reasonLabel && (
              <Textarea
                label={options.reasonLabel}
                labelPlacement="outside"
                value={reason}
                onValueChange={setReason}
                isRequired
                minRows={2}
                variant="bordered"
                classNames={textareaClassNames}
              />
            )}
          </ModalBody>
          <ModalFooter>
            <Button
              variant="light"
              onPress={() => settle({ confirmed: false })}
              className={flatButtonClass}
            >
              {LABELS.cancel}
            </Button>
            <Button
              isDisabled={blocked}
              onPress={() => settle({ confirmed: true, ...(options.reasonLabel ? { reason: reason.trim() } : {}) })}
              className={`${buttonClass} ${confirmToneClasses[options.tone ?? 'accent']}`}
            >
              Xác nhận
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </ConfirmContext.Provider>
  );
}
