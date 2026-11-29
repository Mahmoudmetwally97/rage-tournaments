import React from 'react';

export type StatusVariant = 'open' | 'warning' | 'live' | 'neutral' | 'danger' | 'reward';

interface StatusBadgeProps {
  variant?: StatusVariant;
  pulse?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function StatusBadge({
  variant = 'neutral',
  pulse = false,
  children,
  className = ''
}: StatusBadgeProps) {
  const styles: Record<StatusVariant, string> = {
    open: 'bg-[#10B981]/12 text-[#6EE7B7] border-[#10B981]/30',
    warning: 'bg-[#38bdf8]/12 text-[#7dd3fc] border-[#38bdf8]/30',
    live: 'bg-brand-accent/15 text-[#FF8C4D] border-brand-accent/35',
    neutral: 'bg-brand-elevated text-[#a4a6aa] border-[#2b2d30]',
    danger: 'bg-[#EF4444]/12 text-[#FCA5A5] border-[#EF4444]/30',
    reward: 'bg-brand-gold/12 text-brand-gold border-brand-gold/35'
  };

  const dotColors: Record<StatusVariant, string> = {
    open: 'bg-[#10B981]',
    warning: 'bg-[#38bdf8]',
    live: 'bg-brand-accent',
    neutral: 'bg-[#6f7276]',
    danger: 'bg-[#EF4444]',
    reward: 'bg-brand-gold'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 clip-chip border px-3 py-0.5 text-xs font-extrabold ${styles[variant]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[variant]} ${pulse ? 'live-dot' : ''}`} />
      {children}
    </span>
  );
}
