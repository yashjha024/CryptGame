/**
 * Runs after the build. Apps that preview a link read the page's HTML without
 * running it, so each game's address gets its own copy with its own title and
 * picture. The pages are otherwise the same app.
 */
const fs = require('fs');
const path = require('path');

const SITE = 'https://crypticgame.vercel.app';
const BUILD = path.resolve(process.env.BUILD_PATH || path.join(__dirname, '..', 'build'));

const PAGES = {
  '/': ['Cryptic: a new puzzle every day', 'Eight free puzzles a day, a minute or three each. No account needed.', 'home'],
  '/trail': ['Trail: today’s puzzle on Cryptic', 'Draw one line through every square, in number order. Free, with a new one every day.', 'trail'],
  '/double-up': ['Double Up: today’s puzzle on Cryptic', 'Join matching numbers until only one is left. Free, with a new one every day.', 'double-up'],
  '/quilt': ['Quilt: today’s puzzle on Cryptic', 'Cover the grid with rectangles that match their numbers. Free, with a new one every day.', 'quilt'],
  '/chai-sort': ['Chai Sort: today’s puzzle on Cryptic', 'Pour until every glass holds just one drink. Free, with a new one every day.', 'chai-sort'],
  '/split-the-bill': ['Split the Bill: today’s puzzle on Cryptic', 'Share the bill so two people pay exactly the same. Free, with a new one every day.', 'split-the-bill'],
  '/cables': ['Cables: today’s puzzle on Cryptic', 'Turn the tiles until every lamp lights up. Free, with a new one every day.', 'cables'],
  '/sudoku': ['Sudoku: today’s puzzle on Cryptic', 'The full nine by nine, solved without guessing. Free, with a new one every day.', 'sudoku'],
  '/sudoku/mini': ['Sudoku Mini: today’s puzzle on Cryptic', 'Six by six, for a short break. Free, with a new one every day.', 'sudoku-mini']
};

const page = fs.readFileSync(path.join(BUILD, 'index.html'), 'utf8');

function replaceOnce(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`share-pages: nothing matches ${pattern}`);
  return html.replace(pattern, () => value);
}

for (const [address, [title, description, picture]] of Object.entries(PAGES)) {
  const image = `${SITE}/share/${picture}.png`;
  if (!fs.existsSync(path.join(BUILD, 'share', `${picture}.png`))) throw new Error(`share-pages: no picture for ${address}`);
  const tags = [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Cryptic'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', SITE + address],
    ['property', 'og:image', image],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['name', 'twitter:card', 'summary_large_image']
  ].map(([kind, name, content]) => `<meta ${kind}="${name}" content="${content}"/>`).join('');

  let html = replaceOnce(page, /<title>[^<]*<\/title>/, `<title>${title}</title>${tags}`);
  html = replaceOnce(html, /<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${description}"/>`);
  const file = path.join(BUILD, address === '/' ? 'index.html' : `${address}.html`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
console.log(`Share pages written: ${Object.keys(PAGES).length}`);
