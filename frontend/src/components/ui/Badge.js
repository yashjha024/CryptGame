import React from 'react';

export function Badge({ children, variant = 'default', className = '', ...props }) {
  const baseStyle = "inline-flex items-center rounded-sm border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-cryptic-accent focus:ring-offset-2";
  
  const variants = {
    default: "border-transparent bg-cryptic-surface text-cryptic-text",
    primary: "border-transparent bg-cryptic-accent text-cryptic-dark",
    outline: "text-cryptic-text border-cryptic-border",
    success: "border-transparent bg-cryptic-accent/20 text-cryptic-accent",
  };

  const classes = `${baseStyle} ${variants[variant]} ${className}`;

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}
