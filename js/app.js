(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const formatPrice = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';

  const toast = (message) => {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('is-visible'), 3200);
  };

  /* Состояние */
  const state = {
    books: { new: [], hits: [] },
    cart: [],
    newExpanded: false,
  };

  try {
    state.cart = JSON.parse(localStorage.getItem('cg:cart') || '[]');
  } catch {}

  const allBooks = () => [...state.books.new, ...state.books.hits];

  const on = (el, ev, fn) => { if (el) el.addEventListener(ev, fn); };
  const closeModal = (m) => {
    if (!m) return;
    m.classList.remove('is-open');
    m.setAttribute('aria-hidden', 'true');
  };

  /* Скролл */
  const header = $('#header');
  const progress = $('#scrollProgress');
  const toTop = $('#toTop');

  const onScroll = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = docH > 0 ? `${(y / docH) * 100}%` : '0%';
    if (toTop) toTop.classList.toggle('is-visible', y > 500);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  on(toTop, 'click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* Бургер */
  const burger = $('#burger');
  on(burger, 'click', () => {
    const open = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!open));
  });

  /* Таймер до Нового года */
  const cd = {
    days: $('#cdDays'), hours: $('#cdHours'), min: $('#cdMin'), sec: $('#cdSec'),
  };
  const pad = (n) => String(n).padStart(2, '0');
  const tickCountdown = () => {
    if (!cd.days) return;
    const now = new Date();
    let target = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
    if (now > target) target = new Date(now.getFullYear() + 1, 11, 31, 23, 59, 59);
    const diff = Math.max(0, target - now);
    cd.days.textContent = pad(Math.floor(diff / 86400000));
    if (cd.hours) cd.hours.textContent = pad(Math.floor((diff % 86400000) / 3600000));
    if (cd.min) cd.min.textContent = pad(Math.floor((diff % 3600000) / 60000));
    if (cd.sec) cd.sec.textContent = pad(Math.floor((diff % 60000) / 1000));
  };
  tickCountdown();
  setInterval(tickCountdown, 1000);

  /* Карточка книги (без лайков и без сравнения) */
  const createBookCard = (book) => {
    const discountHtml = book.discount ? `<span class="book__discount">${book.discount}%</span>` : '';
    const oldPriceHtml = book.oldPrice ? `<span class="book__old">${formatPrice(book.oldPrice)}</span>` : '';
    const tagHtml = book.tag ? `<span class="book__tag book__tag--${book.tagClass}">${book.tag}</span>` : '';
    return `
      <article class="book" data-id="${book.id}">
        <div class="book__cover">
          ${tagHtml}
          <img src="${book.cover}" alt="Обложка книги «${book.title}»" loading="lazy" />
        </div>
        <div class="book__body">
          <span class="book__meta">${book.meta}</span>
          <h3 class="book__title">${book.title}</h3>
          <span class="book__author">${book.author}</span>
          <span class="book__rating">★ ${book.rating}</span>
          <div class="book__price">
            ${oldPriceHtml}
            <span class="book__now">${formatPrice(book.price)}</span>
            ${discountHtml}
          </div>
          <div class="book__actions">
            <button class="book__buy" data-add="${book.id}">Купить</button>
          </div>
        </div>
      </article>
    `;
  };

  const newGrid = $('#newGrid');
  const hitsGrid = $('#hitsGrid');
  const newCount = $('#newCount');

  const renderBooks = (list, container, limit = Infinity) => {
    if (!container) return;
    container.innerHTML = list.slice(0, limit).map(createBookCard).join('');
  };

  const loadBooks = async () => {
    try {
      const res = await fetch('data/books.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      state.books = { new: data.new || [], hits: data.hits || [] };
      renderBooks(state.books.new, newGrid, 4);
      renderBooks(state.books.hits, hitsGrid);
      if (newCount) newCount.textContent = `(${state.books.new.length})`;
      renderCart();
    } catch (err) {
      console.error('Ошибка загрузки каталога:', err);
      if (newGrid) newGrid.innerHTML = '<p class="muted">Не удалось загрузить новинки.</p>';
      if (hitsGrid) hitsGrid.innerHTML = '<p class="muted">Не удалось загрузить хиты продаж.</p>';
    }
  };

  /* Корзина */
  const cartPanel = $('#cartPanel');
  const cartBody = $('#cartBody');
  const cartTotal = $('#cartTotal');
  const cartCount = $('#cartCount');

  const renderCart = () => {
    if (!cartBody || !cartTotal || !cartCount) return;
    const items = state.cart.map((id) => allBooks().find((b) => b.id === id)).filter(Boolean);
    cartCount.textContent = items.length;
    cartCount.dataset.zero = items.length === 0 ? 'true' : 'false';

    if (!items.length) {
      cartBody.innerHTML = '<p class="muted">Корзина пуста. Добавьте книги из подборки.</p>';
      cartTotal.textContent = '0 ₽';
      return;
    }
    const sum = items.reduce((acc, b) => acc + b.price, 0);
    cartBody.innerHTML = items.map((b) => `
      <div class="cart-item">
        <img src="${b.cover}" alt="" />
        <div class="cart-item__info">
          <strong>${b.title}</strong>
          <span class="muted">${b.author}</span>
        </div>
        <strong>${formatPrice(b.price)}</strong>
        <button class="cart-item__remove" data-remove="${b.id}" aria-label="Удалить">✕</button>
      </div>
    `).join('');
    cartTotal.textContent = formatPrice(sum);
  };

  const openCart = () => {
    if (!cartPanel) return;
    cartPanel.classList.add('is-open');
    cartPanel.setAttribute('aria-hidden', 'false');
  };
  const closeCart = () => {
    if (!cartPanel) return;
    cartPanel.classList.remove('is-open');
    cartPanel.setAttribute('aria-hidden', 'true');
  };
  on($('#cartBtn'), 'click', openCart);
  on($('#cartClose'), 'click', closeCart);

  /* Делегирование кликов */
  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      const id = addBtn.dataset.add;
      if (!state.cart.includes(id)) {
        state.cart.push(id);
        try { localStorage.setItem('cg:cart', JSON.stringify(state.cart)); } catch {}
        toast('Книга добавлена в корзину 🛒');
        renderCart();
      } else {
        toast('Эта книга уже в корзине');
      }
      return;
    }

    const removeBtn = e.target.closest('[data-remove]');
    if (removeBtn) {
      state.cart = state.cart.filter((id) => id !== removeBtn.dataset.remove);
      try { localStorage.setItem('cg:cart', JSON.stringify(state.cart)); } catch {}
      renderCart();
      return;
    }

    if (e.target.closest('[data-close-modal]')) {
      const modal = e.target.closest('.modal');
      if (modal) closeModal(modal);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal.is-open').forEach(closeModal);
      closeCart();
    }
  });

  /* Поиск */
  const searchInput = $('#searchInput');
  const searchDropdown = $('#searchDropdown');

  const renderSearch = (query) => {
    if (!searchDropdown) return;
    const q = query.trim().toLowerCase();
    if (!q) {
      searchDropdown.classList.remove('is-open');
      return;
    }
    const results = allBooks().filter((b) =>
      b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)
    ).slice(0, 6);

    if (!results.length) {
      searchDropdown.innerHTML = '<div class="search__empty">Ничего не найдено. Попробуйте другой запрос.</div>';
    } else {
      searchDropdown.innerHTML = results.map((b) => `
        <div class="search__item" data-search-id="${b.id}" role="option">
          <img src="${b.cover}" alt="" />
          <div>
            <strong>${b.title}</strong>
            <span>${b.author} · ${formatPrice(b.price)}</span>
          </div>
        </div>
      `).join('');
    }
    searchDropdown.classList.add('is-open');
  };

  on(searchInput, 'input', () => renderSearch(searchInput.value));
  on(searchInput, 'focus', () => { if (searchInput.value.trim()) renderSearch(searchInput.value); });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#searchWrap') && searchDropdown) searchDropdown.classList.remove('is-open');
  });

  on(searchDropdown, 'click', (e) => {
    const item = e.target.closest('[data-search-id]');
    if (!item) return;
    const book = allBooks().find((b) => b.id === item.dataset.searchId);
    if (book) {
      toast(`Нашли: «${book.title}» — ${formatPrice(book.price)}`);
      searchDropdown.classList.remove('is-open');
      searchInput.value = '';
      const card = $(`.book[data-id="${book.id}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  /* Карусель акций */
  const track = $('#promoTrack');
  const dotsWrap = $('#carouselDots');
  const slides = track ? $$('.promo-card', track) : [];
  let carouselIndex = 0;
  let carouselTimer = null;

  const slidesPerView = () => {
    if (window.innerWidth <= 720) return 1;
    if (window.innerWidth <= 980) return 2;
    return 3;
  };
  const maxIndex = () => Math.max(0, slides.length - slidesPerView());

  const renderDots = () => {
    if (!dotsWrap) return;
    dotsWrap.innerHTML = '';
    for (let i = 0; i <= maxIndex(); i++) {
      const dot = document.createElement('button');
      dot.className = 'carousel__dot' + (i === carouselIndex ? ' is-active' : '');
      dot.addEventListener('click', () => { carouselIndex = i; updateCarousel(); restartAutoplay(); });
      dotsWrap.appendChild(dot);
    }
  };

  const updateCarousel = () => {
    if (!track || !slides.length) return;
    if (carouselIndex > maxIndex()) carouselIndex = maxIndex();
    const card = slides[0];
    const gap = parseFloat(getComputedStyle(track).gap) || 0;
    const shift = (card.offsetWidth + gap) * carouselIndex;
    track.style.transform = `translateX(-${shift}px)`;
    renderDots();
  };

  const nextSlide = () => { carouselIndex = carouselIndex >= maxIndex() ? 0 : carouselIndex + 1; updateCarousel(); };
  const prevSlide = () => { carouselIndex = carouselIndex <= 0 ? maxIndex() : carouselIndex - 1; updateCarousel(); };
  const restartAutoplay = () => {
    clearInterval(carouselTimer);
    carouselTimer = setInterval(nextSlide, 4500);
  };
  on($('#carouselNext'), 'click', () => { nextSlide(); restartAutoplay(); });
  on($('#carouselPrev'), 'click', () => { prevSlide(); restartAutoplay(); });
  window.addEventListener('resize', updateCarousel);
  updateCarousel();
  restartAutoplay();

  /* Конструктор подарка */
  const budget = $('#budget');
  const budgetValue = $('#budgetValue');
  const giftResult = $('#giftResult');
  const pickGift = $('#pickGift');

  on(budget, 'input', () => {
    if (budgetValue) budgetValue.textContent = formatPrice(Number(budget.value));
  });

  on(pickGift, 'click', () => {
    const max = budget ? Number(budget.value) : 2000;
    const occasion = $('input[name="occasion"]:checked')?.value || 'birthday';
    const pool = allBooks().slice().sort((a, b) => a.price - b.price);

    if (!pool.length) {
      if (giftResult) giftResult.innerHTML = '<p class="muted">Каталог ещё загружается. Попробуйте через секунду.</p>';
      return;
    }

    const picked = [];
    let sum = 0;
    for (const book of pool) {
      if (sum + book.price <= max && !picked.some((p) => p.id === book.id)) {
        picked.push(book);
        sum += book.price;
      }
      if (sum >= max * 0.8) break;
    }

    if (!picked.length) {
      if (giftResult) giftResult.innerHTML = '<p class="muted">Бюджет слишком мал для подарка. Увеличьте сумму.</p>';
      return;
    }

    const occasions = {
      birthday: 'для дня рождения',
      newyear: 'для Нового года',
      self: 'для себя любимого',
    };

    if (giftResult) {
      giftResult.innerHTML = `
        <p><strong>Подборка ${occasions[occasion]}:</strong></p>
        ${picked.map((b) => `<div class="gift-item"><span>${b.title}</span><span>${formatPrice(b.price)}</span></div>`).join('')}
        <div class="gift-item gift-total"><span>Итого</span><span>${formatPrice(sum)}</span></div>
        <a class="btn btn--primary btn--block" href="https://www.chitai-gorod.ru/" target="_blank" rel="noopener">Оформить на сайте →</a>
      `;
    }
  });

  /* FAQ */
  $$('.accordion__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.accordion__item');
      const isOpen = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  /* Подписка */
  const form = $('#subscribeForm');
  if (form) {
    const emailInput = $('#email');
    const consent = $('#consent');
    const emailError = $('#emailError');
    const consentError = $('#consentError');
    const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let valid = true;
      if (emailError) emailError.textContent = '';
      if (consentError) consentError.textContent = '';
      if (emailInput) emailInput.classList.remove('is-error');

      if (!emailInput || !validateEmail(emailInput.value)) {
        if (emailError) emailError.textContent = 'Введите корректный адрес электронной почты.';
        if (emailInput) emailInput.classList.add('is-error');
        valid = false;
      }
      if (!consent || !consent.checked) {
        if (consentError) consentError.textContent = 'Необходимо согласие на обработку персональных данных.';
        valid = false;
      }
      if (!valid) return;

      toast('Спасибо за подписку! Первое письмо со скидкой уже в пути ❄️');
      form.reset();
    });
  }

  /* Старт */
  loadBooks();
})();