/* =========================================================
   ALPINE ASCENTS — FORM CONTROLLER
   Client-side validation, then POST to /api/contact (Express,
   Netlify Function or Vercel Function). If delivery is not
   configured the visitor is told plainly that nothing was sent.
========================================================= */
(function () {
  'use strict';

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE = /^[+()\d][\d\s().-]{6,24}$/;

  function fieldLabel(field) {
    var id = field.id;
    if (id) {
      var label = document.querySelector('label[for="' + id + '"]');
      if (label) return label.textContent.replace(/\*/g, '').trim();
    }
    return field.name ? field.name.replace(/([A-Z])/g, ' $1').replace(/^./, function (c) { return c.toUpperCase(); }) : 'This field';
  }

  function errorNode(field) {
    var key = field.name || field.id;
    var form = field.form;
    if (!form || !key) return null;
    return form.querySelector('[data-error-for="' + key + '"]');
  }

  function setError(field, message) {
    field.classList.add('is-invalid');
    field.setAttribute('aria-invalid', 'true');
    var node = errorNode(field);
    if (node) node.textContent = message;
  }

  function clearError(field) {
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
    var node = errorNode(field);
    if (node) node.textContent = '';
  }

  function validateField(field) {
    var value = (field.value || '').trim();
    var required = field.hasAttribute('required') || field.dataset.required === 'true';
    var type = (field.type || 'text').toLowerCase();
    var name = (field.name || field.id || '').toLowerCase();

    if (type === 'checkbox') {
      if (required && !field.checked) {
        setError(field, 'Please confirm this before submitting.');
        return false;
      }
      clearError(field);
      return true;
    }

    if (type === 'radio') {
      var group = field.form ? field.form.querySelectorAll('input[name="' + field.name + '"]') : [];
      var checked = Array.prototype.some.call(group, function (radio) { return radio.checked; });
      if (required && !checked) {
        var marker = field.form ? field.form.querySelector('[data-error-for="' + field.name + '"]') : null;
        if (marker) marker.textContent = 'Please choose an option.';
        group.forEach(function (radio) { radio.setAttribute('aria-invalid', 'true'); });
        return false;
      }
      group.forEach(function (radio) { radio.removeAttribute('aria-invalid'); });
      var groupMarker = field.form ? field.form.querySelector('[data-error-for="' + field.name + '"]') : null;
      if (groupMarker) groupMarker.textContent = '';
      return true;
    }

    if (!value) {
      if (required) {
        setError(field, 'Please add ' + fieldLabel(field).toLowerCase() + '.');
        return false;
      }
      clearError(field);
      return true;
    }

    if (type === 'email' && !EMAIL.test(value)) {
      setError(field, 'Enter a valid email address, such as name@example.com.');
      return false;
    }

    if (type === 'tel' && !PHONE.test(value)) {
      setError(field, 'Use a phone number with 7–25 digits; spaces, brackets, + and - are fine.');
      return false;
    }

    if (/name$/.test(name) || name === 'name') {
      if (value.length < 2) {
        setError(field, 'Please enter at least two characters.');
        return false;
      }
    }

    if (name === 'message' && value.length < 20) {
      setError(field, 'Please write at least 20 characters so we can respond usefully.');
      return false;
    }

    if (name === 'subject' && value.length < 3) {
      setError(field, 'Choose or enter a short subject.');
      return false;
    }

    if (field.dataset.minlength) {
      var min = Number(field.dataset.minlength);
      if (value.length < min) {
        setError(field, 'Please use at least ' + min + ' characters.');
        return false;
      }
    }

    clearError(field);
    return true;
  }

  function validateForm(form) {
    var fields = Array.prototype.slice.call(form.querySelectorAll('input, select, textarea'));
    var radioSeen = {};
    var valid = true;
    var firstInvalid = null;

    fields.forEach(function (field) {
      if (field.type === 'hidden' || field.disabled) return;
      if (field.type === 'radio') {
        if (radioSeen[field.name]) return;
        radioSeen[field.name] = true;
      }
      if (!validateField(field)) {
        valid = false;
        if (!firstInvalid) firstInvalid = field;
      }
    });

    if (firstInvalid) {
      var target = firstInvalid.type === 'radio'
        ? form.querySelector('input[name="' + firstInvalid.name + '"]')
        : firstInvalid;
      if (target && target.focus) target.focus({ preventScroll: false });
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return valid;
  }

  function successPanel(form) {
    var selector = form.dataset.success || '';
    return selector ? document.querySelector(selector) : null;
  }

  function showSuccess(form, name) {
    var panel = successPanel(form);
    if (!panel) return;
    var nameSlot = panel.querySelector('[data-success-name]');
    if (nameSlot) nameSlot.textContent = name || 'Explorer';
    panel.classList.add('show');
    panel.hidden = false;
    panel.setAttribute('tabindex', '-1');
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(function () {
      panel.classList.remove('is-new');
      panel.classList.add('is-new');
    }, 30);
  }

  function remember(form, payload) {
    try {
      var key = 'aa-demo-submissions';
      var list = JSON.parse(localStorage.getItem(key) || '[]');
      list.push({ form: form.id, at: new Date().toISOString(), fields: payload });
      localStorage.setItem(key, JSON.stringify(list.slice(-12)));
    } catch (error) { /* storage may be unavailable */ }
  }

  function payloadFor(form) {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (field) {
      if (!field.name || field.type === 'submit' || field.type === 'button') return;
      if (field.type === 'checkbox') {
        data[field.name] = field.checked;
      } else if (field.type === 'radio') {
        if (field.checked) data[field.name] = field.value;
      } else if (field.type !== 'password') {
        data[field.name] = field.value;
      }
    });
    return data;
  }

  function bind(form) {
    if (!form || form.dataset.bound === 'true') return;
    form.dataset.bound = 'true';
    form.setAttribute('novalidate', 'novalidate');

    /* Honeypot: invisible to people, tempting to bots. Filled => silently dropped server-side. */
    if (!form.querySelector('[name="website"]')) {
      var trap = document.createElement('div');
      trap.setAttribute('aria-hidden', 'true');
      trap.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden';
      trap.innerHTML = '<label>Leave this field empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
      form.appendChild(trap);
    }

    Array.prototype.forEach.call(form.querySelectorAll('input, select, textarea'), function (field) {
      var eventName = field.tagName === 'SELECT' || field.type === 'checkbox' || field.type === 'radio' ? 'change' : 'input';
      field.addEventListener(eventName, function () {
        if (field.classList.contains('is-invalid')) validateField(field);
        else if (field.hasAttribute('required') && (field.value || '').trim()) clearError(field);
      });
      field.addEventListener('blur', function () {
        if (field.value || field.hasAttribute('required')) validateField(field);
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var valid = validateForm(form);
      var status = form.querySelector('[data-form-status]');
      if (!valid) {
        if (status) {
          status.textContent = 'Please check the highlighted fields.';
          status.style.color = '#ff9b90';
        }
        return;
      }

      var payload = payloadFor(form);
      var nameField = form.querySelector('[name="fullName"], [name="name"]');
      var name = nameField ? nameField.value.trim() : '';
      var submit = form.querySelector('[type="submit"]');
      var original = submit ? submit.innerHTML : '';

      if (submit) {
        submit.disabled = true;
        submit.innerHTML = '<i class="bi bi-arrow-repeat" aria-hidden="true"></i> SENDING…';
      }
      if (status) {
        status.textContent = 'Sending your message…';
        status.style.color = '#8fa8b7';
      }

      payload.form = form.id === 'membershipForm' ? 'membership' : 'contact';

      function finish() {
        if (submit) { submit.disabled = false; submit.innerHTML = original; }
      }
      function say(text, color) {
        if (status) { status.textContent = text; status.style.color = color; }
      }

      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = controller ? window.setTimeout(function () { controller.abort(); }, 15000) : null;

      fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (data) { return { status: response.status, data: data }; });
        })
        .then(function (result) {
          if (timer) window.clearTimeout(timer);
          finish();
          if (result.status === 200 && result.data && result.data.ok) {
            say('Message sent. Thank you!', '#6ff0bb');
            form.reset();
            Array.prototype.forEach.call(form.querySelectorAll('.is-invalid'), clearError);
            showSuccess(form, name);
            return;
          }
          if (result.status === 422 && result.data && result.data.errors) {
            Object.keys(result.data.errors).forEach(function (key) {
              var field = form.querySelector('[name="' + key + '"]');
              if (field) setError(field, result.data.errors[key]);
            });
            say('Please check the highlighted fields.', '#ff9b90');
            return;
          }
          if (result.status === 429) {
            say('You have sent several messages recently. Please try again later.', '#ffae62');
            return;
          }
          if (result.status === 503 || result.status === 404) {
            /* Delivery is not configured on this deployment (e.g. a static preview). */
            remember(form, payload);
            say('Online delivery is not set up on this site yet, so your message was NOT sent. It is saved in this browser only — please email us directly using the address on this page.', '#ffae62');
            return;
          }
          say('We could not send your message. Please try again in a moment or email us directly.', '#ff9b90');
        })
        .catch(function () {
          if (timer) window.clearTimeout(timer);
          finish();
          say('Network problem — your message was not sent. Check your connection and try again.', '#ff9b90');
        });
    });

    /* The "Send another" button lives in the success panel, which is a sibling of the form. */
    var panelForReset = successPanel(form);
    [form.querySelector('[data-form-reset]'), panelForReset && panelForReset.querySelector('[data-form-reset]')].forEach(function (reset) {
      if (!reset) return;
      reset.addEventListener('click', function () {
        form.reset();
        Array.prototype.forEach.call(form.querySelectorAll('.is-invalid'), clearError);
        var status = form.querySelector('[data-form-status]');
        if (status) status.textContent = '';
        if (panelForReset) {
          panelForReset.classList.remove('show');
          panelForReset.hidden = true;
        }
        var first = form.querySelector('input:not([type=hidden]):not([tabindex="-1"]), select, textarea');
        if (first) first.focus();
      });
    });
  }

  ['contactForm', 'membershipForm', 'newsletterForm'].forEach(function (id) {
    bind(document.getElementById(id));
  });
  Array.prototype.forEach.call(document.querySelectorAll('form[data-demo-form]'), bind);

  /* Live message character count */
  var message = document.getElementById('contactMessage');
  var messageCount = document.getElementById('contactMessageCount');
  if (message && messageCount) {
    var messageLimit = parseInt(message.getAttribute('maxlength'), 10) || 600;
    var updateCount = function () {
      /* The "/ 1200" suffix lives in the markup, so only the live number
         belongs inside this span. */
      messageCount.textContent = String(message.value.length);
      messageCount.style.color = message.value.length > messageLimit - 40 ? '#ffae62' : '#819baa';
    };
    message.addEventListener('input', updateCount);
    updateCount();
  }
})();
