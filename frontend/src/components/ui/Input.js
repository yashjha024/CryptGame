import React, { forwardRef } from 'react';

export const Input = forwardRef(({ className = '', ...props }, ref) => {
  return (
    <input
      className={`flex h-10 w-full rounded-sm border border-cryptic-border bg-cryptic-surface px-3 py-2 text-sm font-mono text-cryptic-text placeholder:text-cryptic-muted focus:outline-none focus:ring-1 focus:ring-cryptic-accent disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      ref={ref}
      {...props}
    />
  );
});

Input.displayName = "Input";
