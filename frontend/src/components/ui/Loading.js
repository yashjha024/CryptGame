import React from 'react';

export function LoadingSpinner({ message = 'PROCESSING_DATA...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-4">
      <div className="w-8 h-8 border-2 border-cryptic-accent border-t-transparent rounded-sm animate-spin" />
      <span className="text-cryptic-accent font-mono uppercase tracking-widest text-xs animate-pulse">
        [ {message} ]
      </span>
    </div>
  );
}

export function LoadingOverlay({ message }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-cryptic-dark/50 backdrop-blur-[2px]">
      <LoadingSpinner message={message} />
    </div>
  );
}
