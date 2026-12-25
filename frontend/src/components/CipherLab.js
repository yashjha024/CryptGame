import React, { useRef, useState } from 'react';
import CipherDisk from './CipherDisk';
import { Button } from './Shell';
import { CIPHER_GUIDES, CIPHER_ORDER, exampleMapping, shiftLetter } from '../game/cipherGuides';

const API_BASE = process.env.REACT_APP_API_URL || '';
const SERVICE_UNAVAILABLE = 'The cipher service could not be reached. Please try again.';

const KEY_PLACEHOLDERS = {
  vigenere: 'LEMON',
  monoalphabetic: 'QWERTYUIOPASDFGHJKLZXCVBNM',
  railfence: '3',
  transposition: 'SECRET',
  rowColumnTransposition: 'CIPHER',
  playfair: 'MONARCHY',
  hill: '2x2:3,3,2,5'
};

/**
 * Cipher Lab: encrypt or decode any text with the nine ciphers through the
 * existing /encrypt and /decrypt API.
 */
function CipherLab({ onBack, backLabel }) {
  const [mode, setMode] = useState('encrypt');
  const [cipher, setCipher] = useState('caesar');
  const [text, setText] = useState('The path is open');
  // Unbounded, like the disk itself; the shift is its remainder.
  const [turn, setTurn] = useState(5);
  const [keys, setKeys] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  // Identifies the latest run, so an answer to older input is ignored.
  const runRef = useRef(0);

  const guide = CIPHER_GUIDES[cipher];
  const usesDisk = cipher === 'caesar';
  const shift = ((turn % 26) + 26) % 26;
  const needsKey = cipher !== 'polybius';
  const key = usesDisk ? String(shift) : keys[cipher] || '';
  const mapping = usesDisk ? null : exampleMapping(cipher, key);

  // Any change to the input makes the old result wrong, so it goes away.
  const forgetResult = () => {
    runRef.current += 1;
    setIsLoading(false);
    setResult(null);
    setError('');
    setCopied(false);
  };

  const changeTurn = (next) => {
    if (next === turn) return;
    setTurn(next);
    forgetResult();
  };

  const showError = (message) => {
    // Never leave an earlier result on screen next to an error for new input.
    setResult(null);
    setError(message);
  };

  const run = async (event) => {
    event.preventDefault();
    if (!text.trim()) {
      showError('Enter some text first.');
      return;
    }
    if (needsKey && !key.trim()) {
      showError(`Enter a ${guide.keyLabel.toLowerCase()} first.`);
      return;
    }
    const runId = ++runRef.current;
    setIsLoading(true);
    setError('');
    setCopied(false);
    try {
      let response;
      try {
        response = await fetch(`${API_BASE}/${mode}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, cipher_type: cipher, ...(needsKey && { key }) })
        });
      } catch (e) {
        throw new Error(SERVICE_UNAVAILABLE);
      }
      let data = null;
      try {
        data = await response.json();
      } catch (e) {
        // Non-JSON error page; handled below.
      }
      if (!response.ok || !data) {
        throw new Error((data && data.error) || SERVICE_UNAVAILABLE);
      }
      if (runId === runRef.current) setResult({ text: data.result, mode, cipher });
    } catch (err) {
      if (runId === runRef.current) showError(err.message);
    } finally {
      if (runId === runRef.current) setIsLoading(false);
    }
  };

  const clearAll = () => {
    setText('');
    setKeys({ ...keys, [cipher]: '' });
    forgetResult();
  };

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      setError('Copying is not available in this browser.');
    }
  };

  const download = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([result.text], { type: 'text/plain' }));
    link.download = `cryptic-${result.mode}-${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <main className="page">
      <header className="lab-heading">
        <div>
          <h1>Cipher Lab</h1>
          <p>Encrypt a message of your own, or decode one a friend has sent you.</p>
        </div>
        <Button variant="secondary" onClick={onBack}>
          {backLabel}
        </Button>
      </header>

      <form className="lab-layout" onSubmit={run}>
        <div className="lab-setup">
          <div className="mode-switch" role="group" aria-label="Mode">
            {[
              ['encrypt', 'Encrypt'],
              ['decrypt', 'Decode']
            ].map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={mode === value}
                onClick={() => {
                  setMode(value);
                  forgetResult();
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="lab-cipher">Cipher</label>
            <select
              id="lab-cipher"
              value={cipher}
              onChange={(event) => {
                setCipher(event.target.value);
                forgetResult();
              }}
            >
              {CIPHER_ORDER.map((id) => (
                <option key={id} value={id}>
                  {CIPHER_GUIDES[id].name}
                </option>
              ))}
            </select>
          </div>

          {needsKey && !usesDisk && (
            <div className="field">
              <label htmlFor="lab-key">{guide.keyLabel}</label>
              <input
                id="lab-key"
                value={keys[cipher] || ''}
                onChange={(event) => {
                  setKeys({ ...keys, [cipher]: event.target.value });
                  forgetResult();
                }}
                placeholder={KEY_PLACEHOLDERS[cipher]}
                aria-describedby="lab-key-hint"
                autoComplete="off"
                spellCheck="false"
              />
              <p className="field-hint" id="lab-key-hint">{guide.keyHint}</p>
            </div>
          )}
        </div>

        <aside className="lab-guide">
          {usesDisk && (
            <>
              <CipherDisk
                turn={turn}
                onTurn={changeTurn}
                valueText={`${shift} places, A becomes ${shiftLetter('A', shift)}`}
              />
              <p className="lab-guide__reading">
                Turn the disk to set the shift. Code letters are on the outer ring, so A becomes{' '}
                {shiftLetter('A', shift)}.
              </p>
            </>
          )}
          <h2>{guide.title}</h2>
          <p>{guide.body}</p>
          {mapping && <p>{mapping.map(([from, to]) => `${from} becomes ${to}`).join(', ')}.</p>}
        </aside>

        <div className="lab-work">
          <div className="field">
            <label htmlFor="lab-source">{mode === 'encrypt' ? 'Message' : 'Encrypted text'}</label>
            <textarea
              id="lab-source"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                forgetResult();
              }}
            />
          </div>

          <div className="lab-actions">
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Working…' : mode === 'encrypt' ? 'Encrypt' : 'Decode'}
            </Button>
            <Button variant="text" onClick={clearAll} disabled={isLoading}>
              Clear
            </Button>
          </div>
          {error && (
            <p className="lab-error" role="alert">
              {error}
            </p>
          )}

          <div className="lab-result" aria-live="polite">
            {result ? (
              <>
                <strong data-testid="lab-result">{result.text || '(empty)'}</strong>
                <div>
                  <Button variant="secondary" onClick={copy}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                  <Button variant="secondary" onClick={download}>
                    Download
                  </Button>
                </div>
              </>
            ) : (
              <p>Your result will appear here.</p>
            )}
          </div>
        </div>
      </form>
    </main>
  );
}

export default CipherLab;
