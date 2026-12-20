// Skynet landing page — interactions
(function () {
  'use strict';

  var nav = document.getElementById('nav');
  var toggle = document.getElementById('navToggle');
  var links = document.getElementById('navLinks');

  // Mobile menu
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });

    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        links.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Shrink nav shadow on scroll
  var onScroll = function () {
    if (!nav) return;
    if (window.scrollY > 8) {
      nav.style.boxShadow = '0 10px 30px -18px rgba(0,0,0,.7)';
    } else {
      nav.style.boxShadow = 'none';
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Scroll reveal
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i % 3 * 60, 180) + 'ms';
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  // Signup form — posts to the Node.js API
  var form = document.getElementById('signupForm');
  var msg = document.getElementById('formMsg');
  var email = document.getElementById('email');

  if (form && msg && email) {
    var button = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = email.value.trim();
      var valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

      if (!valid) {
        msg.textContent = 'Please enter a valid work email address.';
        msg.style.color = '#fca5a5';
        email.focus();
        return;
      }

      if (button) button.disabled = true;
      msg.style.color = '#a5b4fc';
      msg.textContent = 'Saving…';

      fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value, source: 'landing' })
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          if (!result.ok) throw new Error(result.data.error || 'Request failed');

          if (result.data.duplicate) {
            msg.style.color = '#a5b4fc';
            msg.textContent = 'You are already on the list — subscriber #' + result.data.position + '.';
          } else {
            msg.style.color = '#6ee7b7';
            msg.textContent = 'You are in — subscriber #' + result.data.position + '. Check ' + value + ' for your invite.';
          }
          form.reset();
        })
        .catch(function (err) {
          msg.style.color = '#fca5a5';
          msg.textContent = err.message || 'Something went wrong, please try again.';
        })
        .then(function () {
          if (button) button.disabled = false;
        });
    });
  }

  // Footer year
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
