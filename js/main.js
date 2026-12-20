const root = document.documentElement;
const $ = id => document.getElementById(id);
// Textos que o JS escreve na tela, no idioma da página
const EN = root.lang.startsWith('en');
const TXT = EN
  ? { copied: 'Copied ✓', copyFail: "Couldn't copy, please copy it manually", copy: 'Copy email' }
  : { copied: 'Copiado ✓', copyFail: 'Não deu, copie manualmente', copy: 'Copiar e-mail' };

// Tema: segue o sistema até a pessoa escolher; a escolha fica salva
const themeBtn = $('themeBtn');
const mq = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => root.dataset.tema ? root.dataset.tema === 'dark' : mq.matches;
const syncIcon = () => themeBtn.classList.toggle('dark', isDark());
themeBtn.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  root.dataset.tema = next;
  try { localStorage.setItem('tema', next); } catch {}
  syncIcon();
});
mq.addEventListener('change', syncIcon);
syncIcon();

// Menu mobile: o popover abre/fecha sozinho; aqui só fecha ao escolher uma seção
const mnav = $('mnav'), menuBtn = document.querySelector('.menu-btn');
const isOpen = () => mnav.matches(':popover-open');
let closing = false, wasCompact = false;
const openMenu = () => {
  wasCompact = navEl.classList.contains('compact'); // estava só o botão quando abriu?
  mnav.classList.remove('closing'); closing = false;
  mnav.showPopover();
  menuBtn.setAttribute('aria-expanded', 'true');
};
const closeMenu = () => {
  if (!isOpen() || closing) return;
  closing = true;
  menuBtn.setAttribute('aria-expanded', 'false');
  const done = () => {
    mnav.hidePopover(); mnav.classList.remove('closing'); closing = false;
    navEl.classList.toggle('compact', wasCompact); // volta ao estado de antes (pequena ou inteira)
    holdUntil = performance.now() + 900;           // a rolagem até a seção tocada não muda a barra
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  mnav.classList.add('closing');
  setTimeout(done, 240);
};
menuBtn.addEventListener('click', () => isOpen() ? closeMenu() : openMenu());
mnav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
// Esc ou toque fora do painel também fecham
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('pointerdown', e => { if (isOpen() && !mnav.contains(e.target) && !menuBtn.contains(e.target)) closeMenu(); }, true);

// Celular: tocar num card de projeto seleciona; tocar de novo (ou fora dele) desseleciona
if (matchMedia('(hover: none)').matches) {
  const projCards = [...document.querySelectorAll('article.card')];
  projCards.forEach(card => card.addEventListener('click', () => {
    const on = !card.classList.contains('sel');
    projCards.forEach(c => c.classList.remove('sel'));
    card.classList.toggle('sel', on);
  }));
  // pointerdown porque no iPhone o click não dispara ao tocar em áreas sem nada clicável
  document.addEventListener('pointerdown', e => { if (!e.target.closest('article.card')) projCards.forEach(c => c.classList.remove('sel')); });
}

// Copiar e-mail (o link principal já abre o app de e-mail)
const copy = $('copy');
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('peuvilas@gmail.com'); copy.textContent = TXT.copied; }
  catch { copy.textContent = TXT.copyFail; }
  setTimeout(() => { copy.textContent = TXT.copy; }, 2200);
});


// Destaca no menu a seção que está no meio da tela
const navLinks = [...document.querySelectorAll('nav a[href^="#"]:not(.me)')];
const sections = [...new Set(navLinks.map(a => a.getAttribute('href')))].map(id => document.querySelector(id)).filter(Boolean);
let spyTick = 0;
const spy = () => {
  spyTick = 0;
  const line = innerHeight * 0.45;
  let current = null;
  sections.forEach(s => { if (s.getBoundingClientRect().top <= line) current = '#' + s.id; });
  navLinks.forEach(a => {
    if (a.getAttribute('href') === current) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
};
addEventListener('scroll', () => { if (!spyTick) spyTick = requestAnimationFrame(spy); }, { passive: true });
spy();

// Celular: a partir dos projetos pessoais, rolando para baixo a barra vira só o botão do menu; rolando para cima ela volta
// (o CSS só aplica isso em telas de até 860px)
const navEl = document.querySelector('nav');
const projetos = document.querySelector('#projetos, #projects');
let lastY = scrollY, navTick = 0, holdUntil = 0;
const onNavScroll = () => {
  navTick = 0;
  const y = scrollY, d = y - lastY;
  // Até chegar nos projetos pessoais a barra fica sempre inteira (com o PH e o tema)
  const start = projetos ? projetos.getBoundingClientRect().top + y - 80 : 140;
  if (y < start) { navEl.classList.remove('compact'); lastY = y; return; }
  if (performance.now() < holdUntil) { lastY = y; return; } // logo depois de fechar o menu, não muda a barra
  if (Math.abs(d) < 8) return; // ignora tremidas pequenas do dedo
  navEl.classList.toggle('compact', d > 0);
  lastY = y;
};
addEventListener('scroll', () => { if (!navTick) navTick = requestAnimationFrame(onNavScroll); }, { passive: true });

// "PH" e "Voltar ao topo": rolam suavemente até o início e limpam o # da URL
document.querySelectorAll('.totop').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
}));


// Celular: os cards empilham como uma pilha, mas o card que está sendo lido fica sempre no mesmo lugar.
// Conforme um card novo cobre o anterior, os de baixo sobem aos poucos, até 12px por nível (no máximo 3 níveis visíveis).
// O JS só calcula o destino; uma transição curta no CSS preenche o caminho entre um quadro e outro,
// assim a subida fica contínua e sem "degraus" de pixel no iPhone.
const stackCards = [...document.querySelectorAll('.ma article')];
const implH = document.querySelector('.impl');
const small = matchMedia('(max-width: 700px)');
const PEEK = 12, LEVELS = 3;
let stackTick = 0, stickTop = 0;
addEventListener('resize', () => { stickTop = 0; });
const stackFx = () => {
  stackTick = 0;
  if (!small.matches) { stackCards.forEach(c => { c.style.transform = ''; c.dataset.ty = 0; }); navEl.classList.remove('ctx-on'); return; }
  const T = stickTop || (stickTop = parseFloat(getComputedStyle(stackCards[0]).top) || 0); // lido uma vez só
  // posição "natural" de cada card: desconta o deslocamento que pedimos (sem ler o estilo calculado, que trava a rolagem)
  const nat = stackCards.map(c => c.getBoundingClientRect().top - (+c.dataset.ty || 0));
  // quanto cada card já cobriu o anterior (0 = ainda não chegou, 1 = cobriu inteiro)
  const prog = stackCards.map((c, j) => {
    if (!j) return 0;
    const h = stackCards[j - 1].offsetHeight;
    return Math.min(1, Math.max(0, (T + h - nat[j]) / h));
  });
  stackCards.forEach((c, i) => {
    let depth = 0;
    for (let j = i + 1; j < stackCards.length; j++) depth += prog[j];
    const ty = Math.round(-PEEK * Math.min(depth, LEVELS) * 4) / 4; // arredonda a 0,25px para não reescrever à toa
    if ((+c.dataset.ty || 0) !== ty) { c.dataset.ty = ty; c.style.transform = ty ? `translateY(${ty}px)` : ''; }
  });
  // Título na barra: aparece quando o título da seção já saiu da tela e some quando os cards acabam
  const last = stackCards[stackCards.length - 1];
  navEl.classList.toggle('ctx-on', implH.getBoundingClientRect().bottom < 62 && last.getBoundingClientRect().bottom > 140);
};
addEventListener('scroll', () => { if (!stackTick) stackTick = requestAnimationFrame(stackFx); }, { passive: true });
small.addEventListener('change', () => { stickTop = 0; stackFx(); });
stackFx();
