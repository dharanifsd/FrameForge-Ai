import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-white/[0.08] bg-[#111117] shadow-lg shadow-black/25 ${className}`}
    >
      {children}
    </div>
  );
}
