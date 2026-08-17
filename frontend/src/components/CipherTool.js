import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CipherForm from './CipherForm';
import ResultDisplay from './ResultDisplay';
import ErrorAlert from './ErrorAlert';
import Footer from './Footer';
import { Button } from './ui/Button';

function CipherTool({ onBackToGame }) {
  const [inputText, setInputText] = useState('');
  const [cipherType, setCipherType] = useState('caesar');
  const [cipherKey, setCipherKey] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastOperation, setLastOperation] = useState('');

  const API_BASE = process.env.REACT_APP_API_URL || '';

  const handleCipherOperation = async (operation) => {
    if (!inputText.trim()) {
      setError('PLEASE_ENTER_TEXT_TO_PROCESS');
      return;
    }
    
    if (!cipherKey.trim() && ['caesar', 'transposition', 'railfence', 'monoalphabetic', 'playfair', 'hill', 'vigenere', 'rowColumnTransposition'].includes(cipherType)) {
      setError('KEY_REQUIRED_FOR_THIS_CIPHER');
      return;
    }

    setIsLoading(true);
    setError('');
    setResult('');
    setLastOperation(operation);

    try {
      const endpoint = operation === 'encrypt' ? '/encrypt' : '/decrypt';
      const payload = {
        text: inputText,
        cipher_type: cipherType,
        ...(cipherKey.trim() && { key: cipherKey })
      };

      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setResult(data.result || data.text || 'OPERATION_COMPLETED');
    } catch (err) {
      console.error('API Error:', err);
      setError(`FAILED_TO_${operation.toUpperCase()}: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearError = () => {
    setError('');
  };

  const handleClearAll = () => {
    setInputText('');
    setCipherKey('');
    setResult('');
    setError('');
    setLastOperation('');
  };

  return (
    <div className="min-h-screen bg-cryptic-dark text-cryptic-text flex flex-col font-sans selection:bg-cryptic-accent selection:text-cryptic-dark">
      <div className="container mx-auto px-6 py-12 flex-grow flex flex-col max-w-6xl">
        {/* Header */}
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 border-b border-cryptic-border pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 uppercase">
              Sandbox_Environment
            </h1>
            <p className="text-sm font-mono text-cryptic-muted">
              > SECURE_TEXT_PROCESSING_UTILITY
            </p>
          </div>
          <div className="mt-4 md:mt-0">
            <Button onClick={onBackToGame} variant="outline" className="font-mono uppercase tracking-widest text-xs">
              [ RETURN_TO_CAMPAIGN ]
            </Button>
          </div>
        </header>

        {/* Error Alert */}
        <AnimatePresence>
          {error && (
            <div className="mb-6">
              <ErrorAlert
                message={error}
                onClose={handleClearError}
              />
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-2 gap-6 flex-grow">
          {/* Left Column - Form */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col"
          >
            <CipherForm
              inputText={inputText}
              setInputText={setInputText}
              cipherType={cipherType}
              setCipherType={setCipherType}
              cipherKey={cipherKey}
              setCipherKey={setCipherKey}
              onEncrypt={() => handleCipherOperation('encrypt')}
              onDecrypt={() => handleCipherOperation('decrypt')}
              onClear={handleClearAll}
              isLoading={isLoading}
            />
          </motion.div>

          {/* Right Column - Results */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.3 }}
            className="flex flex-col"
          >
            <ResultDisplay
              result={result}
              isLoading={isLoading}
              operation={lastOperation}
              cipherType={cipherType}
            />
          </motion.div>
        </div>
        
        {/* Footer */}
        <div className="mt-12 border-t border-cryptic-border pt-6">
          <Footer variant="dark" />
        </div>
      </div>
    </div>
  );
}

export default CipherTool;

