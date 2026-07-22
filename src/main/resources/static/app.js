/* ═══════════════════════════════════════════════════════════════
   CINEMAX – Frontend App Logic
   Handles: Auth, Movies, Showtimes, Seat Selection, Booking, Tickets
═══════════════════════════════════════════════════════════════ */

const API = '';  // Same origin – Spring Boot serves at /

// ─── STATE ───────────────────────────────────────────────────
const state = {
    token: sessionStorage.getItem('cinemax_token') || null,
    user:  JSON.parse(sessionStorage.getItem('cinemax_user') || 'null'),
    currentMovie: null,
    currentShowtime: null,
    selectedSeats: [],   // [{id, row, num, type, price}]
    movies: [],
};

// ─── INIT ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    runPreloader();
    setupNavbarScroll();
    renderNavAuth();
});

// ─── PRELOADER ───────────────────────────────────────────────
function runPreloader() {
    const flashes  = [1,2,3].map(i => document.getElementById(`flash-${i}`));
    const preloader = document.getElementById('preloader');
    const app       = document.getElementById('app');
    const starLogo  = document.querySelector('.star-logo');
    const particles = ['star-top','star-bottom','star-left','star-right'].map(id => document.getElementById(id));

    particles.forEach(p => p.style.opacity = '1');

    let currentFlash = 0;
    const flashInterval = setInterval(() => {
        flashes.forEach(f => f.style.opacity = '0');
        if (currentFlash < flashes.length * 4) {
            flashes[currentFlash % flashes.length].style.opacity = '1';
            currentFlash++;
        } else {
            clearInterval(flashInterval);
            flashes.forEach(f => f.style.opacity = '0');
            startStarSequence();
        }
    }, 180);

    function startStarSequence() {
        particles.forEach(p => { p.style.transition = 'all 1.5s cubic-bezier(0.19,1,0.22,1)'; });
        document.getElementById('star-top').style.top      = '15%';
        document.getElementById('star-bottom').style.top   = '85%';
        document.getElementById('star-left').style.left    = '15%';
        document.getElementById('star-right').style.left   = '85%';

        setTimeout(() => {
            starLogo.classList.add('glow');
            setTimeout(() => {
                preloader.style.transition = 'opacity 1.5s ease-out';
                preloader.style.opacity = '0';
                setTimeout(() => {
                    preloader.style.display = 'none';
                    app.classList.remove('hidden');
                    app.classList.add('visible');
                    showPage('home');
                    loadMovies();
                }, 1500);
            }, 2500);
        }, 1500);
    }
}

// ─── NAVBAR SCROLL ───────────────────────────────────────────
function setupNavbarScroll() {
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        navbar.classList.toggle('scrolled', window.scrollY > 60);
    });
}

// ─── AUTH STATE ──────────────────────────────────────────────
function isAdmin() {
    return state.user && state.user.roles && (state.user.roles.includes('ROLE_ADMIN') || state.user.roles.includes('ROLE_CUSTOMER_ADMIN') || state.user.roles.includes('admin') || state.user.roles.includes('ADMIN'));
}

function renderNavAuth() {
    const authArea  = document.getElementById('nav-auth-area');
    const userArea  = document.getElementById('nav-user-area');
    const nameEl    = document.getElementById('nav-username');
    const ticketsLink = document.getElementById('nav-tickets-link');
    const adminLink = document.getElementById('nav-admin-link');

    if (state.token && state.user) {
        authArea.classList.add('hidden');
        userArea.classList.remove('hidden');
        nameEl.textContent = state.user.username?.toUpperCase() || 'USER';
        if (ticketsLink) ticketsLink.style.display = 'block';
        if (adminLink) adminLink.style.display = isAdmin() ? 'block' : 'none';
    } else {
        authArea.classList.remove('hidden');
        userArea.classList.add('hidden');
        if (ticketsLink) ticketsLink.style.display = 'none';
        if (adminLink) adminLink.style.display = 'none';
    }
}

function isLoggedIn() { return !!(state.token && state.user); }

function requireAuth(page) {
    if (isLoggedIn()) {
        showPage(page);
        if (page === 'tickets') loadMyTickets();
    } else {
        openModal('modal-login');
    }
}

// ─── API HELPER ──────────────────────────────────────────────
async function apiFetch(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const resp = await fetch(API + path, { ...options, headers });
    if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({ message: `HTTP ${resp.status}` }));
        throw new Error(errBody.message || `HTTP ${resp.status}`);
    }
    return resp.json();
}

// ─── PAGE NAVIGATION ─────────────────────────────────────────
function showPage(name) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById(`page-${name}`);
    if (target) {
        target.classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

// ─── MODAL HELPERS ───────────────────────────────────────────
function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
}

function switchModal(from, to) {
    closeModal(from);
    setTimeout(() => openModal(to), 200);
}

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
        if (e.target === overlay) overlay.classList.remove('open');
    });
});

// ─── TOAST ───────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = '') {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3500);
}

// ─── AUTH: LOGIN ─────────────────────────────────────────────
async function doLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl    = document.getElementById('login-error');
    const btn      = document.getElementById('login-submit-btn');

    // Client-side validation
    errEl.classList.add('hidden');
    if (!username) {
        errEl.textContent = 'Vui lòng nhập tên đăng nhập.';
        errEl.classList.remove('hidden'); return;
    }
    if (username.length < 3) {
        errEl.textContent = 'Tên đăng nhập phải có ít nhất 3 ký tự.';
        errEl.classList.remove('hidden'); return;
    }
    if (!password || password.length < 6) {
        errEl.textContent = 'Mật khẩu phải có ít nhất 6 ký tự.';
        errEl.classList.remove('hidden'); return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>';

    try {
        const data = await apiFetch('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        state.token = data.token || data.accessToken;
        state.user  = { id: data.id, username: data.username, email: data.email, roles: data.roles };
        sessionStorage.setItem('cinemax_token', state.token);
        sessionStorage.setItem('cinemax_user', JSON.stringify(state.user));

        renderNavAuth();
        closeModal('modal-login');
        showToast(`Chào mừng, ${data.username}! ✦`, 'success');
        document.getElementById('form-login').reset();
    } catch (err) {
        errEl.textContent = 'Tên đăng nhập hoặc mật khẩu không đúng.';
        errEl.classList.remove('hidden');
    } finally {
        btn.disabled = false;
        btn.textContent = 'ĐĂNG NHẬP';
    }
}

// ─── AUTH: REGISTER ──────────────────────────────────────────
async function doRegister(e) {
    e.preventDefault();
    const fullName = document.getElementById('reg-fullname').value.trim();
    const username = document.getElementById('reg-username').value.trim();
    const email    = document.getElementById('reg-email').value.trim();
    const phone    = document.getElementById('reg-phone').value.trim();
    const password = document.getElementById('reg-password').value;
    const passwordConfirm = document.getElementById('reg-password-confirm').value;
    const errEl    = document.getElementById('register-error');
    const sucEl    = document.getElementById('register-success');
    const btn      = document.getElementById('register-submit-btn');

    errEl.classList.add('hidden');
    sucEl.classList.add('hidden');

    // Client-side validation
    if (!fullName || fullName.length < 2) {
        errEl.textContent = 'Họ tên phải có ít nhất 2 ký tự.';
        errEl.classList.remove('hidden'); return;
    }
    if (!username || username.length < 3) {
        errEl.textContent = 'Tên đăng nhập phải có ít nhất 3 ký tự.';
        errEl.classList.remove('hidden'); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errEl.textContent = 'Email không hợp lệ.';
        errEl.classList.remove('hidden'); return;
    }
    if (phone && !/^(0[3|5|7|8|9][0-9]{8}|\+84[3|5|7|8|9][0-9]{8})$/.test(phone)) {
        errEl.textContent = 'Số điện thoại không hợp lệ (VD: 0912345678).';
        errEl.classList.remove('hidden'); return;
    }
    if (!password || password.length < 6) {
        errEl.textContent = 'Mật khẩu phải có ít nhất 6 ký tự.';
        errEl.classList.remove('hidden'); return;
    }
    if (password !== passwordConfirm) {
        errEl.textContent = 'Mật khẩu xác nhận không khớp.';
        errEl.classList.remove('hidden'); return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>';

    try {
        await apiFetch('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({ fullName, username, email, phone, password })
        });

        sucEl.textContent = 'Đăng ký thành công! Bạn có thể đăng nhập ngay.';
        sucEl.classList.remove('hidden');
        document.getElementById('form-register').reset();
        setTimeout(() => switchModal('modal-register', 'modal-login'), 2000);
    } catch (err) {
        // Parse server validation errors (may be a map or a message string)
        let msg = 'Đăng ký thất bại. Vui lòng thử lại.';
        if (err.message) {
            try {
                const parsed = JSON.parse(err.message);
                msg = Object.values(parsed).join(', ');
            } catch {
                msg = err.message;
            }
        }
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
    } finally {
        btn.disabled = false;
        btn.textContent = 'TẠO TÀI KHOẢN';
    }
}

// ─── AUTH: LOGOUT ─────────────────────────────────────────────
function logout() {
    state.token = null;
    state.user  = null;
    sessionStorage.removeItem('cinemax_token');
    sessionStorage.removeItem('cinemax_user');
    renderNavAuth();
    showPage('home');
    showToast('Đã đăng xuất.');
}

// ─── MOVIES ──────────────────────────────────────────────────
async function loadMovies() {
    const grid = document.getElementById('movie-grid');
    // Keep skeletons while loading
    try {
        const movies = await apiFetch('/api/public/movies');
        state.movies = movies;
        renderMovieGrid(movies);
        if (movies.length > 0) updateHero(movies[0]);
    } catch (err) {
        // Show demo movies if API fails (DB not seeded yet)
        renderDemoMovies();
    }
}

const DEMO_MOVIES = [
    { id: null, title: 'INTERSTELLAR',  description: 'The end of Earth will not be the end of us.', durationMinutes: 169, posterUrl: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=600&q=80' },
    { id: null, title: 'CYBERPUNK EDGE', description: 'A neon-drenched journey through the digital frontier.', durationMinutes: 142, posterUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80' },
    { id: null, title: 'THE RED BLADE',  description: 'Honour is the sharpest weapon of all.', durationMinutes: 128, posterUrl: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=600&q=80' },
    { id: null, title: 'DARK OCEAN',    description: 'The deep hides more than darkness.', durationMinutes: 115, posterUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80' },
];

function renderDemoMovies() {
    state.movies = DEMO_MOVIES;
    renderMovieGrid(DEMO_MOVIES);
    updateHero(DEMO_MOVIES[0]);
}

function renderMovieGrid(movies) {
    const grid = document.getElementById('movie-grid');
    if (!movies || movies.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:4rem;color:var(--white-60);font-style:italic;">Chưa có phim nào đang chiếu.</div>`;
        return;
    }
    grid.innerHTML = movies.map((m, idx) => `
        <div class="movie-card" onclick="selectMovie(${idx})" id="movie-card-${idx}">
            <img class="movie-card-img"
                 src="${m.posterUrl || `https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=600&q=80`}"
                 alt="${m.title}"
                 onerror="this.src='https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80'">
            <div class="movie-card-genre">NOW SHOWING</div>
            <div class="movie-card-overlay">
                <div class="movie-card-title">${m.title}</div>
                <div class="movie-card-meta">${m.durationMinutes ? m.durationMinutes + ' PHÚT' : ''}</div>
                <button class="btn-card" onclick="event.stopPropagation(); selectMovie(${idx})">ĐẶT VÉ</button>
            </div>
        </div>
    `).join('');
}

function updateHero(movie) {
    if (!movie) return;
    const heroTitle = document.getElementById('hero-title');
    const heroDesc  = document.getElementById('hero-desc');
    const heroImg   = document.getElementById('hero-img');
    if (heroTitle) heroTitle.textContent = movie.title || 'CINEMAX';
    if (heroDesc)  heroDesc.textContent  = movie.description || '';
    if (heroImg && movie.posterUrl) heroImg.src = movie.posterUrl;
}

// ─── MOVIE SELECTION → SHOWTIMES ─────────────────────────────
async function selectMovie(idx) {
    const movie = state.movies[idx];
    if (!movie) return;
    state.currentMovie = movie;
    state.currentShowtime = null;
    state.selectedSeats = [];

    // Render movie header
    const header = document.getElementById('showtime-movie-header');
    header.innerHTML = `
        <img class="page-movie-poster"
             src="${movie.posterUrl || 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=200&q=80'}"
             alt="${movie.title}"
             onerror="this.src='https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=200&q=80'">
        <div class="page-movie-info">
            <h2>${movie.title}</h2>
            <p>${movie.durationMinutes ? movie.durationMinutes + ' PHÚT · ' : ''}${movie.description || ''}</p>
        </div>
    `;

    showPage('showtimes');
    await loadShowtimes(movie.id);
}

async function handleHeroBook() {
    if (state.movies.length > 0) {
        selectMovie(0);
    } else {
        openModal('modal-login');
    }
}

// ─── SHOWTIMES ───────────────────────────────────────────────
async function loadShowtimes(movieId) {
    const grid = document.getElementById('showtime-grid');
    grid.innerHTML = '<div style="color:var(--white-60);padding:2rem">Đang tải suất chiếu...</div>';

    try {
        const url = movieId ? `/api/public/showtimes?movieId=${movieId}` : '/api/public/showtimes';
        const showtimes = await apiFetch(url);

        if (!showtimes || showtimes.length === 0) {
            grid.innerHTML = `<div class="showtime-empty">Chưa có suất chiếu nào cho phim này.<br><small style="opacity:0.5">Vui lòng quay lại sau.</small></div>`;
            return;
        }

        grid.innerHTML = showtimes.map(s => {
            const dt  = new Date(s.startTime);
            const time = dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            const date = dt.toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });
            return `
                <div class="showtime-card" onclick="selectShowtime(${JSON.stringify(s).replace(/"/g,'&quot;')})">
                    <div class="showtime-time">${time}</div>
                    <div class="showtime-room">${date} · ${s.roomName || 'Phòng chiếu'}</div>
                    <div class="showtime-price">${formatPrice(s.basePrice)}</div>
                </div>
            `;
        }).join('');
    } catch (err) {
        grid.innerHTML = `<div class="showtime-empty">Không thể tải suất chiếu. Vui lòng thử lại.</div>`;
    }
}

// ─── SEAT SELECTION ──────────────────────────────────────────
async function selectShowtime(showtime) {
    if (!isLoggedIn()) {
        // Save intended action, open login
        openModal('modal-login');
        showToast('Vui lòng đăng nhập để đặt vé.', 'error');
        return;
    }

    state.currentShowtime = showtime;
    state.selectedSeats = [];

    const dt   = new Date(showtime.startTime);
    const time = dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const date = dt.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
    document.getElementById('summary-showtime').textContent = `${showtime.movieTitle || state.currentMovie?.title} · ${date} ${time}`;
    updateSummary();

    showPage('seats');
    await loadSeats(showtime.id);
}

async function loadSeats(showtimeId) {
    const seatMap = document.getElementById('seat-map');
    seatMap.innerHTML = '<div style="color:var(--white-60);padding:2rem;text-align:center">Đang tải sơ đồ ghế...</div>';

    try {
        const seats = await apiFetch(`/api/public/showtimes/${showtimeId}/seats`);
        renderSeatMap(seats);
    } catch (err) {
        // Demo seat map if no data
        renderDemoSeatMap();
    }
}

function renderSeatMap(seats) {
    const seatMap = document.getElementById('seat-map');
    if (!seats || seats.length === 0) {
        renderDemoSeatMap();
        return;
    }

    // Group by row
    const rows = {};
    seats.forEach(s => {
        if (!rows[s.rowLetter]) rows[s.rowLetter] = [];
        rows[s.rowLetter].push(s);
    });

    const rowKeys = Object.keys(rows).sort();
    seatMap.innerHTML = rowKeys.map(row => {
        const rowSeats = rows[row].sort((a, b) => a.seatNumber - b.seatNumber);
        return `
            <div class="seat-row">
                <div class="seat-row-label">${row}</div>
                ${rowSeats.map(s => {
                    const typeClass = s.type === 'VIP' ? 'vip-seat' : 'normal-seat';
                    const occupied  = s.occupied ? 'occupied' : '';
                    return `<div class="seat ${typeClass} ${occupied}"
                                 id="seat-${s.id}"
                                 data-id="${s.id}"
                                 data-row="${s.rowLetter}"
                                 data-num="${s.seatNumber}"
                                 data-type="${s.type}"
                                 onclick="${s.occupied ? '' : `toggleSeat(${s.id},'${s.rowLetter}',${s.seatNumber},'${s.type}')`}"
                                 title="${s.rowLetter}${s.seatNumber} ${s.type}">${s.seatNumber}</div>`;
                }).join('')}
            </div>
        `;
    }).join('');
}

function renderDemoSeatMap() {
    // Generate demo 8x10 seat map
    const seatMap = document.getElementById('seat-map');
    const rows = ['A','B','C','D','E','F','G','H'];
    const cols = 10;
    const vipRows = ['F','G','H'];
    let id = 1;
    seatMap.innerHTML = rows.map(row => {
        const isVip = vipRows.includes(row);
        return `
            <div class="seat-row">
                <div class="seat-row-label">${row}</div>
                ${Array.from({length: cols}, (_, i) => {
                    const num = i + 1;
                    const occupied = Math.random() < 0.18; // ~18% pre-occupied
                    const type = isVip ? 'VIP' : 'NORMAL';
                    const cls  = isVip ? 'vip-seat' : 'normal-seat';
                    const sid  = `demo-${id++}`;
                    return `<div class="seat ${cls} ${occupied ? 'occupied' : ''}"
                                 id="seat-${sid}"
                                 data-id="${sid}"
                                 data-row="${row}"
                                 data-num="${num}"
                                 data-type="${type}"
                                 onclick="${occupied ? '' : `toggleSeat('${sid}','${row}',${num},'${type}')`}"
                                 title="${row}${num} ${type}">${num}</div>`;
                }).join('')}
            </div>
        `;
    }).join('');
}

function toggleSeat(id, row, num, type) {
    const idx = state.selectedSeats.findIndex(s => s.id === id);
    const el  = document.getElementById(`seat-${id}`);
    if (idx === -1) {
        state.selectedSeats.push({ id, row, num, type });
        el.classList.add('selected');
    } else {
        state.selectedSeats.splice(idx, 1);
        el.classList.remove('selected');
    }
    updateSummary();
}

function updateSummary() {
    const basePrice  = state.currentShowtime?.basePrice || 80000;
    const seats      = state.selectedSeats;
    const total      = seats.reduce((sum, s) => sum + (s.type === 'VIP' ? basePrice * 1.5 : basePrice), 0);
    const seatsLabel = seats.length > 0
        ? seats.map(s => `${s.row}${s.num}`).join(', ')
        : 'Chưa chọn ghế nào';
    const btn = document.getElementById('btn-confirm-booking');
    document.getElementById('summary-seats-label').textContent = seatsLabel;
    document.getElementById('summary-total-price').textContent = formatPrice(total);
    if (btn) btn.disabled = seats.length === 0;
}

// ─── BOOKING CONFIRMATION ────────────────────────────────────
function confirmBooking() {
    if (state.selectedSeats.length === 0) return;

    const basePrice = state.currentShowtime?.basePrice || 80000;
    const seats     = state.selectedSeats;
    const total     = seats.reduce((sum, s) => sum + (s.type === 'VIP' ? basePrice * 1.5 : basePrice), 0);
    const movie     = state.currentShowtime?.movieTitle || state.currentMovie?.title || '—';

    const dt   = state.currentShowtime ? new Date(state.currentShowtime.startTime) : null;
    const time = dt ? dt.toLocaleString('vi-VN', { hour:'2-digit', minute:'2-digit', day:'numeric', month:'numeric', year:'numeric' }) : '—';
    const room = state.currentShowtime?.roomName || '—';

    document.getElementById('booking-confirm-details').innerHTML = `
        <div class="confirm-row"><span class="label">PHIM</span><span class="value">${movie}</span></div>
        <div class="confirm-row"><span class="label">SUẤT CHIẾU</span><span class="value">${time}</span></div>
        <div class="confirm-row"><span class="label">PHÒNG</span><span class="value">${room}</span></div>
        <div class="confirm-row"><span class="label">GHẾ</span><span class="value">${seats.map(s=>`${s.row}${s.num}${s.type==='VIP'?' ★':''}`).join(', ')}</span></div>
        <div class="confirm-row"><span class="label">SỐ LƯỢNG</span><span class="value">${seats.length} vé</span></div>
        <div class="confirm-row"><span class="label">TỔNG TIỀN</span><span class="value gold">${formatPrice(total)}</span></div>
    `;

    openModal('modal-booking-confirm');
}

async function finalConfirmBooking() {
    const btn = document.getElementById('btn-final-confirm');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Đang xử lý...';

    try {
        const realSeatIds = state.selectedSeats
            .map(s => s.id)
            .filter(id => typeof id === 'number' || /^\d+$/.test(String(id)));

        const payload = {
            showtimeId: state.currentShowtime?.id,
            seatIds: realSeatIds.map(Number)
        };

        if (!payload.showtimeId) throw new Error('Vui lòng chọn suất chiếu thực từ API.');

        await apiFetch('/api/bookings/create', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        closeModal('modal-booking-confirm');
        const basePrice = state.currentShowtime?.basePrice || 80000;
        const total = state.selectedSeats.reduce((s, seat) => s + (seat.type === 'VIP' ? basePrice * 1.5 : basePrice), 0);
        document.getElementById('success-msg').textContent =
            `Bạn đã đặt ${state.selectedSeats.length} vé · Tổng: ${formatPrice(total)}`;
        state.selectedSeats = [];
        showPage('success');
    } catch (err) {
        showToast(err.message || 'Đặt vé thất bại. Vui lòng thử lại.', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'ĐẶT VÉ';
    }
}

// ─── MY TICKETS ──────────────────────────────────────────────
async function loadMyTickets() {
    const list = document.getElementById('tickets-list');
    list.innerHTML = '<div style="color:var(--white-60);text-align:center;padding:3rem">Đang tải vé của bạn...</div>';

    try {
        const bookings = await apiFetch('/api/bookings/my-bookings');
        if (!bookings || bookings.length === 0) {
            list.innerHTML = `
                <div class="tickets-empty">
                    <div class="empty-icon">✦</div>
                    <h3>Chưa Có Vé Nào</h3>
                    <p>Bạn chưa đặt vé nào. Hãy chọn một bộ phim và trải nghiệm ngay!</p>
                    <br>
                    <button class="btn-hero" onclick="showPage('home')" style="margin-top:1.5rem">XEM PHIM NGAY</button>
                </div>
            `;
            return;
        }

        list.innerHTML = bookings.map(b => {
            const dt   = b.bookingTime ? new Date(b.bookingTime) : null;
            const date = dt ? dt.toLocaleDateString('vi-VN', { day:'numeric', month:'long', year:'numeric' }) : '—';
            const seats = b.tickets?.map(t => `${t.seat?.rowLetter || ''}${t.seat?.seatNumber || ''}`).join(', ') || '—';
            const movie = b.showtime?.movie?.title || '—';
            const showDt = b.showtime?.startTime ? new Date(b.showtime.startTime) : null;
            const showTime = showDt ? showDt.toLocaleString('vi-VN', { hour:'2-digit', minute:'2-digit', day:'numeric', month:'numeric', year:'numeric' }) : '—';

            let actionButtons = '';
            if (b.status === 'PENDING') {
                const isPast = showDt && showDt < new Date();
                if (!isPast) {
                    actionButtons = `
                        <button class="btn-pay-ticket" onclick="payBooking(${b.id})">💳 THANH TOÁN</button>
                        <button class="btn-cancel-ticket" onclick="cancelBooking(${b.id})">✖ HỦY VÉ</button>
                    `;
                }
            }

            const statusColors = {
                PENDING: '#f59e0b',
                PAID: '#10b981',
                CANCELLED: '#ef4444'
            };
            const statusColor = statusColors[b.status] || '#888';

            return `
                <div class="ticket-card" id="ticket-${b.id}">
                    <div class="ticket-stripe"></div>
                    <div class="ticket-body">
                        <div>
                            <div class="ticket-field-label">PHIM</div>
                            <div class="ticket-field-value">${movie}</div>
                        </div>
                        <div>
                            <div class="ticket-field-label">NGÀY ĐẶT</div>
                            <div class="ticket-field-value">${date}</div>
                        </div>
                        <div>
                            <div class="ticket-field-label">GHẾ</div>
                            <div class="ticket-field-value">${seats}</div>
                        </div>
                        <div>
                            <div class="ticket-field-label">TỔNG TIỀN</div>
                            <div class="ticket-field-value gold">${formatPrice(b.totalAmount)}</div>
                        </div>
                        <div>
                            <div class="ticket-field-label">MÃ VÉ</div>
                            <div class="ticket-field-value">#${String(b.id).padStart(6,'0')}</div>
                        </div>
                    </div>
                    <div class="ticket-status">
                        <span class="status-badge ${b.status}">${statusLabel(b.status)}</span>
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        list.innerHTML = `<div class="tickets-empty"><div class="empty-icon">✕</div><h3>Không thể tải vé</h3><p>${err.message}</p></div>`;
    }
}

// ─── UTILS ───────────────────────────────────────────────────
function formatPrice(amount) {
    if (!amount && amount !== 0) return '—';
    return new Intl.NumberFormat('vi-VN', { style:'currency', currency:'VND' }).format(amount);
}

function statusLabel(status) {
    const labels = { PENDING: 'CHỜ THANH TOÁN', PAID: 'ĐÃ THANH TOÁN', CANCELLED: 'ĐÃ HỦY' };
    return labels[status] || status;
}

// ─── ADMIN PANEL ──────────────────────────────────────────────
let adminState = {
    movies: [],
    cinemas: []
};

async function showAdminPage() {
    if (!isAdmin()) {
        showToast('Bạn không có quyền truy cập trang quản trị.', 'error');
        showPage('home');
        return;
    }
    showPage('admin');
    switchAdminTab('movies');
}

function switchAdminTab(tabName) {
    // Switch tabs buttons UI
    document.querySelectorAll('.admin-tab').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    if (activeBtn) activeBtn.classList.add('active');

    // Switch tab content visibility
    document.querySelectorAll('.admin-tab-content').forEach(content => content.classList.remove('active'));
    const activeContent = document.getElementById(`admin-tab-${tabName}`);
    if (activeContent) activeContent.classList.add('active');

    // Load data
    if (tabName === 'movies') {
        loadAdminMovies();
    } else if (tabName === 'cinemas') {
        loadAdminCinemas();
    }
}

async function loadAdminMovies() {
    const tbody = document.getElementById('admin-movies-list');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;">Đang tải danh sách phim...</td></tr>';
    try {
        const movies = await apiFetch('/api/public/movies');
        adminState.movies = movies;
        if (movies.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--white-60);">Chưa có phim nào.</td></tr>';
            return;
        }
        tbody.innerHTML = movies.map((m, index) => `
            <tr>
                <td>
                    <img src="${m.posterUrl || 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=200&q=80'}" 
                         alt="${m.title}" 
                         style="width: 50px; height: 75px; object-fit: cover;"
                         onerror="this.src='https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=200&q=80'">
                </td>
                <td style="font-weight: 500;">${m.title}</td>
                <td>${m.durationMinutes ? m.durationMinutes + ' phút' : '—'}</td>
                <td>${m.releaseDate ? new Date(m.releaseDate).toLocaleDateString('vi-VN') : '—'}</td>
                <td style="text-align: right;">
                    <button class="btn-nav-login" style="padding: 0.4rem 0.8rem; font-size: 0.65rem; margin-right: 0.5rem;" onclick="openMovieForm(${index})">SỬA</button>
                    <button class="btn-nav-logout" style="padding: 0.4rem 0.8rem; font-size: 0.65rem; background: var(--red); color: white;" onclick="deleteMovie(${m.id})">XÓA</button>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--red);">${err.message || 'Không thể tải danh sách phim.'}</td></tr>`;
    }
}

async function loadAdminCinemas() {
    const tbody = document.getElementById('admin-cinemas-list');
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;padding:2rem;">Đang tải danh sách rạp...</td></tr>';
    try {
        const cinemas = await apiFetch('/api/public/cinemas');
        adminState.cinemas = cinemas;
        if (cinemas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;padding:2rem;color:var(--white-60);">Chưa có rạp nào.</td></tr>';
            return;
        }
        tbody.innerHTML = cinemas.map(c => `
            <tr>
                <td style="font-weight: 500;">${c.name}</td>
                <td>${c.location || '—'}</td>
                <td style="text-align: right; color: var(--white-20); font-style: italic; font-size: 0.75rem;">Mặc định</td>
            </tr>
        `).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center;padding:2rem;color:var(--red);">${err.message || 'Không thể tải danh sách rạp.'}</td></tr>`;
    }
}

function openMovieForm(index = null) {
    const form = document.getElementById('form-movie');
    form.reset();

    const titleEl = document.getElementById('movie-modal-title');
    const idInput = document.getElementById('movie-form-id');

    if (index !== null) {
        const movie = adminState.movies[index];
        titleEl.textContent = 'Cập Nhật Phim';
        idInput.value = movie.id;
        document.getElementById('movie-form-title').value = movie.title || '';
        document.getElementById('movie-form-desc').value = movie.description || '';
        document.getElementById('movie-form-duration').value = movie.durationMinutes || '';
        
        // Format date to yyyy-MM-dd
        if (movie.releaseDate) {
            const date = new Date(movie.releaseDate);
            const formattedDate = date.toISOString().substring(0, 10);
            document.getElementById('movie-form-release').value = formattedDate;
        }
        
        document.getElementById('movie-form-poster').value = movie.posterUrl || '';
        document.getElementById('movie-form-trailer').value = movie.trailerUrl || '';
    } else {
        titleEl.textContent = 'Thêm Phim Mới';
        idInput.value = '';
    }

    openModal('modal-movie');
}

async function saveMovie(e) {
    e.preventDefault();
    const id = document.getElementById('movie-form-id').value;
    const title = document.getElementById('movie-form-title').value.trim();
    const description = document.getElementById('movie-form-desc').value.trim();
    const durationMinutes = parseInt(document.getElementById('movie-form-duration').value);
    const releaseDate = document.getElementById('movie-form-release').value;
    const posterUrl = document.getElementById('movie-form-poster').value.trim();
    const trailerUrl = document.getElementById('movie-form-trailer').value.trim();
    const btn = document.getElementById('movie-submit-btn');

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Đang xử lý...';

    const payload = { title, description, durationMinutes, releaseDate, posterUrl, trailerUrl };

    try {
        if (id) {
            await apiFetch(`/api/admin/movies/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            showToast('Cập nhật phim thành công!', 'success');
        } else {
            await apiFetch('/api/admin/movies', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            showToast('Thêm phim mới thành công!', 'success');
        }
        closeModal('modal-movie');
        loadAdminMovies();
        loadMovies(); // Refresh home page movies list
    } catch (err) {
        showToast(err.message || 'Lưu thông tin phim thất bại.', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'LƯU THÔNG TIN';
    }
}

async function deleteMovie(id) {
    if (!confirm('Bạn có chắc chắn muốn xóa bộ phim này?')) return;
    try {
        await apiFetch(`/api/admin/movies/${id}`, {
            method: 'DELETE'
        });
        showToast('Xóa phim thành công!', 'success');
        loadAdminMovies();
        loadMovies(); // Refresh home page movies list
    } catch (err) {
        showToast(err.message || 'Xóa phim thất bại.', 'error');
    }
}

function openCinemaForm() {
    document.getElementById('form-cinema').reset();
    openModal('modal-cinema');
}

async function saveCinema(e) {
    e.preventDefault();
    const name = document.getElementById('cinema-form-name').value.trim();
    const address = document.getElementById('cinema-form-address').value.trim();
    const description = document.getElementById('cinema-form-description')?.value.trim() || '';
    const btn = document.getElementById('cinema-submit-btn');

    // Client-side validation
    if (!name || name.length < 2) {
        showToast('Tên rạp phải có ít nhất 2 ký tự.', 'error'); return;
    }
    if (!address || address.length < 5) {
        showToast('Địa chỉ phải có ít nhất 5 ký tự.', 'error'); return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Đang tạo...';

    try {
        await apiFetch('/api/admin/cinemas', {
            method: 'POST',
            body: JSON.stringify({ name, address, description })
        });
        showToast('Tạo rạp chiếu mới thành công!', 'success');
        closeModal('modal-cinema');
        loadAdminCinemas();
    } catch (err) {
        showToast(err.message || 'Tạo rạp thất bại.', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'TẠO RẠP';
    }
}
