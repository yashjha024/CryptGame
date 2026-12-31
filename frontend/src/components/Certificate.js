import React, { useEffect, useMemo, useRef, useState } from 'react';
import Emblem from './Emblems';
import { Button, Dialog } from './Shell';
import {
  certificateColours, drawCertificate, drawStamp, NAME_LIMIT, readName, saveName, shareUrl, socialLinks, STAMP, toBlob
} from '../game/certificate';
import { currentStreak, resultText, splitId } from '../game/daily';
import { buzz } from '../hooks/motion';

const onPhone = () => Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

/** Paper scraps in the game's colours. They fall once. */
function Confetti({ colours }) {
  return (
    <span className="confetti" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <span
          key={i}
          style={{
            '--x': `${(i * 37) % 100}%`,
            '--drift': `${((i * 53) % 90) - 45}px`,
            '--turn': `${((i * 71) % 700) + 200}deg`,
            '--wait': `${(i * 29) % 420}ms`,
            background: colours[i % colours.length]
          }}
        />
      ))}
    </span>
  );
}

/** The certificate, and every way to send it. Nothing is posted for the player. */
export default function Certificate({ open, onClose, info, date, seconds, hints }) {
  const [name, setName] = useState(readName);
  const [picture, setPicture] = useState(null); // { file, preview } once drawn
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  const [stamped, setStamped] = useState(false);
  const emblemRef = useRef(null);
  const colours = certificateColours(info.id);
  const { day, extra } = splitId(date);
  const url = shareUrl(info);
  const fullText = resultText({ name: extra ? `${info.name} extra ${extra}` : info.name, date: day, seconds, hints, url });
  const words = fullText.slice(0, -url.length).trim();

  useEffect(() => {
    if (!open) {
      setPicture(null);
      setMessage('');
      setStamped(false);
      return undefined;
    }
    let current = true;
    let preview = null;
    const draw = async () => {
      try {
        const details = {
          info, date, seconds, hints, name,
          streak: extra ? 0 : currentStreak(day).days,
          emblem: emblemRef.current.querySelector('svg')
        };
        const canvas = document.createElement('canvas');
        await drawCertificate(canvas, { ...details, stamp: false });
        const plain = await toBlob(canvas);
        await drawCertificate(canvas, details);
        const file = new File([await toBlob(canvas)], `cryptic-${info.id}.png`, { type: 'image/png' });
        if (!current) return;
        preview = URL.createObjectURL(plain);
        setPicture({ file, preview });
      } catch (e) {
        if (current) setFailed(true);
      }
    };
    // Wait for a pause in typing before drawing the name.
    const timer = setTimeout(draw, picture ? 250 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
      // Let the next picture appear before this one goes.
      if (preview) setTimeout(() => URL.revokeObjectURL(preview), 1000);
    };
    // Only what changes the picture; `picture` itself just sets the delay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, name, info, date, seconds, hints, day, extra]);

  const stampRef = (canvas) => {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 240, 240);
    ctx.translate(120, 120);
    drawStamp(ctx, 236, colours);
  };

  const shareFiles = useMemo(
    () => Boolean(picture && onPhone() && navigator.canShare?.({ files: [picture.file] })),
    [picture]
  );
  const shareWords = onPhone() && Boolean(navigator.share);

  const copyPicture = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture.file })]);
      return true;
    } catch (e) {
      return false;
    }
  };

  const onShare = async () => {
    try {
      await navigator.share(shareFiles ? { files: [picture.file], text: fullText } : { text: fullText });
    } catch (e) {
      if (e.name !== 'AbortError') setMessage('Sharing didn’t open. Copy or download the picture instead.');
    }
  };

  const onSocial = async (event, { name: app, href }) => {
    event.preventDefault();
    const copied = Boolean(picture) && (await copyPicture());
    const opened = window.open(href, '_blank');
    if (opened) opened.opener = null;
    const where = opened ? '' : ` Your browser blocked ${app}’s page: allow pop-ups, or open ${app} yourself.`;
    setMessage(
      (copied ? `Picture copied. Paste it into your ${app} ${app === 'WhatsApp' ? 'message' : 'post'}.` : 'Your browser couldn’t copy the picture. Download it, then add it yourself.') + where
    );
  };

  const onCopyPicture = async () =>
    setMessage((await copyPicture()) ? 'Picture copied. Paste it anywhere.' : 'Your browser couldn’t copy the picture. Download it instead.');

  const onCopyText = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setMessage('Text copied. Paste it anywhere.');
    } catch (e) {
      setMessage(`Your browser blocked copying. Here is the text: ${fullText}`);
    }
  };

  const onDownload = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(picture.file);
    link.download = picture.file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setMessage('Picture saved to your downloads.');
  };

  return (
    <Dialog open={open} onClose={onClose} title="Share your result" className="dialog--certificate">
      <div className="certificate" onAnimationEnd={() => { if (!stamped) { setStamped(true); buzz(); } }}>
        <span ref={emblemRef} className="certificate__art" style={{ '--certificate': colours.main }}><Emblem game={info.id} /></span>
        {picture && (
          <>
            <img
              src={picture.preview}
              width="1080"
              height="1080"
              alt={`Certificate: ${name.trim() ? `${name.trim()} finished ` : ''}${words}`}
            />
            <canvas
              ref={stampRef}
              className="certificate__stamp"
              width="240"
              height="240"
              style={{ left: `${STAMP.x * 100}%`, top: `${STAMP.y * 100}%`, width: `${STAMP.size * 100}%` }}
              aria-hidden="true"
            />
            <Confetti colours={colours.party} />
          </>
        )}
        {failed && <p>The picture couldn’t be made in this browser. You can still copy the text.</p>}
      </div>

      <div className="certificate__name field">
        <label htmlFor="certificate-name">Your name (optional)</label>
        <input
          id="certificate-name"
          value={name}
          maxLength={NAME_LIMIT}
          autoComplete="nickname"
          onChange={(event) => {
            setName(event.target.value);
            saveName(event.target.value);
          }}
        />
        <p className="field-hint">Goes on the picture. Kept in this browser only.</p>
      </div>

      <div className="certificate__ways">
        {shareWords ? (
          <Button onClick={onShare} disabled={!picture && !failed} data-first>Share</Button>
        ) : (
          socialLinks(words, url).map((app, i) => (
            <a
              key={app.name}
              href={app.href}
              target="_blank"
              rel="noopener noreferrer"
              className="button button--primary"
              data-first={i === 0 ? true : undefined}
              onClick={(event) => onSocial(event, app)}
            >
              {app.name}
            </a>
          ))
        )}
      </div>
      <div className="certificate__ways">
        <Button variant="secondary" onClick={onCopyPicture} disabled={!picture}>Copy picture</Button>
        <Button variant="secondary" onClick={onDownload} disabled={!picture}>Download</Button>
        <Button variant="secondary" onClick={onCopyText}>Copy text</Button>
      </div>
      <p className="certificate__message" role="status">{message}</p>
      <Button variant="text" onClick={onClose}>Close</Button>
    </Dialog>
  );
}
