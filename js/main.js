const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

/* ---------- Developer options (dark theme, layout bounds, animations) ---------- */
const inspector = $('.inspect');
const boundsOff = $('.bounds-off');

function saveOption(name, value) {
    try {
        const saved = JSON.parse(localStorage.getItem('dev-options')) || {};
        localStorage.setItem('dev-options', JSON.stringify({ ...saved, [name]: value }));
    } catch { /* storage is blocked: the switch still works for this visit */ }
}

function applyOption(name, on) {
    root.classList.toggle(name, on);
    $(`[data-opt="${name}"]`).checked = on;
    if (name === 'dark') $('meta[name="theme-color"]').content = on ? '#191f36' : '#fcfdff';
    if (name === 'bounds') {
        boundsOff.hidden = !on;
        inspector.hidden = true;
    }
}

$$('[data-opt]').forEach(input => {
    const name = input.dataset.opt;
    applyOption(name, root.classList.contains(name));
    input.addEventListener('change', () => {
        applyOption(name, input.checked);
        // Layout bounds resets on reload, so nobody comes back to an outlined page
        if (name !== 'bounds') saveOption(name, input.checked);
    });
});

boundsOff.addEventListener('click', () => {
    applyOption('bounds', false);
    $('[data-opt="bounds"]').focus({ preventScroll: true });
});

// While bounds are on, label whatever is under the pointer with its size
document.addEventListener('pointermove', showSize);
document.addEventListener('pointerdown', showSize);
function showSize(event) {
    if (!root.classList.contains('bounds')) return;
    const el = event.target;
    if (!(el instanceof Element) || el === boundsOff) return;
    const box = el.getBoundingClientRect();
    inspector.textContent = `${el.tagName.toLowerCase()} ${Math.round(box.width)} × ${Math.round(box.height)}`;
    inspector.hidden = false;
    const x = Math.min(event.clientX + 14, root.clientWidth - inspector.offsetWidth - 8);
    const y = Math.max(event.clientY - 36, 8);
    inspector.style.transform = `translate(${x}px, ${y}px)`;
}

/* ---------- Header and navigation ---------- */
const header = $('.header');
const nav = $('.nav');
const menuBtn = $('.menu-btn');

function setMenu(open) {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.textContent = open ? 'Close' : 'Menu';
}

menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', event => event.target.closest('a') && setMenu(false));
document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !header.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        menuBtn.focus();
    }
});

const sections = $$('main > section');
let ticking = false;
function onScroll() {
    ticking = false;
    header.classList.toggle('stuck', scrollY > 8);
    const atEnd = innerHeight + scrollY >= root.scrollHeight - 4;
    const current = atEnd ? sections.at(-1) : sections.findLast(s => s.getBoundingClientRect().top < innerHeight * .4);
    $$('a', nav).forEach(link => {
        if (current && link.hash === `#${current.id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
    });
}
addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
}, { passive: true });
onScroll();

/* ---------- Reveal on scroll ---------- */
const revealer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('in');
    revealer.unobserve(entry.target);
}), { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach(el => revealer.observe(el));

/* ---------- Avatar scenes only animate while they are on screen ---------- */
const sceneWatcher = new IntersectionObserver(entries => entries.forEach(entry => {
    entry.target.classList.toggle('live', entry.isIntersecting);
}));
$$('.scene').forEach(scene => sceneWatcher.observe(scene));

/* ---------- Voice Recorder demo (animation only, the microphone is never used) ---------- */
const wave = $('.wave');
const rec = $('.rec');
const time = $('.time');
let recTimer;

for (let i = 0; i < 34; i++) {
    const bar = document.createElement('i');
    const swell = Math.sin(i * .28) ** 2;
    const jitter = Math.abs(Math.sin(i * 12.9898)) * .4;
    bar.style.setProperty('--h', Math.min(1, .08 + swell * .6 + jitter * (.3 + swell)).toFixed(3));
    bar.style.setProperty('--d', `${-(i * .37 % 1.6).toFixed(2)}s`);
    wave.append(bar);
}

rec.addEventListener('click', () => {
    const recording = rec.getAttribute('aria-pressed') !== 'true';
    rec.setAttribute('aria-pressed', recording);
    wave.classList.toggle('live', recording);
    clearInterval(recTimer);
    if (!recording) return;
    const start = Date.now();
    time.textContent = '00:00';
    recTimer = setInterval(() => {
        const s = Math.floor((Date.now() - start) / 1000);
        time.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }, 250);
});

/* ---------- Ads-Manager demo: the library's default RetryPolicy (3 retries: 1 s, 2 s, 4 s) ---------- */
const runBtn = $('.run');
const steps = $$('.retry li');
const adSlot = $('.ad-slot');

runBtn.addEventListener('click', async () => {
    runBtn.disabled = true;
    steps.forEach(step => step.className = '');
    adSlot.className = 'ad-slot';
    adSlot.textContent = 'Load failed, retrying';
    steps[0].className = 'failed';
    for (const [n, delay] of [[1, 1000], [2, 2000], [3, 4000]]) {
        steps[n].className = 'wait';
        await pause(delay);
        steps[n].className = n === 3 ? 'ok' : 'failed';
    }
    adSlot.className = 'ad-slot full';
    adSlot.textContent = 'Ad loaded';
    runBtn.disabled = false;
    runBtn.textContent = 'Run it again';
});

/* ---------- PermissionLib demo ---------- */
const permDemo = $('.perm-demo');
const permResult = {
    granted: 'onGranted runs and the camera starts.',
    denied: 'onDenied runs and shows a message.',
    permanent: 'onPermanentlyDenied runs and the settings dialog is shown.'
};
$$('.ask button').forEach((button, _, all) => button.addEventListener('click', () => {
    permDemo.dataset.answer = button.dataset.answer;
    all.forEach(b => b.setAttribute('aria-pressed', b === button));
    $('[role="status"]', permDemo).textContent = permResult[button.dataset.answer];
}));

/* ---------- Random Matrix: same phases and delays as MatrixViewModel.kt ---------- */
const grid = $('.grid');
const gameStatus = $('.game-status');
const PHASES = ['green', 'blue', 'yellow'];
const SIZE = 4;
let phase = 0;
let target = null;
let isProcessing = false;

const boxes = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const box = document.createElement('button');
    box.type = 'button';
    box.addEventListener('click', () => onBoxClick(box));
    grid.append(box);
    return box;
});

function render() {
    boxes.forEach((box, i) => {
        const colour = box.dataset.colour || 'white';
        box.className = `${colour}${box === target ? ' next' : ''}`;
        box.setAttribute('aria-label', `Box ${i + 1}, ${colour}${box === target ? ', tap this one' : ''}`);
    });
}

function highlightNext() {
    const pending = boxes.filter(box => box.dataset.colour !== PHASES[phase]);
    target = pending[Math.floor(Math.random() * pending.length)];
    render();
}

async function onBoxClick(box) {
    if (isProcessing || box !== target) return;
    isProcessing = true;
    box.dataset.colour = PHASES[phase];
    target = null;
    render();
    const done = boxes.filter(b => b.dataset.colour === PHASES[phase]).length;
    gameStatus.textContent = `${done} of ${boxes.length} ${PHASES[phase]}`;
    await pause(200);
    if (done === boxes.length) {
        await pause(600);
        phase = (phase + 1) % PHASES.length;
        if (phase === 0) {
            boxes.forEach(b => delete b.dataset.colour);
            gameStatus.textContent = 'You finished it. Play again?';
        } else {
            gameStatus.textContent = `Now turn them ${PHASES[phase]}.`;
        }
    }
    highlightNext();
    isProcessing = false;
}
highlightNext();

/* ---------- HR Handicraft demo: list to detail and back ---------- */
const tiles = $('.tiles');
const detail = $('.detail');
let openedTile;

tiles.addEventListener('click', event => {
    openedTile = event.target.closest('button');
    if (!openedTile) return;
    $('.hoop', detail).style.setProperty('--n', openedTile.style.getPropertyValue('--n'));
    $('.detail-name').textContent = openedTile.textContent;
    tiles.hidden = true;
    detail.hidden = false;
    $('.detail-name').focus({ preventScroll: true });
});
$('.back').addEventListener('click', () => {
    detail.hidden = true;
    tiles.hidden = false;
    openedTile.focus({ preventScroll: true });
});

/* ---------- KSC E-Shop demo: loading state, then a cart (no real request is made) ---------- */
const goods = $('.goods');
const cart = $('.cart');
const reload = $('.reload');
const addButtons = $$('button', goods);

function setInCart(button, on) {
    button.setAttribute('aria-pressed', on);
    button.textContent = on ? 'Added' : 'Add';
}

async function loadGoods() {
    reload.disabled = true;
    goods.classList.add('loading');
    cart.textContent = 'Loading products…';
    addButtons.forEach(button => setInCart(button, false));
    await pause(1500);
    goods.classList.remove('loading');
    cart.textContent = 'Cart is empty';
    reload.disabled = false;
}

addButtons.forEach(button => button.addEventListener('click', () => {
    setInCart(button, button.getAttribute('aria-pressed') !== 'true');
    const count = addButtons.filter(b => b.getAttribute('aria-pressed') === 'true').length;
    cart.textContent = count ? `${count} ${count === 1 ? 'item' : 'items'} in cart` : 'Cart is empty';
}));
reload.addEventListener('click', loadGoods);
new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    loadGoods();
}, { threshold: .6 }).observe(goods);

/* ---------- Tic Tac Toe demo: you are X, the phone is O ---------- */
const board = $('.board');
const turn = $('.turn');
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const MARKS = { X: 'M5 5 19 19M19 5 5 19', O: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16' };
let marks;
let playing;
let round = 0;

const cells = Array.from({ length: 9 }, (_, i) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.addEventListener('click', () => play(i));
    board.append(cell);
    return cell;
});

function mark(i, player) {
    marks[i] = player;
    cells[i].dataset.mark = player;
    cells[i].innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARKS[player]}"/></svg>`;
    cells[i].setAttribute('aria-label', `Square ${i + 1}, ${player}`);
}

// Ends the round if the last move won it or filled the board
function finished(player) {
    const line = LINES.find(l => l.every(i => marks[i] === player));
    if (!line && marks.includes('')) return false;
    playing = false;
    line?.forEach(i => cells[i].classList.add('won'));
    turn.textContent = !line ? 'A draw. Try again?' : player === 'X' ? 'You win!' : 'The phone wins.';
    return true;
}

// Win if possible, block if needed, otherwise pick any free square: beatable on purpose
function phoneMove() {
    const free = marks.flatMap((m, i) => m ? [] : i);
    const completes = player => free.find(i => LINES.some(l => l.includes(i) && l.every(n => n === i || marks[n] === player)));
    return completes('O') ?? completes('X') ?? free[Math.floor(Math.random() * free.length)];
}

async function play(i) {
    if (!playing || marks[i]) return;
    mark(i, 'X');
    if (finished('X')) return;
    playing = false;
    turn.textContent = 'The phone is thinking…';
    const thisRound = round;
    await pause(550);
    if (thisRound !== round) return;
    mark(phoneMove(), 'O');
    if (finished('O')) return;
    playing = true;
    turn.textContent = 'Your move.';
}

function newGame() {
    round++;
    marks = Array(9).fill('');
    playing = true;
    cells.forEach((cell, i) => {
        cell.className = '';
        delete cell.dataset.mark;
        cell.replaceChildren();
        cell.setAttribute('aria-label', `Square ${i + 1}, empty`);
    });
    turn.textContent = 'You are X. Your move.';
}
$('.again').addEventListener('click', newGame);
newGame();

/* ---------- Contact form ---------- */
const form = $('#contact-form');
const formStatus = $('.form-status');

form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('button', form);
    const say = (text, kind = '') => {
        formStatus.textContent = text;
        formStatus.className = `form-status ${kind}`;
    };
    button.disabled = true;
    say('Sending…');
    try {
        const response = await fetch(form.action, {
            method: 'POST',
            body: new FormData(form),
            headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error(response.status);
        form.reset();
        say('Message sent. Thank you!', 'good');
    } catch {
        say('That didn’t send. Please try again, or email me instead.', 'bad');
    } finally {
        button.disabled = false;
    }
});
