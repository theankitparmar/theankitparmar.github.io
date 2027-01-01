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

/* ---------- Clock demo: same hand angles and offset wording as the repo's time.js ---------- */
const dial = $('.dial');
const digital = $('.digital');
const offset = $('.offset');
const zoneButtons = $$('.zones button');
const turned = { hour: 0, minute: 0, second: 0 };
let zone;
let clockTimer;

function wallClock(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', second: 'numeric'
    }).formatToParts(date);
    return Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
}

function describeOffset(date) {
    const asUtc = t => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
    const ahead = Math.round((asUtc(wallClock(date, zone)) - asUtc(wallClock(date))) / 60000);
    if (!ahead) return 'Same time as you';
    const hours = Math.floor(Math.abs(ahead) / 60);
    const minutes = Math.abs(ahead) % 60;
    return `${[hours && `${hours} hr`, minutes && `${minutes} min`].filter(Boolean).join(' ')} ${ahead > 0 ? 'ahead of' : 'behind'} you`;
}

function tick() {
    clearTimeout(clockTimer);
    const now = new Date();
    const { hour, minute, second } = wallClock(now, zone);
    const angles = { hour: hour % 12 * 30 + minute / 2, minute: minute * 6 + second / 10, second: second * 6 };
    for (const [name, angle] of Object.entries(angles)) {
        // Turn the short way round, so the second hand never spins back at 12
        turned[name] += ((angle - turned[name]) % 360 + 540) % 360 - 180;
        $(`.${name}`, dial).style.transform = `rotate(${turned[name]}deg)`;
    }
    const [hh, mm, ss] = [hour, minute, second].map(n => String(n).padStart(2, '0'));
    digital.textContent = `${hh}:${mm}:${ss}`;
    dial.setAttribute('aria-label', `Analog clock showing ${hh}:${mm}`);
    // Only on change, so screen readers are not interrupted every second
    const text = zone ? describeOffset(now) : 'Your time zone';
    if (offset.textContent !== text) offset.textContent = text;
    clockTimer = setTimeout(tick, 1000 - Date.now() % 1000);
}

zoneButtons.forEach(button => button.addEventListener('click', () => {
    zone = button.dataset.zone || undefined;
    zoneButtons.forEach(b => b.setAttribute('aria-pressed', b === button));
    tick();
}));
tick();
// Keeps ticking only while it is on screen
new IntersectionObserver(entries => {
    if (entries.at(-1).isIntersecting) tick();
    else clearTimeout(clockTimer);
}).observe(dial);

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
