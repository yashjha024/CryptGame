/**
 * The picture a player shares: a certificate in the game's colours. It never
 * shows the finished board, because friends get the same puzzle that day.
 */
import { formatTime, longDate, splitId } from './daily';

/** Shared links go to the main site, wherever the player happens to be. */
export const MAIN_SITE = 'https://crypticgame.vercel.app';
export const shareUrl = (info) => `${MAIN_SITE}${info.path}`;

const NAME_KEY = 'cryptic-name';
export const NAME_LIMIT = 28;

export function readName() {
  try {
    return (localStorage.getItem(NAME_KEY) || '').slice(0, NAME_LIMIT);
  } catch (e) {
    return '';
  }
}

export function saveName(name) {
  try {
    if (name.trim()) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch (e) {
    // Ignore: the name still shows on this certificate.
  }
}

// Scraps of paper for each game. Its main colours come from the stylesheet.
const PARTY = {
  trail: ['#e0245e', '#ae39b1', '#6650df', '#ff9cc1'],
  'double-up': ['#ffd94f', '#ffa03c', '#f0604f', '#c92653'],
  quilt: ['#f27a5e', '#f3bf45', '#62b877', '#55a5de', '#8653c0'],
  'chai-sort': ['#b9672c', '#86b84c', '#cf2f63', '#3f63cf', '#f6cd3c'],
  'split-the-bill': ['#2563c9', '#d8641c', '#a3259c', '#f2cb50'],
  cables: ['#ffd84a', '#f5b400', '#7482b5', '#fff6cf'],
  classic: ['#1f5fd1', '#63a4ff', '#cc1f63', '#f2cb50'],
  mini: ['#14803f', '#62c98a', '#0a69c4', '#f2cb50']
};
export const partyColours = (gameId) => PARTY[gameId];

/** A game's light colours, read from its drawing, so a certificate looks the same in any theme. */
export function certificateColours(emblem) {
  const style = getComputedStyle(emblem);
  const read = (name) => style.getPropertyValue(name).trim();
  // Yellow is too pale for a frame and lettering, so Cables uses its night blue.
  if (emblem.dataset.game === 'cables') return { main: '#1d2648', deep: '#1d2648', tint: read('--light-canvas') };
  return { main: read('--light-game'), deep: read('--light-text'), tint: read('--light-canvas') };
}

const INK = '#1b1733';
const SOFT = '#4d4a66';
export const CERTIFICATE_SIZE = 1080;
/** Where the stamp sits, as shares of the picture, so the page can land one on the same spot. */
export const STAMP = { x: 0.79, y: 0.335, size: 0.2 };

const display = (ctx, size, weight = 800) => {
  ctx.font = `${weight} ${size}px Anybody, sans-serif`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
};
const plain = (ctx, size, weight = 400) => {
  ctx.font = `${weight} ${size}px "Atkinson Hyperlegible Next", sans-serif`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
};

/** Writes centred text, shrinking it until it fits. */
function fitText(ctx, text, x, y, width, setFont, size) {
  let current = size;
  setFont(current);
  while (current > 20 && ctx.measureText(text).width > width) {
    current -= 2;
    setFont(current);
  }
  ctx.fillText(text, x, y);
}

function panel(ctx, inset, radius) {
  ctx.beginPath();
  ctx.roundRect(inset, inset, CERTIFICATE_SIZE - inset * 2, CERTIFICATE_SIZE - inset * 2, radius);
}

/** A rosette with a tick. Drawn about its own centre. */
export function drawStamp(ctx, size, { main, deep }) {
  const r = size / 2;
  ctx.save();
  ctx.rotate(-0.2);
  ctx.fillStyle = main;
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const reach = i % 2 ? r * 0.89 : r;
    ctx.lineTo(Math.cos((i / 24) * Math.PI) * reach, Math.sin((i / 24) * Math.PI) * reach);
  }
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = deep;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.32, r * 0.03);
  ctx.lineTo(-r * 0.08, r * 0.28);
  ctx.lineTo(r * 0.36, -r * 0.24);
  ctx.stroke();
  ctx.restore();
}

const LOGO = [
  'M58.84 49.43A32 32 0 1 1 58.84 14.57L49.61 20.56A21 21 0 1 0 49.61 43.44Z',
  'M40.02 17.58A16.5 16.5 0 1 1 20.76 19.92L27.57 27.24A6.5 6.5 0 1 0 35.16 26.32Z'
];

/**
 * Turns the game's own drawing on the page into a picture. Its digits are
 * returned apart: pictures made from SVG can't use the site's lettering.
 */
async function pictureOf(svg) {
  const copy = svg.cloneNode(true);
  const from = [svg, ...svg.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((node, i) => {
    const style = getComputedStyle(from[i]);
    ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].forEach((name) => {
      const value = style.getPropertyValue(name);
      // Computed gradients carry the page's address; the attribute is right already.
      if (value && !value.includes('url(')) node.setAttribute(name, value);
    });
  });
  const digits = [...svg.querySelectorAll('text')].map((text) => ({
    value: text.textContent,
    x: Number(text.getAttribute('x')),
    y: Number(text.getAttribute('y')),
    size: Number(text.getAttribute('font-size')),
    colour: getComputedStyle(text).fill
  }));
  copy.querySelectorAll('text').forEach((text) => text.remove());
  copy.removeAttribute('class');
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '560');
  copy.setAttribute('height', '560');
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return { image, digits };
}

/** Draws the certificate. Leave the stamp off to land one on top of it. */
export async function drawCertificate(canvas, { info, date, seconds, hints, streak, name, emblem, stamp = true }) {
  const { day, extra } = splitId(date);
  const colours = certificateColours(emblem);
  const drawing = await pictureOf(emblem);
  try {
    await Promise.all(['800 60px Anybody', '700 40px "Atkinson Hyperlegible Next"', '400 40px "Atkinson Hyperlegible Next"'].map((font) => document.fonts.load(font)));
  } catch (e) {
    // Offline or blocked: the browser's own lettering will do.
  }

  const size = CERTIFICATE_SIZE;
  const middle = size / 2;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = colours.main;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#fff';
  panel(ctx, 34, 40);
  ctx.fill();
  ctx.strokeStyle = colours.main;
  ctx.lineWidth = 4;
  panel(ctx, 54, 26);
  ctx.stroke();

  // Logo and name, together in the middle.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  display(ctx, 44, 750);
  const wide = ctx.measureText('Cryptic').width;
  const left = middle - (wide + 68) / 2;
  ctx.fillStyle = INK;
  ctx.fillText('Cryptic', left + 68, 144);
  ctx.save();
  ctx.translate(left, 101);
  ctx.scale(0.84, 0.84);
  ctx.fill(new Path2D(LOGO[0]));
  ctx.fillStyle = '#c2922e';
  ctx.fill(new Path2D(LOGO[1]));
  ctx.restore();

  // The game's drawing, on its own colour.
  const art = 264;
  const top = 186;
  ctx.fillStyle = colours.tint;
  ctx.beginPath();
  ctx.roundRect(middle - art / 2 - 28, top, art + 56, art + 56, 36);
  ctx.fill();
  ctx.drawImage(drawing.image, middle - art / 2, top + 28, art, art);
  ctx.textAlign = 'center';
  const scale = art / 112;
  drawing.digits.forEach(({ value, x, y, size: digit, colour }) => {
    display(ctx, digit * scale, 780);
    if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
    ctx.fillStyle = colour;
    ctx.fillText(value, middle - art / 2 + (x - 4) * scale, top + 28 + (y - 4) * scale);
  });

  ctx.fillStyle = colours.deep;
  display(ctx, 104);
  ctx.fillText('Solved!', middle, 620);
  ctx.fillStyle = INK;
  const game = extra ? `${info.name}, extra ${extra}` : info.name;
  const who = name.trim();
  fitText(ctx, who ? `${who} finished ${game}` : game, middle, 688, 860, (px) => plain(ctx, px, 700), 46);
  ctx.fillStyle = SOFT;
  plain(ctx, 34);
  ctx.fillText(longDate(day), middle, 736);

  // What they did, big number over small word.
  const facts = [
    [formatTime(seconds), 'time'],
    [String(hints), hints === 1 ? 'hint' : 'hints']
  ];
  if (streak > 0) facts.push([String(streak), streak === 1 ? 'day streak' : 'days in a row']);
  const gap = 224;
  const start = middle - ((facts.length - 1) * gap) / 2;
  facts.forEach(([value, label], i) => {
    ctx.fillStyle = INK;
    fitText(ctx, value, start + i * gap, 838, gap - 24, (px) => display(ctx, px, 750), 62);
    ctx.fillStyle = SOFT;
    plain(ctx, 30);
    ctx.fillText(label, start + i * gap, 878);
  });

  ctx.fillStyle = colours.deep;
  plain(ctx, 38, 700);
  ctx.fillText('Can you beat it?', middle, 956);
  ctx.fillStyle = INK;
  plain(ctx, 32);
  ctx.fillText(shareUrl(info).replace('https://', ''), middle, 1000);

  if (stamp) {
    ctx.translate(STAMP.x * size, STAMP.y * size);
    drawStamp(ctx, STAMP.size * size, colours);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

export const toBlob = (canvas) =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png');
  });

/** Share pages of each app. LinkedIn takes only a link; the others also take words. */
export function socialLinks(text, url) {
  const words = encodeURIComponent(text);
  const link = encodeURIComponent(url);
  return [
    { name: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}` },
    { name: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${link}` },
    { name: 'X', href: `https://x.com/intent/post?text=${words}&url=${link}` }
  ];
}
