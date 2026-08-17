import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { Input } from './ui/Input';
import { Button } from './ui/Button';

const CipherForm = ({
  inputText,
  setInputText,
  cipherType,
  setCipherType,
  cipherKey,
  setCipherKey,
  onEncrypt,
  onDecrypt,
  onClear,
  isLoading = false
}) => {
  const requiresKey = !['polybius'].includes(cipherType);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="font-mono text-cryptic-accent">[ CRYPTO_CONSOLE ]</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 pt-4">
        {/* Text Input */}
        <div>
          <label htmlFor="inputText" className="block text-xs font-mono text-cryptic-muted mb-2 uppercase tracking-wider">
            > INPUT_DATA
          </label>
          <textarea
            id="inputText"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="ENTER TEXT SEQUENCE..."
            className="w-full flex min-h-[120px] rounded-sm border border-cryptic-border bg-cryptic-surface px-3 py-2 text-sm font-mono text-cryptic-text placeholder:text-cryptic-muted focus:outline-none focus:ring-1 focus:ring-cryptic-accent disabled:cursor-not-allowed disabled:opacity-50 resize-none uppercase"
          />
        </div>

        {/* Cipher Type Selection */}
        <div>
          <label htmlFor="cipherType" className="block text-xs font-mono text-cryptic-muted mb-2 uppercase tracking-wider">
            > ALGORITHM_SELECT
          </label>
          <select
            id="cipherType"
            value={cipherType}
            onChange={(e) => setCipherType(e.target.value)}
            className="flex h-10 w-full rounded-sm border border-cryptic-border bg-cryptic-surface px-3 py-2 text-sm font-mono text-cryptic-text placeholder:text-cryptic-muted focus:outline-none focus:ring-1 focus:ring-cryptic-accent"
          >
            <option value="caesar">CAESAR SHIFT</option>
            <option value="polybius">POLYBIUS SQUARE</option>
            <option value="railfence">RAIL FENCE</option>
            <option value="transposition">TRANSPOSITION</option>
            <option value="monoalphabetic">MONOALPHABETIC</option>
            <option value="vigenere">VIGENERE</option>
            <option value="playfair">PLAYFAIR</option>
            <option value="hill">HILL MATRIX</option>
            <option value="rowColumnTransposition">ROW/COLUMN TRANSPOSE</option>
          </select>
        </div>

        {/* Key Input (conditional) */}
        {requiresKey && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
          >
            <label htmlFor="cipherKey" className="block text-xs font-mono text-cryptic-muted mb-2 uppercase tracking-wider">
              {cipherType === 'caesar' ? '> SHIFT_VALUE' : 
               cipherType === 'railfence' ? '> RAILS_COUNT' :
               cipherType === 'hill' ? '> KEY_MATRIX' :
               cipherType === 'monoalphabetic' ? '> 26_CHAR_PERMUTATION' :
               '> CIPHER_KEY'}
            </label>
            <Input
              id="cipherKey"
              type="text"
              value={cipherKey}
              onChange={(e) => setCipherKey(e.target.value)}
              placeholder={
                cipherType === 'caesar' ? '0-25' :
                cipherType === 'railfence' ? 'INTEGER' :
                cipherType === 'hill' ? '2x2:1,2,3,4' :
                cipherType === 'monoalphabetic' ? 'A-Z...' :
                'KEY_STRING'
              }
              className="uppercase"
            />
          </motion.div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-cryptic-border">
          <Button
            onClick={onEncrypt}
            disabled={isLoading || !inputText.trim() || (requiresKey && !cipherKey.trim())}
            variant="primary"
            className="font-mono uppercase tracking-widest text-xs"
          >
            ENCRYPT
          </Button>
          <Button
            onClick={onDecrypt}
            disabled={isLoading || !inputText.trim() || (requiresKey && !cipherKey.trim())}
            variant="outline"
            className="font-mono uppercase tracking-widest text-xs"
          >
            DECRYPT
          </Button>
          <Button
            onClick={onClear}
            disabled={isLoading}
            variant="ghost"
            className="col-span-2 sm:col-span-1 font-mono uppercase tracking-widest text-xs"
          >
            CLEAR
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default CipherForm;
