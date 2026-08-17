import React from 'react';
import { motion } from 'framer-motion';

function Footer() {
  return (
    <footer className="mt-auto py-6 border-t border-cryptic-border bg-cryptic-dark text-cryptic-muted font-mono text-xs">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="uppercase tracking-widest">
            > ENG_AUTHOR: <span className="text-cryptic-text">YASH JHA</span>
          </p>
          
          <a
            href="https://www.linkedin.com/in/yashjha024/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 hover:text-cryptic-accent transition-colors"
          >
            [ LINKEDIN_PROFILE ]
          </a>
        </div>
        
        <div className="mt-4 flex flex-col md:flex-row justify-between items-center opacity-70">
          <span>SYS_COPYRIGHT © {new Date().getFullYear()} CRYPTIC.</span>
          <span>SYS_STACK: REACT | EXPRESS | FRAMER</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

