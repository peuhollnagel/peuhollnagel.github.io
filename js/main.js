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
// Quando um card novo começa a cobrir o anterior, os de baixo sobem 12px por nível (até 3 níveis visíveis).
// A subida é feita em degraus com transição no CSS, e não pixel a pixel junto com a rolagem, para ficar suave no iPhone.
const stackCards = [...document.querySelectorAll('.ma article')];
const implH = document.querySelector('.impl');
const small = matchMedia('(max-width: 700px)');
const PEEK = 12, LEVELS = 3, START = 0.06; // START: quanto o card novo precisa cobrir para a pilha subir um nível
let stackTick = 0;
const shiftOf = c => new DOMMatrix(getComputedStyle(c).transform).m42 || 0; // deslocamento atual (mesmo no meio da animação)
const stackFx = () => {
  stackTick = 0;
  if (!small.matches) { stackCards.forEach(c => { c.style.transform = ''; }); navEl.classList.remove('ctx-on'); return; }
  const T = parseFloat(getComputedStyle(stackCards[0]).top) || 0;
  // posição "natural" de cada card (sem o deslocamento que aplicamos)
  const nat = stackCards.map(c => c.getBoundingClientRect().top - shiftOf(c));
  // quais cards já começaram a cobrir o anterior
  const covering = stackCards.map((c, j) => j > 0 && (T + stackCards[j - 1].offsetHeight - nat[j]) / stackCards[j - 1].offsetHeight > START);
  stackCards.forEach((c, i) => {
    let depth = 0;
    for (let j = i + 1; j < stackCards.length; j++) if (covering[j]) depth++;
    const ty = -PEEK * Math.min(depth, LEVELS);
    const v = ty ? `translateY(${ty}px)` : '';
    if (c.style.transform !== v) c.style.transform = v;
  });
  // Título na barra: aparece quando o título da seção já saiu da tela e some quando os cards acabam
  const last = stackCards[stackCards.length - 1];
  navEl.classList.toggle('ctx-on', implH.getBoundingClientRect().bottom < 62 && last.getBoundingClientRect().bottom > 140);
};
addEventListener('scroll', () => { if (!stackTick) stackTick = requestAnimationFrame(stackFx); }, { passive: true });
small.addEventListener('change', stackFx);
stackFx();
