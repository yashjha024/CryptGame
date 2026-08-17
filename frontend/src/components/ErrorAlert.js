import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Alert } from './ui/Alert';

const ErrorAlert = ({ message, onClose }) => {
  if (!message) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -5 }}
        transition={{ duration: 0.2 }}
      >
        <Alert variant="destructive" className="flex items-start justify-between font-mono">
          <div>
            <span className="font-bold mr-2 uppercase tracking-widest">[ SYSTEM_ERROR ]</span>
            <span className="text-sm">{message}</span>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="ml-4 flex-shrink-0 hover:text-white transition-colors"
              aria-label="Close alert"
            >
              [X]
            </button>
          )}
        </Alert>
      </motion.div>
    </AnimatePresence>
  );
};

export default ErrorAlert;
