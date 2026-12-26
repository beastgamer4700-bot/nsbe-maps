(function () {
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-*';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function decodeWord(word) {
    const target = word.dataset.decode || word.textContent;
    const textNode = word.firstChild;
    if (!textNode || textNode.nodeType !== Node.TEXT_NODE || reducedMotion) return;

    const range = document.createRange();
    const widths = Array.from(target, (_, index) => {
      range.setStart(textNode, index);
      range.setEnd(textNode, index + 1);
      return range.getBoundingClientRect().width;
    });
    word.textContent = '';

    const chars = Array.from(target, (letter, index) => {
      const char = document.createElement('span');
      char.className = 'brand-decode-char';
      char.style.width = `${widths[index]}px`;
      char.textContent = letter;
      word.append(char);
      return { char, letter, index };
    });

    const duration = 760;
    const started = performance.now();
    let lastScramble = 0;
    function frame(now) {
      const progress = Math.min(1, (now - started) / duration);
      chars.forEach(({ char, letter, index }) => {
        const lockAt = ((index + 1) / chars.length) * 0.78;
        if (progress >= lockAt) {
          char.textContent = letter;
        } else if (now - lastScramble > 38) {
          char.textContent = glyphs[(Math.random() * glyphs.length) | 0];
        }
      });
      if (now - lastScramble > 38) lastScramble = now;
      if (progress < 1) requestAnimationFrame(frame);
      else word.classList.add('is-decoded');
    }
    requestAnimationFrame(frame);
  }

  function start() {
    document.querySelectorAll('.brand-decode[data-decode]').forEach(decodeWord);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
