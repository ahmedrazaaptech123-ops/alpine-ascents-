/* =========================================================
   ALPINE ASCENTS — MOUNTAIN ASSISTANT
   One shared engine powers the Contact desk and the floating
   assistant available across the site.

   How it talks to the AI
   ----------------------
   The browser never sees an API key. It POSTs the recent
   conversation to /api/chat (Express locally, Netlify Function
   or Vercel Function in production). The server adds the system
   prompt, calls OpenRouter and returns { answer }.

   Override the endpoint before this script loads if needed:
       <script>window.ASSISTANT_ENDPOINT = '/my/endpoint';</script>

   If the AI is unreachable the visitor still gets a useful
   answer from the built-in knowledge base, clearly labelled.
========================================================= */
(function () {
  'use strict';

  var $$ = function (selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  };

  var CONFIG = {
    endpoint: window.ASSISTANT_ENDPOINT || '/api/chat',
    timeoutMs: 25000,
    maxHistory: 10,
    defaultStatus: 'Educational assistant only — not professional, medical or safety advice.'
  };

  /* Modes: checking | ai | local | degraded */
  var state = { mode: 'checking' };

  var MODE_LABELS = {
    checking: 'CONNECTING…',
    ai: 'AI ONLINE',
    local: 'LOCAL KNOWLEDGE MODE',
    degraded: 'AI BUSY · LOCAL ANSWERS'
  };

  function setMode(mode) {
    state.mode = mode;
    $$('[data-aa-mode]').forEach(function (node) { node.textContent = MODE_LABELS[mode]; });
    $$('[data-aa-mode-dot]').forEach(function (node) { node.classList.toggle('is-ai', mode === 'ai'); });
  }

  function healthUrl() {
    return /\/api\/chat$/.test(CONFIG.endpoint) ? CONFIG.endpoint.replace(/\/chat$/, '/health') : '';
  }

  function checkHealth() {
    var url = healthUrl();
    if (!url || !window.fetch) { setMode(CONFIG.endpoint ? 'ai' : 'local'); return; }
    fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('health'); return r.json(); })
      .then(function (info) { setMode(info && info.configured ? 'ai' : 'local'); })
      .catch(function () { setMode('local'); });
  }

  /* ---------------------------------------------------------
     Built-in educational knowledge (offline fallback)
  --------------------------------------------------------- */
  function localAnswer(question) {
    var q = question.toLowerCase();
    var has = function (re) { return re.test(q); };

    if (has(/\b(pack|packing|gear|kit|equipment)\b/)) return 'For a first trek, prioritise layered clothing, broken-in boots, a rain shell, navigation tools, a headlamp, water and purification, sun protection, a small first-aid kit and an emergency plan. The Guide and Safety pages have full checklists. Check local conditions and get advice from experienced operators before setting out.';
    if (has(/\b(beginner|beginners|first trek|start|starting)\b/)) return 'For a first mountain experience, choose a well-marked, lower-altitude route with a local guide or club, modest elevation gain and reliable weather. Build distance gradually and learn navigation and safety basics before attempting technical peaks.';
    if (has(/\b(season|seasons|best time|when to)\b/)) return 'Mountain seasons vary by range. The Alps are generally most accessible from June to September, while the Himalaya and Karakoram have distinct pre-monsoon and post-monsoon windows. Always verify current local conditions and official advisories before planning.';
    if (has(/\b(ams|altitude|sickness|hape|hace|acclimati[sz]ation|prevent)\b/)) return 'Altitude illness prevention focuses on gradual ascent, hydration, rest, avoiding alcohol and recognising symptoms early. Descend if symptoms worsen. The Tools page has an educational risk checker. This is general education, not medical advice — consult a healthcare professional for personal guidance.';

    if (has(/\beverest\b/)) return 'Mount Everest is the highest mountain above mean sea level, at approximately 8,848.86 metres. It lies in the Mahalangur Himalaya on the Nepal–China border. Its first confirmed ascent was in 1953 by Edmund Hillary and Tenzing Norgay.';
    if (has(/\bk2\b/)) return 'K2 is the world’s second-highest mountain at 8,611 metres. It is part of the Karakoram range near the Pakistan–China border and is known for steep, demanding terrain.';
    if (has(/\b(denali|alaska)\b/)) return 'Denali, in Alaska, is the highest mountain in North America. Its summit elevation is approximately 6,190 metres.';
    if (has(/\b(kilimanjaro|tanzania)\b/)) return 'Mount Kilimanjaro is a volcanic massif in Tanzania and the highest mountain in Africa, at approximately 5,895 metres.';
    if (has(/\b(matterhorn|switzerland|swiss|alps)\b/)) return 'The Matterhorn is a famous peak in the Pennine Alps on the Switzerland–Italy border, at about 4,478 metres. The Swiss Alps are part of the larger European Alpine system.';
    if (has(/\b(aconcagua|argentina|andes)\b/)) return 'Aconcagua is in the Andes of Argentina. At approximately 6,961 metres, it is the highest mountain in the Americas.';
    if (has(/\b(nanga parbat|pakistan|karakoram)\b/)) return 'Nanga Parbat lies in the western Himalaya of Pakistan and is famous for its immense relief. The Karakoram range also includes K2, Broad Peak and Gasherbrum I.';

    if (has(/\b(glacier|glaciers|ice)\b/)) return 'Glaciers are long-lasting bodies of ice that form where snow accumulates over many years. They shape mountain valleys, store freshwater and respond to changes in climate.';
    if (has(/\b(history|first ascent|hillary|tenzing)\b/)) return 'The first confirmed ascent of Mount Everest took place on 29 May 1953, when Edmund Hillary and Tenzing Norgay reached the summit. The history of mountaineering also includes centuries of exploration in the Alps and other ranges.';
    if (has(/\b(tourism|responsible|responsibly|environment|protect|leave no trace)\b/)) return 'Responsible mountain tourism respects local communities, follows conservation rules, reduces waste, protects wildlife and fragile habitats, and supports locally informed visitor practices.';
    if (has(/\b(weather|forecast|temperature|wind)\b/)) return 'Mountain weather changes with elevation and terrain. Use the Weather page for general forecast information, and consult official local advisories for authoritative, current guidance.';
    if (has(/\b(club|clubs|community|meetup|join)\b/)) return 'The Clubs page explores hiking, climbing, camping, photography, nature and adventure communities, with a membership interest form and a worldwide club-location overview.';
    if (has(/\b(tool|tools|planner|training)\b/)) return 'The Tools page includes an educational Altitude Sickness Checker, a Training Planner and a Summit Window briefing. Results are general planning information, not medical advice or a substitute for expert assessment.';

    return 'I can answer general questions about famous mountains, geography, exploration history, glaciers and responsible tourism. Try asking about Everest, K2, Nanga Parbat, the Matterhorn or Aconcagua.';
  }

  /* ---------------------------------------------------------
     Talking to the server
  --------------------------------------------------------- */
  function AssistantError(code, message, retryAfter) {
    var e = new Error(message);
    e.code = code;
    e.retryAfter = retryAfter || 0;
    return e;
  }

  function requestAnswer(history, question, signal) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timedOut = false;
    var timer = controller ? window.setTimeout(function () { timedOut = true; controller.abort(); }, CONFIG.timeoutMs) : null;
    if (signal && controller) signal.addEventListener('abort', function () { controller.abort(); });

    var options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        question: question,
        messages: history.slice(-CONFIG.maxHistory).map(function (m) { return { role: m.role, content: m.content }; })
      })
    };
    if (controller) options.signal = controller.signal;

    return fetch(CONFIG.endpoint, options)
      .then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (data) {
          if (!response.ok) {
            throw AssistantError(
              data.code || (response.status === 429 ? 'rate_limited' : response.status === 404 ? 'not_configured' : 'upstream_error'),
              data.error || 'The assistant is unavailable.',
              Number(response.headers.get('Retry-After')) || 0
            );
          }
          var answer = data && (data.answer || data.reply || data.message);
          if (!answer) throw AssistantError('empty', 'Empty assistant response');
          return String(answer);
        });
      })
      .catch(function (error) {
        if (error && error.code) throw error;
        if (signal && signal.aborted) throw AssistantError('aborted', 'Cancelled');
        throw AssistantError(timedOut ? 'timeout' : 'network', timedOut ? 'The assistant took too long to answer.' : 'Could not reach the assistant.');
      })
      .then(function (answer) { if (timer) window.clearTimeout(timer); return answer; },
        function (error) { if (timer) window.clearTimeout(timer); throw error; });
  }

  var ERROR_NOTES = {
    not_configured: '',  // quiet: local mode badge already says so
    rate_limited: 'You’ve asked a lot of questions in a short time — please wait a few minutes before using AI answers again.',
    timeout: 'The AI took too long to respond.',
    network: 'The AI could not be reached.',
    upstream_busy: 'The AI service is busy right now.',
    upstream_credits: 'The AI service is temporarily unavailable.',
    upstream_auth: 'The AI service is temporarily unavailable.',
    upstream_error: 'The AI service had a problem answering.',
    empty: 'The AI returned an empty answer.'
  };
  var RETRYABLE = { timeout: 1, network: 1, upstream_busy: 1, upstream_error: 1, empty: 1 };

  /* ---------------------------------------------------------
     Safe mini-markdown: paragraphs, - lists, 1. lists, **bold**
     Built with DOM nodes only — never innerHTML with model text.
  --------------------------------------------------------- */
  function inline(text, parent) {
    text.split(/(\*\*[^*]+\*\*)/g).forEach(function (part) {
      if (!part) return;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        var strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else {
        parent.appendChild(document.createTextNode(part.replace(/\*\*/g, '')));
      }
    });
  }

  function renderRich(text, container) {
    var blocks = String(text).replace(/\r/g, '').trim().split(/\n{2,}/);
    blocks.forEach(function (block) {
      var lines = block.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      var bullets = lines.every(function (l) { return /^[-*•]\s+/.test(l); });
      var numbers = lines.every(function (l) { return /^\d+[.)]\s+/.test(l); });
      if (bullets || numbers) {
        var list = document.createElement(numbers ? 'ol' : 'ul');
        lines.forEach(function (l) {
          var li = document.createElement('li');
          inline(l.replace(/^([-*•]|\d+[.)])\s+/, ''), li);
          list.appendChild(li);
        });
        container.appendChild(list);
      } else {
        var p = document.createElement('p');
        lines.forEach(function (l, i) {
          if (i) p.appendChild(document.createElement('br'));
          inline(l.replace(/^#{1,4}\s+/, ''), p);
        });
        container.appendChild(p);
      }
    });
  }

  var plain = function (text) { return String(text).replace(/\*\*/g, '').replace(/^\s*[-*•]\s+/gm, '').replace(/\s+/g, ' ').trim(); };

  /* ---------------------------------------------------------
     Mount one assistant panel
  --------------------------------------------------------- */
  function mount(root, options) {
    if (!root) return null;
    var q = function (sel) { return sel ? root.querySelector(sel) : null; };
    var log = q(options.log);
    var input = q(options.input);
    var sendButton = q(options.send);
    var resetButton = q(options.reset);
    var micButton = q(options.mic);
    var speakButton = q(options.speak);
    var status = q(options.status);
    var form = q(options.form);
    var quick = $$(options.quick, root);
    var greeting = log ? log.textContent.trim() : '';
    var statusText = options.statusText || CONFIG.defaultStatus;
    var storeKey = options.storeKey;
    var history = [];     // [{role, content, offline?}]
    var lastAnswer = '';
    var pending = false;
    var abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var recognition = null;

    function setStatus(text) { if (status) status.textContent = text; }

    function persist() {
      if (!storeKey) return;
      try { sessionStorage.setItem(storeKey, JSON.stringify(history.slice(-30))); } catch (e) { /* ignore */ }
    }

    function scrollDown() { if (log) log.scrollTop = log.scrollHeight; }

    function addUser(text) {
      var node = document.createElement('div');
      node.className = 'assistant-msg aa-chat-msg user';
      node.textContent = text;
      log.appendChild(node);
      scrollDown();
      return node;
    }

    function addBot(text, opts) {
      opts = opts || {};
      var node = document.createElement('div');
      node.className = 'assistant-msg aa-chat-msg bot' + (opts.animate ? ' aa-answer-in' : '');
      var avatar = document.createElement('span');
      avatar.className = 'aa-msg-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = '<i class="bi bi-robot"></i>';
      var body = document.createElement('div');
      body.className = 'aa-msg-body';
      renderRich(text, body);
      node.appendChild(avatar);
      node.appendChild(body);
      if (opts.note) {
        var note = document.createElement('small');
        note.className = 'aa-msg-note';
        note.textContent = opts.note;
        body.appendChild(note);
      }
      if (opts.retry) {
        var retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'aa-msg-retry';
        retry.innerHTML = '<i class="bi bi-arrow-repeat" aria-hidden="true"></i> Try AI again';
        retry.addEventListener('click', function () {
          if (pending) return;
          retry.disabled = true;
          askAI(opts.retry, node);
        });
        body.appendChild(retry);
      }
      log.appendChild(node);
      scrollDown();
      return node;
    }

    function showTyping() {
      var node = document.createElement('div');
      node.className = 'assistant-msg aa-chat-msg bot aa-typing';
      node.setAttribute('role', 'status');
      node.innerHTML = '<span class="aa-msg-avatar" aria-hidden="true"><i class="bi bi-robot"></i></span>' +
        '<span class="aa-typing-dots" aria-label="Assistant is thinking"><i></i><i></i><i></i></span>';
      log.appendChild(node);
      scrollDown();
      return node;
    }

    function setPending(on) {
      pending = on;
      if (log) log.setAttribute('aria-busy', on ? 'true' : 'false');
      if (sendButton) sendButton.disabled = on;
      root.classList.toggle('is-pending', on);
    }

    /* Ask the AI for the last user turn already in `history`. */
    function askAI(question, replaceNode) {
      if (replaceNode && replaceNode.parentNode) replaceNode.parentNode.removeChild(replaceNode);
      if (replaceNode && history.length && history[history.length - 1].offline) history.pop();
      setPending(true);
      setStatus('Thinking…');
      var typing = showTyping();
      var sent = history.filter(function (m) { return !m.offline; });

      requestAnswer(sent, question, abortController && abortController.signal)
        .then(function (answer) {
          if (typing.parentNode) typing.parentNode.removeChild(typing);
          history.push({ role: 'assistant', content: answer });
          lastAnswer = answer;
          addBot(answer, { animate: true });
          if (state.mode !== 'ai') setMode('ai');
          setStatus(statusText);
        })
        .catch(function (error) {
          if (typing.parentNode) typing.parentNode.removeChild(typing);
          if (error.code === 'aborted') return;
          var local = localAnswer(question);
          history.push({ role: 'assistant', content: local, offline: true });
          lastAnswer = local;
          var note = ERROR_NOTES[error.code];
          if (error.code === 'not_configured') setMode('local'); else setMode('degraded');
          addBot(local, {
            animate: true,
            note: note ? note + ' This is a built-in answer.' : '',
            retry: RETRYABLE[error.code] ? question : ''
          });
          setStatus(statusText);
        })
        .then(function () { setPending(false); persist(); if (input && document.activeElement !== input) { try { input.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } });
    }

    function ask(question) {
      var clean = (question || '').trim();
      if (!clean || pending || !log) return;
      history.push({ role: 'user', content: clean });
      addUser(clean);
      askAI(clean);
    }

    function resetChat() {
      if (abortController) { abortController.abort(); abortController = typeof AbortController !== 'undefined' ? new AbortController() : null; }
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      history = [];
      lastAnswer = '';
      setPending(false);
      if (log) {
        log.textContent = '';
        addBot(greeting || options.greeting);
      }
      if (input) input.value = '';
      if (storeKey) { try { sessionStorage.removeItem(storeKey); } catch (e) { /* ignore */ } }
      setStatus(statusText);
    }

    function submit() {
      if (!input) return;
      var value = input.value;
      if (!(value || '').trim() || pending) return;
      input.value = '';
      ask(value);
    }

    /* Initial render: greeting, then any conversation from this browser tab. */
    if (log) {
      log.textContent = '';
      addBot(greeting || options.greeting);
      if (storeKey) {
        try {
          var saved = JSON.parse(sessionStorage.getItem(storeKey) || '[]');
          if (Array.isArray(saved)) {
            saved.forEach(function (m) {
              if (!m || typeof m.content !== 'string' || (m.role !== 'user' && m.role !== 'assistant')) return;
              history.push({ role: m.role, content: m.content, offline: !!m.offline });
              if (m.role === 'user') addUser(m.content); else { addBot(m.content, { note: m.offline ? 'Built-in answer.' : '' }); lastAnswer = m.content; }
            });
          }
        } catch (e) { /* ignore corrupt storage */ }
      }
    }

    if (form) form.addEventListener('submit', function (event) { event.preventDefault(); submit(); });
    if (sendButton) sendButton.addEventListener('click', function (event) { event.preventDefault(); submit(); });
    if (resetButton) resetButton.addEventListener('click', resetChat);
    if (input) {
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); }
      });
    }
    quick.forEach(function (button) {
      button.addEventListener('click', function () { ask(button.dataset.aiQuestion || ''); });
    });

    if (speakButton) {
      speakButton.addEventListener('click', function () {
        if (!('speechSynthesis' in window)) { setStatus('Text-to-speech is not supported in this browser.'); return; }
        if (window.speechSynthesis.speaking) { window.speechSynthesis.cancel(); setStatus(statusText); return; }
        if (!lastAnswer) { setStatus('Ask a question first to generate an answer.'); return; }
        var utterance = new SpeechSynthesisUtterance(plain(lastAnswer));
        utterance.lang = document.documentElement.lang || 'en-US';
        utterance.rate = 1;
        utterance.onend = function () { setStatus(statusText); };
        setStatus('Reading the answer aloud… press again to stop.');
        window.speechSynthesis.speak(utterance);
      });
    }

    if (micButton) {
      micButton.addEventListener('click', function () {
        var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) { setStatus('Speech recognition is not supported here. You can type your question instead.'); return; }
        if (recognition) { recognition.stop(); return; }
        recognition = new SpeechRecognition();
        recognition.lang = document.documentElement.lang || 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        micButton.classList.add('is-listening');
        micButton.setAttribute('aria-pressed', 'true');
        setStatus('Listening… speak your mountain question.');
        recognition.onresult = function (event) {
          setStatus('Voice question received.');
          ask(event.results[0][0].transcript);
        };
        recognition.onerror = function () { setStatus('Voice input was unavailable. Please type your question.'); };
        recognition.onend = function () {
          recognition = null;
          micButton.classList.remove('is-listening');
          micButton.setAttribute('aria-pressed', 'false');
          if (/^Listening/.test(status ? status.textContent : '')) setStatus(statusText);
        };
        try { recognition.start(); } catch (e) { recognition = null; micButton.classList.remove('is-listening'); setStatus('Microphone could not start. Check browser permission.'); }
      });
    }

    setStatus(statusText);
    return { ask: ask, reset: resetChat };
  }

  /* ---------------------------------------------------------
     Contact page desk
  --------------------------------------------------------- */
  var contactLog = document.getElementById('aiMountainChatLog');
  var contactAssistant = null;
  if (contactLog) {
    contactAssistant = mount(contactLog.closest('.aa-panel, .ai-chat-shell') || contactLog.parentNode, {
      log: '#aiMountainChatLog',
      input: '#aiMountainChatInput',
      send: '#aiChatSend',
      reset: '#aiChatReset',
      mic: '#aiMountainMic',
      speak: '#aiMountainSpeak',
      status: '#aiMountainVoiceStatus',
      form: '#aiMountainChatForm',
      quick: '.assistant-chip, .ai-quick, [data-ai-question]',
      storeKey: 'aa-chat-desk',
      statusText: 'Voice input ready where supported. Educational assistant only — not professional, medical or safety advice.',
      greeting: 'Hello. I’m the Alpine Ascents mountain assistant. Ask me about preparation, safety, destinations, or where to start.'
    });
  }

  /* ---------------------------------------------------------
     Floating assistant (available site-wide)
  --------------------------------------------------------- */
  var widget = document.getElementById('aaAssistantWidget');
  var floatAssistant = null;
  var toggle = null;
  var setOpen = function () {};

  if (widget) {
    floatAssistant = mount(widget, {
      log: '[data-aa-log]',
      input: '[data-aa-input]',
      send: '[data-aa-send]',
      reset: '[data-aa-reset]',
      mic: '[data-aa-mic]',
      speak: '[data-aa-speak]',
      status: '[data-aa-status]',
      form: '[data-aa-form]',
      quick: '[data-ai-question]',
      storeKey: 'aa-chat-float',
      statusText: CONFIG.defaultStatus,
      greeting: 'Hi! Ask me about mountains, safety, destinations or where to start.'
    });

    var panelNode = widget.querySelector('[data-aa-panel]');
    var closeButton = widget.querySelector('[data-aa-close]');
    toggle = widget.querySelector('[data-aa-toggle]');

    setOpen = function (open) {
      widget.classList.toggle('open', open);
      if (toggle) {
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? 'Close mountain assistant' : 'Open mountain assistant');
      }
      if (panelNode) {
        panelNode.setAttribute('aria-hidden', open ? 'false' : 'true');
        if ('inert' in panelNode) panelNode.inert = !open;   // hidden panel must not be tabbable
      }
      if (open) {
        var field = widget.querySelector('[data-aa-input]');
        if (field) {
          /* The panel only becomes focusable after the browser applies its
             new visibility, so focus on the next frame (with a retry). */
          window.requestAnimationFrame(function () {
            field.focus({ preventScroll: true });
            if (document.activeElement !== field) window.setTimeout(function () { field.focus({ preventScroll: true }); }, 120);
          });
        }
      }
    };
    setOpen(false);

    if (toggle) toggle.addEventListener('click', function () { setOpen(!widget.classList.contains('open')); });
    if (closeButton) closeButton.addEventListener('click', function () { setOpen(false); if (toggle) toggle.focus(); });

    document.addEventListener('click', function (event) {
      /* Ignore clicks on elements removed during the click itself (e.g. the Retry button),
         otherwise the panel would think the click was outside and close. */
      if (!event.target.isConnected) return;
      if (widget.classList.contains('open') && !widget.contains(event.target)) setOpen(false);
    });

    if (panelNode) {
      panelNode.addEventListener('keydown', function (event) {
        if (event.key !== 'Tab') return;
        var focusable = $$('button, input, [href], [tabindex]:not([tabindex="-1"])', panelNode)
          .filter(function (node) { return !node.disabled && node.offsetParent !== null; });
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      });
    }

    document.addEventListener('keydown', function (event) {
      var key = (event.key || '').toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        setOpen(true);
      } else if (key === 'escape' && widget.classList.contains('open')) {
        setOpen(false);
        if (toggle) toggle.focus();
      }
    });
  }

  setMode('checking');
  checkHealth();

  /* Small public API: handy for tests and integrations. */
  window.AlpineAssistant = {
    open: function () { setOpen(true); },
    close: function () { setOpen(false); },
    ask: function (question) {
      var target = floatAssistant || contactAssistant;
      if (target) target.ask(question);
      setOpen(true);
    },
    configure: function (options) {
      if (options && typeof options.endpoint === 'string') {
        CONFIG.endpoint = options.endpoint.trim();
        checkHealth();
      }
      return CONFIG;
    },
    get mode() { return MODE_LABELS[state.mode]; }
  };
})();
