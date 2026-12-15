
/* =================================
   WOOFERS & WHISKERS PET HOTEL
   BOOKING SYSTEM
================================= */

/* =================================
   SUPABASE CONNECTION
================================= */

const SUPABASE_URL = "https://nnxuncyioinsuojulwfq.supabase.co";

// Replace this with your actual Supabase publishable key
const SUPABASE_KEY = "sb_publishable_KeUGfKtYTDqgovsrXIxsQQ_IQ6IcQdR";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

/* NEW: short helpers */
const $ = id => document.getElementById(id);

function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 3500);
}

/* =================================
   BOOKING SYSTEM SETUP
================================= */

let step = 0;

const steps = [...document.querySelectorAll('.step')];
const progress = [...document.querySelectorAll('#progress span')];
const labels = [...document.querySelectorAll('.step-labels span')];

const today = new Date();

const iso = d => {
    const z = new Date(
        d.getTime() - d.getTimezoneOffset() * 60000
    );

    return z.toISOString().slice(0, 10);
};

const todayString = iso(today);

document.getElementById('checkin').min = todayString;
document.getElementById('checkout').min = todayString;


/* =================================
   SPECIES SELECTION
================================= */

document.getElementById('species').addEventListener('change', e => {
    const isOther = e.target.value === 'Other';

    document.getElementById('otherSpeciesWrap')
        .classList.toggle('hidden', !isOther);

    document.getElementById('otherSpecies').required = isOther;
});


/* =================================
   DATE SELECTION
================================= */

document.getElementById('checkin').addEventListener('change', () => {
    const checkin = document.getElementById('checkin').value;
    const checkout = document.getElementById('checkout');

    checkout.min = checkin || todayString;

    if (checkout.value && checkout.value <= checkin) {
        checkout.value = '';
    }

    updatePrice();
});

document.getElementById('checkout')
    .addEventListener('change', updatePrice);


/* =================================
   ROOM PRICE UPDATES
================================= */

document.querySelectorAll('input[name="room"]')
    .forEach(room => {
        room.addEventListener('change', updatePrice);
    });


/* =================================
   START BOOKING
   NEW: optional roomName, used by the
   "Book this room" buttons in Room Details
================================= */

function startBooking(roomName) {
    if (roomName) {
        const r = [...document.querySelectorAll('input[name="room"]')]
            .find(i => i.value === roomName);

        if (r) {
            r.checked = true;
            updatePrice();
        }
    }

    document.getElementById('home').classList.add('hidden');

    document.getElementById('booking')
        .classList.add('active');

    showStep(0);
}


/* =================================
   DISPLAY BOOKING STEPS
================================= */

function showStep(n) {
    step = n;

    steps.forEach((el, i) => {
        el.classList.toggle('hidden', i !== n);
    });

    progress.forEach((el, i) => {
        el.classList.toggle('done', i <= n);
    });

    labels.forEach((el, i) => {
        el.classList.toggle('current', i === n);
    });

    document.getElementById('backBtn').style.visibility =
        n === 0 ? 'hidden' : 'visible';

    const nextBtn = document.getElementById('nextBtn');

    nextBtn.textContent =
        n === 3 ? 'Confirm booking ✓' : 'Continue →';

    nextBtn.onclick =
        n === 3 ? submitBooking : nextStep;

    if (n === 3) {
        buildSummary();
        renderPayment(); /* NEW */
    }

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}


/* =================================
   VALIDATE FORM INFORMATION
================================= */

function validate(n) {
    let ok = true;

    if (n === 0) {
        const requiredFields = [
            'petName',
            'species',
            'breed',
            'gender',
            'fixed',
            'age',
            'weight',
            'vaccine',
            'basicFeed'
        ];

        requiredFields.forEach(id => {
            const el = document.getElementById(id);

            if (!el.value.trim()) {
                ok = false;
            }
        });

        const age = Number(document.getElementById('age').value);

        if (!Number.isFinite(age) || age < 0) {
            ok = false;
        }

        if (
            document.getElementById('species').value === 'Other' &&
            !document.getElementById('otherSpecies').value.trim()
        ) {
            ok = false;
        }

        document.getElementById('err0').style.display =
            ok ? 'none' : 'block';
    }

    if (n === 2) {
        const ci = document.getElementById('checkin').value;
        const co = document.getElementById('checkout').value;

        const owner = document.getElementById('owner').value.trim();
        const phone = document.getElementById('phone').value.trim();

        ok = !!(
            ci &&
            co &&
            ci >= todayString &&
            co > ci &&
            owner &&
            phone &&
            selectedRoom()
        );

        document.getElementById('err2').style.display =
            ok ? 'none' : 'block';
    }

    /* NEW: online payments need a reference number */
    if (n === 3) {
        ok = payMethod() === 'Cash' || !!$('payRef').value.trim();

        $('err3').textContent = 'Please enter the reference number from your payment.';
        $('err3').style.display = ok ? 'none' : 'block';
    }

    return ok;
}


/* =================================
   NEXT AND BACK BUTTONS
================================= */

function nextStep() {
    if (!validate(step)) {
        return;
    }

    if (step === 2) {
        updatePrice();
    }

    showStep(Math.min(step + 1, 3));
}

function prevStep() {
    showStep(Math.max(step - 1, 0));
}


/* =================================
   GET INPUT VALUES
================================= */

function val(id) {
    return document.getElementById(id).value || '—';
}


/* =================================
   GET CHECKED CHECKBOXES
================================= */

function checked(name) {
    return [
        ...document.querySelectorAll(
            `input[name="${name}"]:checked`
        )
    ].map(el => el.value);
}


/* =================================
   GET SELECTED RADIO BUTTON
================================= */

function selected(name) {
    return document.querySelector(
        `input[name="${name}"]:checked`
    )?.value || '—';
}


/* =================================
   CALCULATE NUMBER OF NIGHTS
================================= */

function getNights() {
    const ci = document.getElementById('checkin').value;
    const co = document.getElementById('checkout').value;

    if (!ci || !co) {
        return 0;
    }

    const a = new Date(ci + 'T00:00:00');
    const b = new Date(co + 'T00:00:00');

    return Math.max(
        0,
        Math.round((b - a) / 86400000)
    );
}


/* =================================
   GET SELECTED ROOM
================================= */

function selectedRoom() {
    return document.querySelector(
        'input[name="room"]:checked'
    );
}


/* =================================
   CALCULATE BOOKING PRICE
================================= */

function updatePrice() {
    const nights = getNights();

    const room = selectedRoom();

    const rate = Number(room?.dataset.price || 525);

    const total = nights * rate;

    document.getElementById('priceSummary').innerHTML = `
        <strong>Stay Estimate</strong>

        <p>
            ${
                nights > 0
                    ? `${nights} nights × ₱${rate.toLocaleString('en-PH')}
                       = <b>₱${total.toLocaleString('en-PH')}</b>`
                    : 'Select valid check-in and check-out dates.'
            }
        </p>

        <small>
            Midpoint estimates only. Final rates and availability
            are confirmed by the hotel.
        </small>
    `;
}


/* =================================
   PROTECT USER-ENTERED TEXT
================================= */

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}


/* =================================
   ONLINE PAYMENT (NEW)
   EDIT the bracketed details below
================================= */

const PAYMENT = {
    Cash: {
        title: 'Pay in cash',
        lines: [],
        note: 'Please pay at check-in. We may ask for a deposit for longer stays.'
    },
    GCash: {
        title: 'Pay with GCash',
        lines: [
            ['Account name', '[Account holder name]'],
            ['GCash number', '[09XX XXX XXXX]']
        ],
        note: 'Send the amount, then enter the reference number below.'
    },
    BDO: {
        title: 'Pay by BDO transfer',
        lines: [
            ['Account name', '[Account holder name]'],
            ['Account number', '[0000 0000 0000]'],
            ['Branch', '[Branch name]']
        ],
        note: 'Use online banking or the BDO app, then enter the reference number below.'
    },
    'Other bank': {
        title: 'Pay by other bank (InstaPay / PESONet)',
        lines: [
            ['Bank', '[Bank name]'],
            ['Account name', '[Account holder name]'],
            ['Account number', '[0000 0000 0000]']
        ],
        note: 'InstaPay is usually instant. Enter the reference number from your receipt below.'
    }
};

function payMethod() {
    return document.querySelector('input[name="pay"]:checked')?.value || 'Cash';
}

function renderPayment() {
    const m = payMethod();
    const p = PAYMENT[m];

    $('payPanel').innerHTML =
        `<strong>${escapeHtml(p.title)}</strong>` +
        p.lines.map(([k, v]) =>
            `<p><span>${escapeHtml(k)}</span> <b>${escapeHtml(v)}</b></p>`
        ).join('') +
        `<p class="ww-note">${escapeHtml(p.note)}</p>`;

    $('payProof').classList.toggle('hidden', m === 'Cash');
}

document.querySelectorAll('input[name="pay"]')
    .forEach(r => r.addEventListener('change', renderPayment));


/* =================================
   CREATE BOOKING SUMMARY
================================= */

function buildSummary() {
    const species = val('species') === 'Other'
        ? val('otherSpecies')
        : val('species');

    const room = selected('room');

    const total =
        getNights() *
        Number(selectedRoom()?.dataset.price || 525);

    const safe = id => escapeHtml(val(id));

    const html = `
        <strong>🐾 ${safe('petName')} — booking summary</strong>

        <p>
            <b>Pet:</b> ${escapeHtml(species)}
            · ${safe('breed')}
            · ${safe('gender')}
            · ${safe('age')} ${safe('ageUnit')}
            · ${safe('weight')}
        </p>

        <p>
            <b>Spayed/neutered:</b> ${safe('fixed')}
            · <b>Vaccines:</b> ${safe('vaccine')}
        </p>

        <p>
            <b>Temperament:</b>
            ${escapeHtml(checked('temper').join(', ') || 'Not specified')}
        </p>

        <p>
            <b>Basic feeding:</b> ${safe('basicFeed')}
        </p>

        <p>
            <b>Grooming:</b> ${escapeHtml(selected('groom'))}
        </p>

        <p>
            <b>Food:</b> ${escapeHtml(selected('food'))}
            · <b>Frequency:</b> ${safe('feedFrequency')}
        </p>

        <p>
            <b>Play:</b> ${escapeHtml(selected('play'))}
        </p>

        <p>
            <b>Health monitoring:</b>
            ${escapeHtml(checked('health').join(', ') || 'None selected')}
        </p>

        <p>
            <b>Room:</b> ${escapeHtml(room)}
        </p>

        <p>
            <b>Check-in:</b> ${safe('checkin')}
            · <b>Check-out:</b> ${safe('checkout')}
            (${getNights()} nights)
        </p>

        <p>
            <b>Owner:</b> ${safe('owner')}
            · <b>Contact:</b> ${safe('phone')}
            · <b>Email:</b> ${safe('email')}
        </p>

        <p>
            <b>Estimated boarding total:</b>
            ₱${total.toLocaleString('en-PH')}
        </p>

        <p>
            <b>Care notes:</b> ${safe('careNotes')}
            ${
                val('extraNotes') === '—'
                    ? ''
                    : ' · ' + safe('extraNotes')
            }
        </p>
    `;

    document.getElementById('finalSummary').innerHTML = html;
}


/* =================================
   SUBMIT BOOKING TO SUPABASE
================================= */

async function submitBooking() {

    if (!validate(0) || !validate(2)) {
        showStep(!validate(0) ? 0 : 2);
        return;
    }

    if (!validate(3)) { /* NEW */
        return;
    }

    const nextBtn = document.getElementById('nextBtn');

    nextBtn.disabled = true;
    nextBtn.textContent = 'Submitting...';

    try {

        const data = {
            pet_name: val('petName'),
            species: val('species') === 'Other'
                ? val('otherSpecies')
                : val('species'),
            breed: val('breed'),
            owner: val('owner'),
            phone: val('phone'),
            email: val('email') === '—' ? null : val('email'),
            checkin: val('checkin'),
            checkout: val('checkout'),
            room: selected('room'),
            status: 'Pending',

            /* NEW: payment */
            payment_method: payMethod(),
            payment_reference: payMethod() === 'Cash'
                ? null
                : $('payRef').value.trim()
        };

        // Insert booking into the bookings table
        let { error } = await supabaseClient
            .from('bookings')
            .insert([data]);

        /* NEW: if the payment columns were not added yet, still save the booking */
        if (error && /payment_/.test(error.message)) {
            console.warn('Add payment_method and payment_reference columns to the bookings table.');

            delete data.payment_method;
            delete data.payment_reference;

            ({ error } = await supabaseClient
                .from('bookings')
                .insert([data]));
        }

        if (error) {
            throw error;
        }

        console.log('Booking successfully saved!');

        buildSummary();

        document.querySelector('.booking-top')
            .classList.add('hidden');

        document.getElementById('progress')
            .classList.add('hidden');

        document.querySelector('.step-labels')
            .classList.add('hidden');

        document.querySelectorAll('.step').forEach(el => {
            el.classList.add('hidden');
        });

        document.getElementById('formActions')
            .classList.add('hidden');

        const card = document.createElement('div');

        card.className = 'form-card thanks';

        card.innerHTML = `
            <div class="emoji">🎉 🐾 💛</div>

            <div class="eyebrow">Booking request received</div>

            <h2>Thank You for Booking!</h2>

            <p>
                We can't wait to welcome
                <b>${escapeHtml(data.pet_name)}</b>
                to Woofers & Whiskers.
                See you and your furry bestie soon!
            </p>

            <div class="summary" style="text-align:left">
                <strong>Your Request</strong>

                <p>${escapeHtml(data.room)}</p>

                <p>
                    ${escapeHtml(data.checkin)}
                    to ${escapeHtml(data.checkout)}
                </p>

                <p>
                    Owner: ${escapeHtml(data.owner)}
                    · ${escapeHtml(data.phone)}
                </p>

                <p>Payment: ${escapeHtml(payMethod())}</p>

                <p>Status: Pending Confirmation</p>

                <small>
                    Our team will contact you to confirm
                    availability and reservation details.
                </small>
            </div>

            <button type="button" class="btn"
                onclick="location.reload()">
                Back to Home
            </button>
        `;

        document.getElementById('bookingForm')
            .appendChild(card);

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });

    } catch (error) {

        console.error('Booking error:', error);

        alert(
            'Sorry! Your booking could not be submitted. ' +
            'Please try again. Error: ' + error.message
        );

        nextBtn.disabled = false;
        nextBtn.textContent = 'Confirm booking ✓';
    }
}


/* =================================
   FEEDBACK / REVIEWS (NEW)
================================= */

let rating = 0;

const starBtns = [...document.querySelectorAll('#rvStars button')];

function paintStars(n) {
    starBtns.forEach(b => {
        b.classList.toggle('on', +b.dataset.v <= n);
        b.setAttribute('aria-checked', String(+b.dataset.v === rating));
    });
}

starBtns.forEach(b => {
    b.addEventListener('click', () => { rating = +b.dataset.v; paintStars(rating); });
    b.addEventListener('mouseenter', () => paintStars(+b.dataset.v));
    b.addEventListener('mouseleave', () => paintStars(rating));
});

async function loadReviews() {
    const box = $('reviewList');

    const { data, error } = await supabaseClient
        .from('reviews')
        .select('name, pet, rating, comment, created_at')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Reviews error:', error);
        box.innerHTML = '<p class="ww-empty">Reviews could not be loaded right now.</p>';
        return;
    }

    if (!data.length) {
        $('reviewAvg').textContent = '';
        box.innerHTML = '<p class="ww-empty">No reviews yet. Be the first to share how your pet’s stay went.</p>';
        return;
    }

    const avg = data.reduce((s, r) => s + r.rating, 0) / data.length;

    $('reviewAvg').textContent =
        `${avg.toFixed(1)} out of 5, from ${data.length} review${data.length > 1 ? 's' : ''}`;

    box.innerHTML = data.map(r => `
        <article class="ww-review">
            <div class="ww-stars-static" aria-label="${r.rating} out of 5">
                ${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}
            </div>
            <p>${escapeHtml(r.comment)}</p>
            <small>
                ${escapeHtml(r.name)}${r.pet ? ' · pet parent of ' + escapeHtml(r.pet) : ''}
                · ${new Date(r.created_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}
            </small>
        </article>
    `).join('');
}

$('reviewForm').addEventListener('submit', async e => {
    e.preventDefault();

    const name = $('rvName').value.trim();
    const comment = $('rvText').value.trim();

    if (!name || !comment || !rating) {
        $('rvErr').style.display = 'block';
        return;
    }

    $('rvErr').style.display = 'none';

    const { error } = await supabaseClient.from('reviews').insert([{
        name,
        pet: $('rvPet').value.trim() || null,
        rating,
        comment
    }]);

    if (error) {
        console.error('Review error:', error);
        toast('Sorry, your review could not be sent. Please try again.');
        return;
    }

    e.target.reset();
    rating = 0;
    paintStars(0);
    toast('Thank you! Your review will appear once we approve it.');
});


/* =================================
   CONTACT US (NEW)
================================= */

$('contactForm').addEventListener('submit', async e => {
    e.preventDefault();

    const name = $('ctName').value.trim();
    const email = $('ctEmail').value.trim();
    const message = $('ctMsg').value.trim();

    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message) {
        $('ctErr').style.display = 'block';
        return;
    }

    $('ctErr').style.display = 'none';

    const { error } = await supabaseClient
        .from('contact_messages')
        .insert([{ name, email, message }]);

    if (error) {
        console.error('Contact error:', error);
        toast('Sorry, your message could not be sent. Please try again.');
        return;
    }

    e.target.reset();
    toast('Message sent! We’ll get back to you soon.');
});


/* =================================
   LOGIN / SIGN UP (NEW, Supabase Auth)
================================= */

const dlg = $('authDialog');
let authMode = 'login';

function setMode(m) {
    authMode = m;

    const signup = m === 'signup';

    $('tabLogin').setAttribute('aria-selected', String(!signup));
    $('tabSignup').setAttribute('aria-selected', String(signup));
    $('auName').classList.toggle('hidden', !signup);
    $('authTitle').textContent = signup ? 'Create your account' : 'Welcome back';
    $('authSubmit').textContent = signup ? 'Create account' : 'Log in';
    $('auPass').autocomplete = signup ? 'new-password' : 'current-password';
    $('authErr').style.display = 'none';
}

function showAuthError(msg) {
    $('authErr').textContent = msg;
    $('authErr').style.display = 'block';
}

function refreshAuthUI(user) {
    const name = user?.user_metadata?.full_name || user?.email || '';

    $('authBtn').textContent = user
        ? `Hi, ${name.split(' ')[0]} · Log out`
        : 'Log in / Sign up';

    if (user) {
        if (!$('owner').value) $('owner').value = user.user_metadata?.full_name || '';
        if (!$('email').value) $('email').value = user.email || '';
    }
}

$('authBtn').addEventListener('click', async () => {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        await supabaseClient.auth.signOut();
        toast('You’re logged out.');
    } else {
        setMode('login');
        dlg.showModal();
    }
});

$('authClose').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
$('tabLogin').addEventListener('click', () => setMode('login'));
$('tabSignup').addEventListener('click', () => setMode('signup'));

$('authForm').addEventListener('submit', async e => {
    e.preventDefault();

    const email = $('auEmail').value.trim();
    const pass = $('auPass').value;
    const name = $('auNameIn').value.trim();

    if (!/^\S+@\S+\.\S+$/.test(email)) return showAuthError('Enter a valid email address.');
    if (pass.length < 8) return showAuthError('Your password needs at least 8 characters.');
    if (authMode === 'signup' && !name) return showAuthError('Enter your full name.');

    if (authMode === 'signup') {
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password: pass,
            options: { data: { full_name: name } }
        });

        if (error) return showAuthError(error.message);

        dlg.close();
        e.target.reset();

        toast(data.session
            ? 'Account created. Welcome!'
            : 'Account created. Check your email to confirm it.');
    } else {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password: pass });

        if (error) return showAuthError('Email or password is incorrect.');

        dlg.close();
        e.target.reset();
        toast('You’re logged in.');
    }
});

supabaseClient.auth.onAuthStateChange((_event, session) => {
    refreshAuthUI(session?.user || null);
});


/* =================================
   ROOM VIEWER (NEW)
   EDIT: put your real photos in images/rooms/
   and change the file names below
================================= */

const ROOMS = [
    {
        name: 'Standard Kennel / Cozy Cabin',
        price: '₱450–₱600',
        desc: 'For small to medium dogs under 15 kg. One pet per unit.',
        features: [
            'Ventilated enclosure',
            'Clean bedding, food and water bowls',
            '2 relief walks daily',
            'Daily wellness check'
        ],
        photos: [
            'https://i.pinimg.com/1200x/74/84/4d/74844d4f218073f48cc5db27055ba703.jpg',
            'https://i.pinimg.com/736x/c8/c6/48/c8c648201bc115f5d135276a092ac628.jpg',
            'https://i.pinimg.com/736x/d4/bf/36/d4bf36a74f19aae398f135b763d90c77.jpg'
        ]
    },
    {
        name: 'Deluxe Private Suite',
        price: '₱850–₱1,200',
        desc: 'For medium to large dogs, or pets from the same family. Up to 2 pets.',
        features: [
            'Spacious air-conditioned room',
            'Orthopedic bed',
            '3 play or walk sessions daily',
            'Daily wellness check'
        ],
        photos: [
            'https://i.pinimg.com/1200x/9f/cb/a3/9fcba328b8e0477c0796f36548d223a6.jpg',
            'https://i.pinimg.com/736x/cc/91/d5/cc91d5f3f3f30aa4f98a40aa304393c9.jpg',
            'https://i.pinimg.com/1200x/32/a4/29/32a429df94ecb5afc5d0e763534865f2.jpg'
        ]
    },
    {
        name: 'VIP Executive Room',
        price: '₱1,500–₱2,000',
        desc: 'For large breeds, anxious pets, or long stays. Up to 3 pets.',
        features: [
            'Extra-large private AC room',
            '1-on-1 playtime',
            'Extra staff check-ins',
            'Daily wellness check'
        ],
        photos: [
            'https://i.pinimg.com/736x/b4/60/45/b46045073518d55d19236a775a469e4b.jpg',
            'https://i.pinimg.com/736x/e8/15/6c/e8156cdaee34f829e78d81575dd42a2d.jpg',
            'https://i.pinimg.com/736x/be/0b/94/be0b94d81b3acc180014b5e40aa90494.jpg'
        ]
    },
    {
        name: 'Cat Condo (Feline-Only Wing)',
        price: '₱400–₱550',
        desc: 'A quiet, dog-free zone for 1–2 cats from the same owner.',
        features: [
            'Multi-tier condo and resting shelves',
            'Litter area',
            'Air-conditioned',
            'Daily wellness check'
        ],
        photos: [
            'https://i.pinimg.com/736x/5d/8d/60/5d8d60127cad7ea00c86e53e15ba7425.jpg',
            'https://i.pinimg.com/1200x/f0/e7/cd/f0e7cdcc7d7f74e7621eed0c988c805a.jpg',
            'https://i.pinimg.com/1200x/63/3c/fe/633cfe5a8d704699ea67036e2e791e81.jpg'
        ]
    }
];

/* Shown if a photo file is missing */
const PHOTO_FALLBACK = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560">' +
    '<rect width="100%" height="100%" fill="#e5f0e6"/>' +
    '<text x="50%" y="50%" font-size="90" text-anchor="middle" dominant-baseline="middle">🐾</text>' +
    '</svg>'
);

const photoOnError = `this.onerror=null;this.src=PHOTO_FALLBACK`;

let roomIndex = 0;
let photoIndex = 0;

function renderRooms() {
    $('roomList').innerHTML = ROOMS.map((r, i) => `
        <article class="ww-room-card">
            <button class="ww-room-img" type="button" data-room="${i}"
                aria-label="View photos of ${escapeHtml(r.name)}">
                <img src="${escapeHtml(r.photos[0])}" alt="${escapeHtml(r.name)}"
                    loading="lazy" onerror="${photoOnError}">
                <span class="ww-photo-count">📷 ${r.photos.length} photos</span>
            </button>

            <div class="ww-room-body">
                <h3>${escapeHtml(r.name)}</h3>
                <p class="ww-price">${escapeHtml(r.price)} <small>/ night</small></p>
                <p>${escapeHtml(r.desc)}</p>

                <ul>
                    ${r.features.slice(0, 3).map(f => `<li>${escapeHtml(f)}</li>`).join('')}
                </ul>

                <div class="ww-room-actions">
                    <button class="btn light" type="button" data-room="${i}">View room</button>
                    <button class="btn" type="button" data-book="${i}">Book this room</button>
                </div>
            </div>
        </article>
    `).join('');
}

function showPhoto(n) {
    const room = ROOMS[roomIndex];
    const total = room.photos.length;

    photoIndex = (n + total) % total;

    const main = $('rmMain');
    main.onerror = () => { main.onerror = null; main.src = PHOTO_FALLBACK; };
    main.src = room.photos[photoIndex];
    main.alt = `${room.name}, photo ${photoIndex + 1} of ${total}`;

    $('rmCount').textContent = `${photoIndex + 1} / ${total}`;

    [...$('rmThumbs').children].forEach((b, i) => {
        b.classList.toggle('active', i === photoIndex);
    });

    const single = total < 2;
    $('rmPrev').classList.toggle('hidden', single);
    $('rmNext').classList.toggle('hidden', single);
}

function openRoom(i) {
    roomIndex = i;

    const room = ROOMS[i];

    $('rmTitle').textContent = room.name;
    $('rmPrice').innerHTML = `${escapeHtml(room.price)} <small>/ night</small>`;
    $('rmDesc').textContent = room.desc;
    $('rmFeatures').innerHTML = room.features
        .map(f => `<li>${escapeHtml(f)}</li>`).join('');

    $('rmThumbs').innerHTML = room.photos.map((p, n) => `
        <button type="button" data-photo="${n}" aria-label="Show photo ${n + 1}">
            <img src="${escapeHtml(p)}" alt="" loading="lazy" onerror="${photoOnError}">
        </button>
    `).join('');

    showPhoto(0);
    $('roomDialog').showModal();
}

function bookRoom(i) {
    $('roomDialog').close();
    startBooking(ROOMS[i].name);
}

/* Clicks on the room cards */
$('roomList').addEventListener('click', e => {
    const view = e.target.closest('[data-room]');
    const book = e.target.closest('[data-book]');

    if (view) openRoom(Number(view.dataset.room));
    if (book) bookRoom(Number(book.dataset.book));
});

/* Clicks inside the room pop-up */
$('rmPrev').addEventListener('click', () => showPhoto(photoIndex - 1));
$('rmNext').addEventListener('click', () => showPhoto(photoIndex + 1));
$('rmClose').addEventListener('click', () => $('roomDialog').close());
$('rmBook').addEventListener('click', () => bookRoom(roomIndex));

$('rmThumbs').addEventListener('click', e => {
    const b = e.target.closest('[data-photo]');
    if (b) showPhoto(Number(b.dataset.photo));
});

/* Click outside the pop-up to close it */
$('roomDialog').addEventListener('click', e => {
    if (e.target === $('roomDialog')) $('roomDialog').close();
});

/* Arrow keys flip through photos */
document.addEventListener('keydown', e => {
    if (!$('roomDialog').open) return;

    if (e.key === 'ArrowLeft') showPhoto(photoIndex - 1);
    if (e.key === 'ArrowRight') showPhoto(photoIndex + 1);
});


/* =================================
   INITIALIZE BOOKING SYSTEM
================================= */

updatePrice();
loadReviews(); /* NEW */
renderRooms(); /* NEW */