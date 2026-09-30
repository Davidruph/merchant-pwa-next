"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const ToastContext = createContext<HTMLDivElement | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  return <ToastContext.Provider value={container}>
    {children}
    <div ref={setContainer} aria-label="Notifications" className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[100] mx-auto flex max-h-[80dvh] max-w-md flex-col gap-3 overflow-y-auto overscroll-contain sm:left-auto sm:right-6 sm:w-96 print:hidden" />
  </ToastContext.Provider>;
}

export function ToastPortal({ children }: { children: ReactNode }) {
  const container = useContext(ToastContext);
  return container ? createPortal(children, container) : null;
}
