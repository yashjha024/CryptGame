// CryptGame Backend - Main Entry Point
const express = require('express');
const cors = require('cors');

// Import cipher modules
const caesarCipher = require('./ciphers/caesar');
const polybiusCipher = require('./ciphers/polybius');
const railFenceCipher = require('./ciphers/railFence');
const transpositionCipher = require('./ciphers/transposition');
const monoalphabeticCipher = require('./ciphers/monoalphabetic');
const playfairCipher = require('./ciphers/playfair');
const hillCipher = require('./ciphers/hill');
const vigenereCipher = require('./ciphers/vigenere');
const rowColumnTranspositionCipher = require('./ciphers/rowColumnTransposition');

const app = express();
// Fix port mismatch - use 8000 to match frontend expectations
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors());
app.use(express.json());

// Available cipher types
const CIPHER_MODULES = {
  caesar: caesarCipher,
  polybius: polybiusCipher,
  railfence: railFenceCipher,
  transposition: transpositionCipher,
  monoalphabetic: monoalphabeticCipher,
  playfair: playfairCipher,
  hill: hillCipher,
  vigenere: vigenereCipher,
  rowColumnTransposition: rowColumnTranspositionCipher
};

// Input validation middleware
const validateCipherInput = (req, res, next) => {
  // Fix: Accept both cipherType and cipher_type from frontend
  const { cipherType, cipher_type, text, key } = req.body;
  const actualCipherType = cipherType || cipher_type;
  
  // Check required fields
  if (!actualCipherType || !text) {
    return res.status(400).json({
      error: 'Missing required fields: cipherType and text are required'
    });
  }
  
  // Check if cipher type is supported
  if (!CIPHER_MODULES[actualCipherType.toLowerCase()]) {
    return res.status(400).json({
      error: `Unsupported cipher type: ${actualCipherType}. Supported types: ${Object.keys(CIPHER_MODULES).join(', ')}`
    });
  }
  
  // Check if text is a string
  if (typeof text !== 'string') {
    return res.status(400).json({
      error: 'Text must be a string'
    });
  }
  
  // Fix: Correct key requirements - most ciphers need keys, except polybius
  const requiresKey = !['polybius'].includes(actualCipherType.toLowerCase());
  
  if (requiresKey && (!key && key !== 0 && key !== '')) {
    return res.status(400).json({
      error: `Cipher type '${actualCipherType}' requires a key parameter`
    });
  }
  
  // Store normalized cipher type for use in handlers
  req.body.normalizedCipherType = actualCipherType.toLowerCase();
  next();
};

// POST /encrypt route
app.post('/encrypt', validateCipherInput, (req, res) => {
  try {
    const { text, key, normalizedCipherType } = req.body;
    const cipherModule = CIPHER_MODULES[normalizedCipherType];
    
    let result;
    if (key !== undefined && key !== null) {
      // Convert key to number for ciphers that need numeric keys
      const processedKey = ['caesar', 'railfence'].includes(normalizedCipherType) 
        ? (typeof key === 'string' ? parseInt(key, 10) : key)
        : key;
      result = cipherModule.encrypt(text, processedKey);
    } else {
      result = cipherModule.encrypt(text);
    }
    
    // Fix: Frontend expects 'result' field
    res.json({
      success: true,
      cipherType: normalizedCipherType,
      originalText: text,
      result: result, // Changed from encryptedText to result
      key: key || null
    });
  } catch (error) {
    res.status(500).json({
      error: 'Encryption failed',
      message: error.message
    });
  }
});

// POST /decrypt route
app.post('/decrypt', validateCipherInput, (req, res) => {
  try {
    const { text, key, normalizedCipherType } = req.body;
    const cipherModule = CIPHER_MODULES[normalizedCipherType];
    
    let result;
    if (key !== undefined && key !== null) {
      // Convert key to number for ciphers that need numeric keys
      const processedKey = ['caesar', 'railfence'].includes(normalizedCipherType) 
        ? (typeof key === 'string' ? parseInt(key, 10) : key)
        : key;
      result = cipherModule.decrypt(text, processedKey);
    } else {
      result = cipherModule.decrypt(text);
    }
    
    // Fix: Frontend expects 'result' field
    res.json({
      success: true,
      cipherType: normalizedCipherType,
      encryptedText: text,
      result: result, // Changed from decryptedText to result
      key: key || null
    });
  } catch (error) {
    res.status(500).json({
      error: 'Decryption failed',
      message: error.message
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'CryptGame Backend Server is running',
    supportedCiphers: Object.keys(CIPHER_MODULES)
  });
});

// Get supported cipher types
app.get('/ciphers', (req, res) => {
  res.json({
    supportedCiphers: Object.keys(CIPHER_MODULES),
    descriptions: {
      caesar: 'Caesar cipher with customizable shift value',
      polybius: 'Polybius square cipher',
      railfence: 'Rail fence cipher with customizable rail count',
      transposition: 'Columnar transposition cipher',
      monoalphabetic: 'Monoalphabetic substitution cipher with 26-letter key',
      playfair: 'Playfair cipher using 5x5 matrix',
      hill: 'Hill cipher with 2x2 or 3x3 key matrix',
      vigenere: 'Vigenère polyalphabetic cipher with keyword',
      rowColumnTransposition: 'Row/Column transposition cipher with keyword'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong!' : err.message
  });
});

// Handle 404 for unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
    message: `The route ${req.method} ${req.path} does not exist`
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`CryptGame Backend Server Started on port ${PORT}`);
  console.log(`Available endpoints:`);
  console.log(`  GET  /health - Health check`);
  console.log(`  GET  /ciphers - Get supported cipher types`);
  console.log(`  POST /encrypt - Encrypt text`);
  console.log(`  POST /decrypt - Decrypt text`);
  console.log(`Supported ciphers: ${Object.keys(CIPHER_MODULES).join(', ')}`);
});

module.exports = app;
