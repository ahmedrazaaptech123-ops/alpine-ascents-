/* =========================================================
   ALPINE ASCENTS — FIELD TOOLS
   Educational altitude-sickness checker, training planner
   and an interactive summit-window ridge briefing canvas.
========================================================= */
(function () {
  'use strict';

  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  /* =========================================================
     ALTITUDE SICKNESS CHECKER
  ========================================================= */
  var amsForm = document.getElementById('amsForm');
  if (amsForm) {
    var amsResult = document.getElementById('amsResult');
    var amsRisk = document.getElementById('amsRisk');
    var amsScale = document.getElementById('amsScale');
    var amsTitle = document.getElementById('amsResultTitle');
    var amsAdvice = document.getElementById('amsAdvice');
    var amsDetail = document.getElementById('amsDetail');

    amsForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var altitude = Number((document.getElementById('amsAltitude') || {}).value || 0);
      var rate = (document.getElementById('amsRate') || {}).value || 'steady';
      var acclimated = (document.getElementById('amsAcclimated') || {}).value || 'partial';
      var symptoms = $$('input[name="amsSymptom"]:checked', amsForm).map(function (input) { return input.value; });

      var points = 0;
      var reasons = [];

      if (altitude >= 7000) { points += 4; reasons.push('Very high altitude stress'); }
      else if (altitude >= 5000) { points += 3; reasons.push('High-altitude exposure'); }
      else if (altitude >= 3500) { points += 2; reasons.push('Moderate altitude exposure'); }
      else if (altitude >= 2500) { points += 1; reasons.push('Low altitude exposure'); }

      if (rate === 'fast') { points += 2; reasons.push('Rapid ascent profile'); }
      else if (rate === 'steady') { points += 1; reasons.push('Moderate ascent profile'); }

      if (acclimated === 'no') { points += 2; reasons.push('No acclimatisation days'); }
      else if (acclimated === 'partial') { points += 1; reasons.push('Partial acclimatisation'); }

      symptoms.forEach(function (symptom) {
        if (symptom === 'confusion') { points += 4; reasons.push('Confusion or unusual behaviour'); }
        else if (symptom === 'breathless') { points += 2; reasons.push('Breathlessness at rest'); }
        else { points += 1; }
      });

      var level = 'low';
      if (symptoms.indexOf('confusion') !== -1 || points >= 8) level = 'high';
      else if (points >= 5) level = 'moderate';

      var labels = { low: 'Lower concern', moderate: 'Moderate concern', high: 'High concern' };
      if (amsRisk) {
        amsRisk.className = 'risk-badge ' + level;
        amsRisk.innerHTML = '<i class="bi ' + (level === 'high' ? 'bi-exclamation-triangle' : level === 'moderate' ? 'bi-exclamation-circle' : 'bi-check2-circle') + '"></i> ' + labels[level];
      }
      if (amsScale) amsScale.style.width = (level === 'high' ? 100 : level === 'moderate' ? 60 : 28) + '%';
      if (amsTitle) amsTitle.textContent = level === 'high' ? 'Stop, descend and seek medical advice' : level === 'moderate' ? 'Slow down and reassess' : 'Keep monitoring and climbing conservatively';

      var advice = level === 'high'
        ? 'The combination of altitude, ascent profile and symptoms suggests a high level of concern. Do not ascend further. Descend to a lower altitude, keep the person warm, and seek urgent medical evaluation. Confusion, inability to walk in a straight line or breathlessness at rest are emergency warning signs.'
        : level === 'moderate'
          ? 'Reduce your ascent rate and take a rest day at the current altitude. Hydrate, eat and monitor symptoms closely. Do not climb higher while symptoms are worsening. If symptoms persist or intensify, descend.'
          : 'Continue with a conservative ascent, planned rest days and careful hydration. Recheck symptoms regularly. Any new or worsening symptom at altitude should pause the ascent and prompt a descent plan.';

      if (amsAdvice) amsAdvice.textContent = advice;
      if (amsDetail) {
        amsDetail.textContent = 'Planning score: ' + points + ' points. Factors considered: ' + (reasons.length ? reasons.join(', ') : 'current inputs only') + '. This is an awareness tool, not a medical diagnosis.';
      }
      if (amsResult) {
        amsResult.classList.add('show');
        amsResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  /* =========================================================
     TRAINING PLANNER
  ========================================================= */
  var trainingForm = document.getElementById('trainingForm');
  if (trainingForm) {
    var trainingResult = document.getElementById('trainingResult');
    var trainingSummary = document.getElementById('trainingSummary');
    var trainingPlan = document.getElementById('trainingPlan');

    var GOALS = {
      everest: { label: 'Mount Everest', height: 8849, multiplier: 1.6 },
      k2: { label: 'K2', height: 8611, multiplier: 1.7 },
      denali: { label: 'Denali', height: 6190, multiplier: 1.35 },
      kilimanjaro: { label: 'Mount Kilimanjaro', height: 5895, multiplier: 1.1 },
      matterhorn: { label: 'Matterhorn', height: 4478, multiplier: 1.2 },
      montblanc: { label: 'Mont Blanc', height: 4808, multiplier: 1.15 }
    };

    trainingForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var goalKey = (document.getElementById('trainingGoal') || {}).value || 'everest';
      var weeks = clamp(Number((document.getElementById('trainingWeeks') || {}).value || 12), 6, 32);
      var fitness = (document.getElementById('trainingFitness') || {}).value || 'intermediate';
      var days = clamp(Number((document.getElementById('trainingDays') || {}).value || 4), 2, 6);
      var goal = GOALS[goalKey] || GOALS.everest;

      var baseHours = fitness === 'beginner' ? 4 : fitness === 'advanced' ? 8 : 6;
      var weeklyHours = (baseHours + (days - 3) * 0.9) * goal.multiplier;
      var stepWeeks = Math.max(1, Math.round(weeks * 0.4));
      var buildWeeks = Math.max(1, Math.round(weeks * 0.3));
      var peakWeeks = Math.max(1, Math.round(weeks * 0.2));
      var taperWeeks = Math.max(1, weeks - stepWeeks - buildWeeks - peakWeeks);

      var phases = [
        {
          title: 'Phase 1 · Aerobic base',
          range: 'Weeks 1–' + stepWeeks,
          text: 'Build easy aerobic volume on hills and stairs. ' + days + ' sessions per week, about ' + weeklyHours.toFixed(1) + ' hours total, plus mobility and light strength work. Keep intensity conversational.'
        },
        {
          title: 'Phase 2 · Strength & load',
          range: 'Weeks ' + (stepWeeks + 1) + '–' + (stepWeeks + buildWeeks),
          text: 'Add a weighted pack (8–12 kg), longer climbs and single-leg strength. Practise steady uphill pacing and carry the boots or pack you expect to use.'
        },
        {
          title: 'Phase 3 · Specific endurance',
          range: 'Weeks ' + (stepWeeks + buildWeeks + 1) + '–' + (stepWeeks + buildWeeks + peakWeeks),
          text: 'Two longer days back-to-back, one at moderate altitude if available. Rehearse layering, nutrition, hydration and navigation. Longest day should approach ' + Math.round(5 + goal.multiplier * 3) + ' hours.'
        },
        {
          title: 'Phase 4 · Taper & travel',
          range: 'Weeks ' + (stepWeeks + buildWeeks + peakWeeks + 1) + '–' + weeks,
          text: 'Reduce volume by roughly 40–50% while keeping short, easy movement. Prioritise sleep, food, equipment checks and a calm travel plan. Arrive rested, not exhausted.'
        }
      ];

      if (trainingSummary) {
        trainingSummary.textContent = 'An illustrative ' + weeks + '-week plan for ' + goal.label + ' (' + goal.height.toLocaleString() + ' m). Starting from ' + fitness + ' fitness with ' + days + ' training days per week, the template peaks at roughly ' + weeklyHours.toFixed(1) + ' hours per week before tapering.';
      }

      if (trainingPlan) {
        trainingPlan.innerHTML = '';
        phases.forEach(function (phase) {
          var wrap = document.createElement('div');
          wrap.className = 'training-week';
          var heading = document.createElement('h5');
          heading.textContent = phase.title;
          var span = document.createElement('span');
          span.textContent = phase.range;
          heading.appendChild(span);
          var text = document.createElement('p');
          text.textContent = phase.text;
          wrap.appendChild(heading);
          wrap.appendChild(text);
          trainingPlan.appendChild(wrap);
        });
      }

      if (trainingResult) {
        trainingResult.classList.add('show');
        trainingResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  /* =========================================================
     SUMMIT WINDOW / RIDGE BRIEFING LAB
  ========================================================= */
  var ridgeForm = document.getElementById('ridgeForm');
  var canvas = document.getElementById('labBriefingCanvas');
  var ridgeResult = document.getElementById('ridgeResult');
  var ridgeVerdict = document.getElementById('ridgeVerdict');
  var ridgeDetail = document.getElementById('ridgeDetail');
  var ridgeRisk = document.getElementById('ridgeRisk');
  var ridgeScale = document.getElementById('ridgeScale');

  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var windInput = document.getElementById('ridgeWind');
    var tempInput = document.getElementById('ridgeTemp');
    var visInput = document.getElementById('ridgeVis');
    var windOut = document.getElementById('ridgeWindOut');
    var tempOut = document.getElementById('ridgeTempOut');
    var visOut = document.getElementById('ridgeVisOut');

    function updateOutputs() {
      if (windOut && windInput) windOut.textContent = windInput.value + ' km/h';
      if (tempOut && tempInput) tempOut.textContent = tempInput.value + '°C';
      if (visOut && visInput) visOut.textContent = visInput.value + ' km';
    }

    function readSCurve(value, points) {
      if (value <= points[0][0]) return points[0][1];
      for (var i = 1; i < points.length; i++) {
        if (value <= points[i][0]) {
          var t = (value - points[i - 1][0]) / Math.max(1, points[i][0] - points[i - 1][0]);
          return points[i - 1][1] + t * (points[i][1] - points[i - 1][1]);
        }
      }
      return points[points.length - 1][1];
    }

    function drawRidge() {
      var wind = Number((windInput || {}).value || 35);
      var temp = Number((tempInput || {}).value || -12);
      var visibility = Number((visInput || {}).value || 20);
      updateOutputs();

      var ratio = window.devicePixelRatio || 1;
      var width = canvas.clientWidth || 640;
      var height = 240;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);

      var danger = clamp((wind - 30) / 55, 0, 1) * 0.5 + clamp((-temp - 10) / 25, 0, 1) * 0.25 + clamp((12 - visibility) / 10, 0, 1) * 0.25;
      var sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, danger > 0.66 ? '#17192b' : danger > 0.33 ? '#10243a' : '#0b3046');
      sky.addColorStop(0.6, danger > 0.66 ? '#3a2430' : danger > 0.33 ? '#19364a' : '#15516b');
      sky.addColorStop(1, '#05111c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      /* Stars */
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (var s = 0; s < 46; s++) {
        var sx = (s * 97.13) % width;
        var sy = (s * 53.71) % (height * 0.55);
        var size = (s % 3 === 0) ? 1.3 : 0.7;
        ctx.globalAlpha = 0.2 + ((s * 17) % 50) / 100;
        ctx.fillRect(sx, sy, size, size);
      }
      ctx.globalAlpha = 1;

      /* Distant ridge */
      ctx.beginPath();
      ctx.moveTo(0, height * 0.76);
      ctx.lineTo(width * 0.12, height * 0.58);
      ctx.lineTo(width * 0.23, height * 0.66);
      ctx.lineTo(width * 0.38, height * 0.44);
      ctx.lineTo(width * 0.52, height * 0.6);
      ctx.lineTo(width * 0.67, height * 0.4);
      ctx.lineTo(width * 0.8, height * 0.56);
      ctx.lineTo(width, height * 0.47);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fillStyle = danger > 0.6 ? 'rgba(53,39,54,.92)' : 'rgba(18,53,72,.92)';
      ctx.fill();

      /* Main peak */
      var peakX = width * 0.58;
      var peakY = height * 0.2;
      ctx.beginPath();
      ctx.moveTo(width * 0.16, height);
      ctx.lineTo(width * 0.37, height * 0.54);
      ctx.lineTo(width * 0.46, height * 0.62);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(width * 0.69, height * 0.55);
      ctx.lineTo(width * 0.78, height * 0.48);
      ctx.lineTo(width * 0.9, height);
      ctx.closePath();
      var rock = ctx.createLinearGradient(0, peakY, 0, height);
      rock.addColorStop(0, '#dcecf3');
      rock.addColorStop(0.2, '#8ba9b7');
      rock.addColorStop(0.55, '#294657');
      rock.addColorStop(1, '#0a1a26');
      ctx.fillStyle = rock;
      ctx.fill();

      /* Snow cap highlight */
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(width * 0.53, height * 0.34);
      ctx.lineTo(width * 0.585, height * 0.31);
      ctx.lineTo(width * 0.61, height * 0.36);
      ctx.lineTo(width * 0.635, height * 0.33);
      ctx.lineTo(width * 0.69, height * 0.55);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fill();

      /* Wind streaks */
      ctx.strokeStyle = danger > 0.6 ? 'rgba(255,174,98,.55)' : 'rgba(77,217,245,.35)';
      ctx.lineWidth = 1;
      var streaks = Math.round(4 + wind / 10);
      for (var w = 0; w < streaks; w++) {
        var wx = (w * 83.3 + (wind * 2.1)) % width;
        var wy = 20 + ((w * 29) % (height * 0.55));
        var len = 22 + (wind % 30);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(Math.min(width, wx + len), wy + Math.sin(w) * 3);
        ctx.stroke();
      }

      /* Summit marker */
      ctx.beginPath();
      ctx.arc(peakX, peakY - 4, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = danger > 0.6 ? '#ff8b7f' : '#4dd9f5';
      ctx.fill();
      ctx.shadowColor = danger > 0.6 ? '#ff8b7f' : '#4dd9f5';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      /* Labels */
      ctx.fillStyle = 'rgba(233,246,252,.9)';
      ctx.font = '800 9px Montserrat, sans-serif';
      ctx.fillText('SUMMIT WINDOW BRIEFING', 16, 24);
      ctx.fillStyle = 'rgba(143,168,183,.95)';
      ctx.font = '8px Montserrat, sans-serif';
      ctx.fillText('Wind ' + wind + ' km/h · ' + temp + '°C · visibility ' + visibility + ' km', 16, 38);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText('Illustrative terrain view — not a route forecast', 16, height - 12);

      var level = danger > 0.66 ? 'high' : danger > 0.33 ? 'moderate' : 'low';
      var verdict = level === 'high'
        ? 'Hold position or descend'
        : level === 'moderate'
          ? 'Short weather window — climb with caution'
          : 'Reasonable training window';
      var detail = level === 'high'
        ? 'Strong wind, deep cold or poor visibility would make this a poor summit window. Protect the team, conserve energy and wait for a clearer day.'
        : level === 'moderate'
          ? 'Conditions are mixed. Keep the plan flexible, set a clear turnaround time and be ready to turn around if wind or visibility worsens.'
          : 'The modelled conditions are comparatively calm. This is still general planning information; use official forecasts and local advice on the day.';

      if (ridgeVerdict) ridgeVerdict.textContent = verdict;
      if (ridgeDetail) ridgeDetail.textContent = detail;
      if (ridgeRisk) {
        ridgeRisk.className = 'risk-badge ' + level;
        ridgeRisk.innerHTML = '<i class="bi ' + (level === 'high' ? 'bi-exclamation-triangle' : level === 'moderate' ? 'bi-exclamation-circle' : 'bi-check2-circle') + '"></i> ' + (level === 'high' ? 'High exposure' : level === 'moderate' ? 'Moderate exposure' : 'Lower exposure');
      }
      if (ridgeScale) ridgeScale.style.width = (danger * 100).toFixed(0) + '%';
      if (ridgeResult) ridgeResult.classList.add('show');
    }

    [windInput, tempInput, visInput].forEach(function (input) {
      if (input) input.addEventListener('input', drawRidge);
    });
    if (ridgeForm) {
      ridgeForm.addEventListener('submit', function (event) {
        event.preventDefault();
        drawRidge();
      });
    }
    window.addEventListener('resize', drawRidge);
    drawRidge();
  }
})();
