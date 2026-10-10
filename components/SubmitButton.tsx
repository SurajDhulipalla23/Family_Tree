"use client";

import { useFormStatus } from "react-dom";

/** A form's submit button that shows it is working while a server action runs. */
export function SubmitButton({ children, pending, className }: { children: React.ReactNode; pending: string; className?: string }) {
  const status = useFormStatus();
  return (
    <button className={className} disabled={status.pending}>
      {status.pending ? pending : children}
    </button>
  );
}
