import React from 'react';

export function Alert({ children, variant = 'default', className = '', ...props }) {
  const variants = {
    default: "bg-cryptic-surface border-cryptic-border text-cryptic-text",
    destructive: "bg-cryptic-error/10 border-cryptic-error/50 text-cryptic-error",
    success: "bg-cryptic-accent/10 border-cryptic-accent/50 text-cryptic-accent",
  };

  return (
    <div 
      className={`relative w-full rounded-sm border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
