import { animate, hover, inView, press, scroll, stagger } from 'motion';
import { formatPrice, productPhoto } from './catalog-display.js';
import { PRODUCTS } from './products.js';

const featuredIds = [
  'ezviz-c6n',
  'ezviz-h8c-4mp',
  'imou-ranger-2-3mp',
  'imou-cruiser-sc-3mp',
  'ezviz-h6c-3mp',
  'hilook-thc-t120-pc',
];
const track = document.querySelector('#featured-products');
const previous = document.querySelector('#products-prev');
const next = document.querySelector('#products-next');

function productCard(product) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  const params = new URLSearchParams({ view: 'catalog', product: product.id });
  link.href = `${import.meta.env.BASE_URL}showroom/?${params}`;

  const image = document.createElement('img');
  image.src = productPhoto(product);
  image.alt = '';
  image.width = 384;
  image.height = 320;
  image.loading = 'lazy';
  image.decoding = 'async';

  const name = document.createElement('h3');
  name.textContent = `${product.brand} ${product.name}`;
  const info = document.createElement('p');
  info.className = 'camera-info';
  info.textContent = `${product.category} · ${product.megapixels}`;
  link.append(image, info, name);

  if (product.price != null) {
    const price = document.createElement('p');
    price.className = 'camera-price';
    price.textContent = formatPrice(product.price);
    link.append(price);
  }
  item.append(link);
  return item;
}

const featured = featuredIds.map((id) => PRODUCTS.find((product) => product.id === id)).filter(Boolean);
track.append(...featured.map(productCard));
previous.parentElement.hidden = false;

function updateControls() {
  previous.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
  next.setAttribute('aria-disabled', String(track.scrollLeft + track.clientWidth >= track.scrollWidth - 1));
}

function slide(direction) {
  const { width } = track.firstElementChild.getBoundingClientRect();
  const gap = Number.parseFloat(getComputedStyle(track).columnGap);
  track.scrollBy({ left: direction * (width + gap) });
}

previous.addEventListener('click', () => {
  if (previous.getAttribute('aria-disabled') === 'false') slide(-1);
});
next.addEventListener('click', () => {
  if (next.getAttribute('aria-disabled') === 'false') slide(1);
});
track.addEventListener('keydown', (event) => {
  if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  slide(event.key === 'ArrowLeft' ? -1 : 1);
});
track.addEventListener('scroll', updateControls, { passive: true });
new ResizeObserver(updateControls).observe(track);
updateControls();

const EASE_OUT = [0.22, 1, 0.36, 1];
const SPRING_SNAPPY = { type: 'spring', stiffness: 420, damping: 26 };
const SPRING_BOUNCY = { type: 'spring', stiffness: 260, damping: 18 };
const SPRING_GENTLE = { type: 'spring', stiffness: 155, damping: 20 };
const SPRING_TRACK = { type: 'spring', stiffness: 120, damping: 18 };

function splitHeadingWords(heading) {
  const fullText = heading.textContent.trim();
  heading.setAttribute('aria-label', fullText);
  const words = [];
  let accentDot = null;

  const nodes = [...heading.childNodes];
  heading.textContent = '';

  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parts = node.textContent.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          heading.append(document.createTextNode(part));
          continue;
        }
        const mask = document.createElement('span');
        mask.className = 'word-mask';
        mask.setAttribute('aria-hidden', 'true');
        const inner = document.createElement('span');
        inner.className = 'word-inner';
        inner.textContent = part;
        inner.style.opacity = '0';
        inner.style.transform = 'translateY(112%)';
        mask.append(inner);
        heading.append(mask);
        words.push(inner);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BR') {
      heading.append(node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const mask = document.createElement('span');
      mask.className = 'word-mask';
      mask.setAttribute('aria-hidden', 'true');
      node.classList.add('word-inner');
      node.style.opacity = '0';
      node.style.transform = 'scale(0.2)';
      mask.append(node);
      heading.append(mask);
      accentDot = node;
    }
  }

  return { words, accentDot };
}

function attachMagnetic(element, strength = 7) {
  const onMove = (event) => {
    if (event.pointerType === 'touch') return;
    const rect = element.getBoundingClientRect();
    const relX = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    animate(element, { x: relX * strength, y: relY * strength - 2 }, SPRING_SNAPPY);
  };
  const onLeave = () => {
    animate(element, { x: 0, y: 0 }, SPRING_BOUNCY);
  };
  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave);
}

function initLandingMotion() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('motion-ready');

  // 1. Page scroll progress bar
  const progressBar = document.querySelector('.scroll-progress');
  if (progressBar) {
    scroll(animate(progressBar, { scaleX: [0, 1] }, { ease: 'linear' }));
  }

  // 2. Header entrance
  const wordmark = document.querySelector('.site-header .wordmark');
  const logoTile = document.querySelector('.site-header .logo-tile');
  const navLinks = document.querySelectorAll('.site-nav a');
  if (wordmark) {
    animate(wordmark, { opacity: [0, 1], x: [-14, 0] }, { duration: 0.48, ease: EASE_OUT });
  }
  if (logoTile) {
    animate(logoTile, { scale: [0.7, 1], rotate: [-18, 0] }, { ...SPRING_BOUNCY, delay: 0.05 });
  }
  if (navLinks.length) {
    animate(navLinks, { opacity: [0, 1], y: [-10, 0] }, { duration: 0.44, delay: stagger(0.055, { startDelay: 0.08 }), ease: EASE_OUT });
  }

  // 3. Hero split-word masked headline + spring camera + interactive lens pointer tracking + scroll depth
  const heroTitle = document.querySelector('#hero-title');
  if (heroTitle) {
    const { words, accentDot } = splitHeadingWords(heroTitle);
    if (words.length) {
      animate(
        words,
        { opacity: [0, 1], y: ['112%', '0%'], rotate: [3, 0] },
        { duration: 0.68, delay: stagger(0.07, { startDelay: 0.08 }), ease: EASE_OUT },
      );
    }
    if (accentDot) {
      animate(
        accentDot,
        { opacity: [0, 1], scale: [0.2, 1.3, 1] },
        { duration: 0.52, delay: 0.08 + words.length * 0.07 + 0.06, ease: EASE_OUT },
      );
    }
  }

  const heroDescription = document.querySelector('.hero-description');
  const heroButton = document.querySelector('.hero .button');
  if (heroDescription) {
    animate(heroDescription, { opacity: [0, 1], y: [24, 0] }, { duration: 0.58, delay: 0.34, ease: EASE_OUT });
  }
  if (heroButton) {
    animate(heroButton, { opacity: [0, 1], y: [26, 0], scale: [0.95, 1] }, { ...SPRING_BOUNCY, delay: 0.46 });
  }

  const heroSection = document.querySelector('.hero');
  const heroCopy = document.querySelector('.hero-copy');
  const heroMedia = document.querySelector('.hero-media');
  const heroImage = document.querySelector('.hero-media img');
  const heroCaption = document.querySelector('.hero-media figcaption');

  if (heroImage) {
    const heroIntro = animate(
      heroImage,
      { opacity: [0, 1], y: [48, 0], scale: [0.86, 1], rotate: [-6, 0] },
      { ...SPRING_GENTLE, delay: 0.16 },
    );

    if (heroSection) {
      heroIntro.then(() => {
        heroSection.addEventListener('pointermove', (event) => {
          if (event.pointerType === 'touch') return;
          const rect = heroSection.getBoundingClientRect();
          const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
          const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
          heroSection.style.setProperty('--spot-x', `${(72 + nx * 10).toFixed(1)}%`);
          heroSection.style.setProperty('--spot-y', `${(44 + ny * 10).toFixed(1)}%`);
          animate(
            heroImage,
            { x: nx * 18, y: ny * 14, rotate: nx * 3.8 },
            SPRING_TRACK,
          );
        }, { passive: true });

        heroSection.addEventListener('pointerleave', () => {
          heroSection.style.setProperty('--spot-x', '74%');
          heroSection.style.setProperty('--spot-y', '44%');
          animate(heroImage, { x: 0, y: 0, rotate: 0 }, SPRING_GENTLE);
        });
      });
    }
  }

  if (heroCaption) {
    animate(
      heroCaption,
      { opacity: [0, 1], x: [22, 0] },
      { duration: 0.56, delay: 0.46, ease: EASE_OUT },
    );
  }

  if (heroSection && heroMedia) {
    scroll(
      animate(heroMedia, { y: [0, -88], rotate: [0, -6], scale: [1, 0.93] }, { ease: 'linear' }),
      { target: heroSection, offset: ['start start', 'end start'] },
    );
  }
  if (heroSection && heroCopy) {
    scroll(
      animate(heroCopy, { y: [0, -44], opacity: [1, 0.32] }, { ease: 'linear' }),
      { target: heroSection, offset: ['start start', 'end start'] },
    );
  }

  // 4. Section 2: Tentang Pro-Vision CCTV (split-word reveal + curtain wipe + strong parallax)
  const storyHeading = document.querySelector('#showroom-title');
  const storyWords = storyHeading ? splitHeadingWords(storyHeading).words : [];

  inView('.section-intro', (intro) => {
    const paragraphs = intro.querySelectorAll('.shop-profile p');
    if (storyWords.length) {
      animate(
        storyWords,
        { opacity: [0, 1], y: ['112%', '0%'], rotate: [2.5, 0] },
        { duration: 0.62, delay: stagger(0.065), ease: EASE_OUT },
      );
    }
    if (paragraphs.length) {
      animate(
        paragraphs,
        { opacity: [0, 1], y: [26, 0] },
        { duration: 0.56, delay: stagger(0.12, { startDelay: 0.14 }), ease: EASE_OUT },
      );
    }
  }, { amount: 0.22 });

  const showroomView = document.querySelector('.showroom-view');
  const storefrontImage = document.querySelector('.showroom-view img');
  const showroomLabel = document.querySelector('.showroom-label');
  if (showroomView) {
    inView(showroomView, (element) => {
      animate(
        element,
        {
          opacity: [0, 1],
          y: [36, 0],
          clipPath: ['inset(14% 4% 0% 4%)', 'inset(0% 0% 0% 0%)'],
        },
        { duration: 0.78, ease: EASE_OUT },
      );
      if (showroomLabel) {
        animate(
          showroomLabel,
          { opacity: [0, 1], x: [-24, 0] },
          { ...SPRING_BOUNCY, delay: 0.28 },
        );
      }
    }, { amount: 0.18 });
  }
  if (showroomView && storefrontImage) {
    scroll(
      animate(storefrontImage, { y: ['-10%', '10%'], scale: [1.18, 1.03] }, { ease: 'linear' }),
      { target: showroomView, offset: ['start end', 'end start'] },
    );
  }

  // 5. Section 3: Pilihan kamera CCTV (split-word + spring staggered cards + horizontal scroll rail)
  const catalogHeading = document.querySelector('#catalog-title');
  const catalogWords = catalogHeading ? splitHeadingWords(catalogHeading).words : [];
  const catalogLink = document.querySelector('.catalog-heading .text-link');
  const carouselControls = document.querySelector('.carousel-controls');

  inView('.catalog-heading', () => {
    if (catalogWords.length) {
      animate(
        catalogWords,
        { opacity: [0, 1], y: ['112%', '0%'], rotate: [2.5, 0] },
        { duration: 0.6, delay: stagger(0.065), ease: EASE_OUT },
      );
    }
    if (catalogLink) {
      animate(catalogLink, { opacity: [0, 1], x: [-14, 0] }, { duration: 0.48, delay: 0.18, ease: EASE_OUT });
    }
    if (carouselControls) {
      animate(carouselControls, { opacity: [0, 1], scale: [0.88, 1] }, { ...SPRING_BOUNCY, delay: 0.2 });
    }
  }, { amount: 0.25 });

  inView('#featured-products', (carousel) => {
    const cards = carousel.querySelectorAll('li');
    if (cards.length) {
      animate(
        cards,
        { opacity: [0, 1], y: [48, 0], scale: [0.93, 1] },
        { type: 'spring', stiffness: 220, damping: 22, delay: stagger(0.08) },
      );
    }
  }, { amount: 0.15 });

  const carouselProgress = document.querySelector('.carousel-progress');
  const carouselProgressBar = document.querySelector('.carousel-progress-bar');
  if (carouselProgress && carouselProgressBar) {
    const syncCarouselRailVisibility = () => {
      carouselProgress.hidden = track.scrollWidth <= track.clientWidth + 2;
    };
    syncCarouselRailVisibility();
    new ResizeObserver(syncCarouselRailVisibility).observe(track);
    scroll(
      animate(carouselProgressBar, { scaleX: [0.18, 1] }, { ease: 'linear' }),
      { container: track, axis: 'x' },
    );
  }

  // 6. Section 4: Kontak (split-word + staggered details)
  const contactHeading = document.querySelector('#contact-title');
  const contactWords = contactHeading ? splitHeadingWords(contactHeading).words : [];

  inView('.contact', (contact) => {
    const blocks = contact.querySelectorAll('.contact-details > div');
    if (contactWords.length) {
      animate(
        contactWords,
        { opacity: [0, 1], y: ['112%', '0%'], rotate: [2.5, 0] },
        { duration: 0.6, delay: stagger(0.065), ease: EASE_OUT },
      );
    }
    if (blocks.length) {
      animate(
        blocks,
        { opacity: [0, 1], y: [32, 0] },
        { ...SPRING_GENTLE, delay: stagger(0.12, { startDelay: 0.14 }) },
      );
    }
  }, { amount: 0.22 });

  // 7. Tactile magnetic + spring gesture micro-interactions
  if (heroButton) {
    attachMagnetic(heroButton, 7);
    hover(heroButton, (button) => {
      const arrow = button.querySelector('svg');
      if (arrow) animate(arrow, { x: 6 }, SPRING_BOUNCY);
      return () => {
        if (arrow) animate(arrow, { x: 0 }, SPRING_SNAPPY);
      };
    });
    press(heroButton, (button) => {
      animate(button, { scale: 0.95 }, SPRING_SNAPPY);
      return () => {
        animate(button, { scale: 1 }, SPRING_BOUNCY);
      };
    });
  }

  if (showroomView) {
    hover(showroomView, (view) => {
      const label = view.querySelector('.showroom-label');
      const arrow = view.querySelector('.showroom-label svg');
      if (label) animate(label, { y: -4, scale: 1.03 }, SPRING_BOUNCY);
      if (arrow) animate(arrow, { x: 6 }, SPRING_BOUNCY);
      return () => {
        if (label) animate(label, { y: 0, scale: 1 }, SPRING_SNAPPY);
        if (arrow) animate(arrow, { x: 0 }, SPRING_SNAPPY);
      };
    });
  }

  hover('#featured-products li', (card) => {
    const img = card.querySelector('img');
    animate(card, { y: -8 }, SPRING_BOUNCY);
    if (img) animate(img, { scale: 1.07, rotate: -2 }, SPRING_BOUNCY);
    return () => {
      animate(card, { y: 0 }, SPRING_SNAPPY);
      if (img) animate(img, { scale: 1, rotate: 0 }, SPRING_SNAPPY);
    };
  });

  press('.carousel-controls button', (button) => {
    if (button.getAttribute('aria-disabled') === 'true') return undefined;
    animate(button, { scale: 0.88 }, SPRING_SNAPPY);
    return () => {
      animate(button, { scale: 1 }, SPRING_BOUNCY);
    };
  });

  hover('.site-footer a, .contact .text-link', (link) => {
    const icon = link.querySelector('span[aria-hidden]');
    if (!icon) return undefined;
    const isUp = icon.textContent.includes('↑');
    animate(icon, isUp ? { y: -3 } : { x: 3, y: -3 }, SPRING_BOUNCY);
    return () => {
      animate(icon, { x: 0, y: 0 }, SPRING_SNAPPY);
    };
  });
}

initLandingMotion();
