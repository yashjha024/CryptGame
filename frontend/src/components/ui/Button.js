import React from 'react';

export function Button({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  className = '', 
  fullWidth = false,
  ...props 
}) {
  const baseStyle = "inline-flex items-center justify-center font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-cryptic-accent focus:ring-offset-2 focus:ring-offset-cryptic-dark disabled:opacity-50 disabled:pointer-events-none rounded-sm border";
  
  const variants = {
    primary: "bg-cryptic-accent text-cryptic-dark border-cryptic-accent hover:bg-cryptic-accent/90",
    secondary: "bg-transparent text-cryptic-accent border-cryptic-accent hover:bg-cryptic-accent/10",
    outline: "bg-transparent text-cryptic-text border-cryptic-border hover:bg-cryptic-surface hover:text-white",
    ghost: "bg-transparent text-cryptic-muted border-transparent hover:text-white hover:bg-cryptic-surface",
    danger: "bg-transparent text-cryptic-error border-cryptic-error hover:bg-cryptic-error/10"
  };

  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-10 px-4 py-2 text-sm",
    lg: "h-12 px-8 text-base",
  };

  const classes = `${baseStyle} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`;

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
