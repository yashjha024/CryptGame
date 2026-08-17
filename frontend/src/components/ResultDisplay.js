import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { LoadingSpinner } from './ui/Loading';

const ResultDisplay = ({ result, isLoading, operation, cipherType }) => {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const downloadResult = () => {
    if (!result) return;
    const element = document.createElement('a');
    const file = new Blob([result], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `cryptgame-${operation || 'result'}-${Date.now()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardContent className="flex items-center justify-center py-20 h-full">
          <LoadingSpinner message="PROCESSING_DATA" />
        </CardContent>
      </Card>
    );
  }

  if (!result) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="font-mono text-cryptic-muted">[ OUTPUT_STREAM ]</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-20 text-cryptic-muted font-mono">
          <p className="text-sm tracking-wider uppercase">WAITING_FOR_INPUT...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-mono text-cryptic-accent">[ OUTPUT_STREAM ]</CardTitle>
        <div className="flex gap-2">
          {operation && (
            <Badge variant="primary" className="uppercase">{operation}</Badge>
          )}
          {cipherType && (
            <Badge variant="outline" className="uppercase">{cipherType}</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-grow flex flex-col pt-4">
        <div className="bg-cryptic-dark border border-cryptic-border rounded-sm p-4 mb-4 flex-grow relative">
          <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-cryptic-muted"></div>
          <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-cryptic-muted"></div>
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-cryptic-muted"></div>
          <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-cryptic-muted"></div>
          
          <motion.pre
            className="text-cryptic-text whitespace-pre-wrap break-words font-mono text-sm uppercase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            {result}
          </motion.pre>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-auto">
          <Button
            onClick={copyToClipboard}
            variant={copied ? "primary" : "outline"}
            className="font-mono uppercase tracking-widest text-xs"
          >
            {copied ? '[ COPIED ]' : 'COPY_TEXT'}
          </Button>

          <Button
            onClick={downloadResult}
            variant="outline"
            className="font-mono uppercase tracking-widest text-xs"
          >
            EXPORT_FILE
          </Button>
        </div>

        <div className="mt-4 pt-2 border-t border-cryptic-border">
          <p className="text-[10px] font-mono text-cryptic-muted uppercase tracking-widest">
            LENGTH: {result.length} CHARS
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default ResultDisplay;
