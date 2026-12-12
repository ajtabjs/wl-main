// Answer sheets: tap a gem hint to reveal it, and "reveal all" opens every prompt at once.
for (const gem of document.querySelectorAll('.ans-gem')) {
  gem.addEventListener('click', () => {
    const text = gem.querySelector('.ans-gem-text'), shown = gem.classList.toggle('shown');
    if (!gem.dataset.hint) gem.dataset.hint = text.textContent;
    text.textContent = shown ? gem.dataset.gem : gem.dataset.hint;
    gem.setAttribute('aria-label', shown ? `One in a Krillion gem: ${gem.dataset.gem}` : 'Reveal the One in a Krillion gem');
  });
}
for (const button of document.querySelectorAll('[data-reveal-all]')) {
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-pressed') !== 'true';
    document.querySelectorAll('.ans-spoiler').forEach(d => { d.open = open; });
    document.querySelectorAll('[data-reveal-all]').forEach(b => { b.setAttribute('aria-pressed', String(open)); b.dataset.label ||= b.textContent; b.textContent = open ? 'HIDE ALL' : b.dataset.label; });
  });
}
