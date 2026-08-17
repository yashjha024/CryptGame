import React from 'react';
import { motion } from 'framer-motion';
import Footer from './Footer';
import { Button } from './ui/Button';
import { Card, CardContent } from './ui/Card';

function GameLanding({ onStartGame, onUseTool }) {
  return (
    <div className="min-h-screen bg-cryptic-dark text-cryptic-text flex flex-col font-sans selection:bg-cryptic-accent selection:text-cryptic-dark">
      <div className="container mx-auto px-6 py-12 flex-grow flex flex-col justify-center max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-16"
        >
          {/* Title without gradients */}
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-4">
            Cryptic
            <span className="block text-cryptic-muted font-mono text-2xl md:text-3xl mt-2 tracking-normal">
              > Puzzle Laboratory
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-cryptic-muted max-w-2xl mt-8 font-mono">
            Master classical cryptography through 15 structured challenges.
            Analyze ciphers, decode messages, and test your logic.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 mt-12">
            <Button size="lg" onClick={onStartGame} className="w-full sm:w-auto font-mono uppercase tracking-wider">
              [ INITIALIZE GAME ]
            </Button>
            <Button variant="outline" size="lg" onClick={onUseTool} className="w-full sm:w-auto font-mono uppercase tracking-wider text-cryptic-muted hover:text-cryptic-text">
              > ACCESS SANDBOX
            </Button>
          </div>
        </motion.div>

        {/* Features as clean mono cards */}
        <motion.div
          className="grid md:grid-cols-3 gap-4 border-t border-cryptic-border pt-12"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
        >
          {[
            { title: 'CAMPAIGN', desc: '15 progressively difficult levels across 9 distinct cryptographic algorithms.' },
            { title: 'SCORING', desc: 'Performance rated by time, accuracy, and reliance on hints.' },
            { title: 'ALGORITHMS', desc: 'From Caesar and Vigenère to Playfair and Matrix-based Hill ciphers.' }
          ].map((feature, i) => (
            <Card key={i} className="bg-cryptic-surface hover:border-cryptic-muted transition-colors">
              <CardContent className="p-6">
                <h3 className="text-sm font-mono text-cryptic-accent mb-2 tracking-widest">{feature.title}</h3>
                <p className="text-cryptic-muted text-sm leading-relaxed">{feature.desc}</p>
              </CardContent>
            </Card>
          ))}
        </motion.div>
      </div>
      
      <Footer variant="dark" />
    </div>
  );
}

export default GameLanding;

