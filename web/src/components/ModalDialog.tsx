import { useEffect, useRef, type ReactNode } from "react";

type ModalDialogProps = {
  children: ReactNode;
  labelledBy: string;
  onClose: () => void;
  className?: string;
  alert?: boolean;
  closeDisabled?: boolean;
};

export default function ModalDialog({
  children,
  labelledBy,
  onClose,
  className = "",
  alert = false,
  closeDisabled = false,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const requestClose = () => {
    if (!closeDisabled) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`modal-backdrop ${className}`.trim()}
      aria-labelledby={labelledBy}
      role={alert ? "alertdialog" : "dialog"}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      {children}
    </dialog>
  );
}
