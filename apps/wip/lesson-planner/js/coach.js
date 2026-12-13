/* ============================================================================
   LESSON PLANNER PRO — Time Budget, Materials & 8-Point Pedagogy Coach
   ============================================================================ */
(function (global) {
  'use strict';

  function getVagueList() {
    return (global.LPData && global.LPData.VAGUE_VERBS) || ['know', 'understand', 'learn', 'appreciate'];
  }

  function detectVagueVerbs(str) {
    if (!str) return [];
    var lower = String(str).toLowerCase();
    return getVagueList().filter(function (v) {
      return new RegExp('\\b' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(lower);
    });
  }

  function formatClockMins(totalMins) {
    var safe = ((totalMins % 1440) + 1440) % 1440;
    var hh = String(Math.floor(safe / 60)).padStart(2, '0');
    var mm = String(safe % 60).padStart(2, '0');
    return hh + ':' + mm;
  }

  function computeClockTimes(plan) {
    var parts = String((plan && plan.startTime) || '18:00').split(':');
    var totalMins = (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
    var stages = (plan && Array.isArray(plan.stages)) ? plan.stages : [];
    return stages.map(function (st) {
      var start = formatClockMins(totalMins);
      var dur = Math.max(0, parseInt(st.timing, 10) || 0);
      totalMins += dur;
      var end = formatClockMins(totalMins);
      return { start: start, end: end };
    });
  }

  function computeTimeStats(plan) {
    var stages = (plan && Array.isArray(plan.stages)) ? plan.stages : [];
    var planned = stages.reduce(function (acc, s) {
      return acc + Math.max(0, parseInt(s.timing, 10) || 0);
    }, 0);
    var req = Math.max(0, parseInt(plan && plan.minutesRequired, 10) || 0);
    return {
      planned: planned,
      req: req,
      left: req - planned,
      stageCount: stages.length
    };
  }

  function computeTalkBalance(plan) {
    var stages = (plan && Array.isArray(plan.stages)) ? plan.stages : [];
    var tttMins = 0;
    var sttMins = 0;

    stages.forEach(function (s) {
      var mins = Math.max(0, parseInt(s.timing, 10) || 0);
      var ints = Array.isArray(s.interactions) ? s.interactions : [];
      var hasTeacher = ints.some(function (p) { return p === 'T-C' || p === 'T-S'; });
      var hasStudent = ints.some(function (p) { return p === 'S-S' || p === 'Individual' || p === 'S-C'; });

      if (hasTeacher && hasStudent) {
        tttMins += mins * 0.5;
        sttMins += mins * 0.5;
      } else if (hasStudent) {
        sttMins += mins;
      } else if (hasTeacher) {
        tttMins += mins;
      }
    });

    var totalTalk = tttMins + sttMins;
    var tttPct = totalTalk ? Math.round((tttMins / totalTalk) * 100) : 0;
    var sttPct = totalTalk ? 100 - tttPct : 0;
    return {
      tttMins: tttMins,
      sttMins: sttMins,
      tttPct: tttPct,
      sttPct: sttPct
    };
  }

  function extractBrackets(text) {
    var res = [];
    var re = /\[([^\[\]]{2,40})\]/g;
    var m;
    while ((m = re.exec(text || '')) !== null) {
      if (m[1] && m[1].trim()) res.push(m[1].trim());
    }
    return res;
  }

  function getAggregatedMaterials(plan) {
    var map = new Map();
    function add(raw, source, isExtra) {
      var trimmed = String(raw || '').trim();
      var key = trimmed.toLowerCase();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, { key: key, name: trimmed, sources: new Set(), isExtra: Boolean(isExtra) });
      }
      map.get(key).sources.add(source);
    }

    var extras = (plan && Array.isArray(plan.extraMaterials)) ? plan.extraMaterials : [];
    extras.forEach(function (m) { add(m, 'General', true); });

    var stages = (plan && Array.isArray(plan.stages)) ? plan.stages : [];
    stages.forEach(function (st, idx) {
      var label = '#' + (idx + 1) + ' ' + st.type;
      (st.materials || []).forEach(function (m) { add(m, label, false); });
      extractBrackets(st.procedure).forEach(function (m) { add(m, label, false); });
    });

    return Array.from(map.values());
  }

  function autoFitStageTimings(plan) {
    if (!plan || !Array.isArray(plan.stages) || plan.stages.length === 0) {
      return { changed: false, total: 0 };
    }
    var req = Math.max(0, parseInt(plan.minutesRequired, 10) || 0);
    if (req <= 0) return { changed: false, total: 0 };

    var stages = plan.stages;
    var n = stages.length;
    var currentTotal = stages.reduce(function (a, s) {
      return a + Math.max(0, parseInt(s.timing, 10) || 0);
    }, 0);

    var newTimings;
    if (currentTotal <= 0) {
      var even = Math.floor(req / n);
      newTimings = stages.map(function () { return even; });
    } else {
      var minFloor = req >= n * 2 ? 2 : 1;
      newTimings = stages.map(function (s) {
        var cur = Math.max(1, parseInt(s.timing, 10) || 5);
        return Math.max(minFloor, Math.round((cur / currentTotal) * req));
      });
    }

    var sum = newTimings.reduce(function (a, x) { return a + x; }, 0);
    var diff = req - sum;

    if (diff !== 0) {
      var bestIdx = 0;
      var bestWeight = -1;
      stages.forEach(function (s, idx) {
        var prefer = (s.type === 'Task' || s.type === 'Freer Practice' || s.type === 'Controlled Practice') ? 2 : 1;
        var score = newTimings[idx] * prefer;
        if (score > bestWeight) {
          bestWeight = score;
          bestIdx = idx;
        }
      });

      var step = diff > 0 ? 1 : -1;
      var remaining = Math.abs(diff);
      var guard = 0;
      while (remaining > 0 && guard < 500) {
        guard++;
        if (step > 0) {
          newTimings[bestIdx]++;
          remaining--;
        } else {
          // Decrement largest stage above 1 minute first
          var maxIdx = -1;
          var maxVal = 1;
          for (var i = 0; i < n; i++) {
            if (newTimings[i] > maxVal) {
              maxVal = newTimings[i];
              maxIdx = i;
            }
          }
          if (maxIdx === -1) break;
          newTimings[maxIdx]--;
          remaining--;
        }
      }
    }

    stages.forEach(function (s, idx) {
      s.timing = newTimings[idx];
    });

    var finalSum = stages.reduce(function (a, s) { return a + s.timing; }, 0);
    return { changed: true, total: finalSum };
  }

  function runPedagogyAudit(plan, linkedPrev, stats, talk, mats) {
    var audits = [];
    var score = 0;

    // 1. SMART Aim Check (15 pts)
    var aimGoal = (plan.aim && plan.aim.goal) || '';
    var aimVerb = (plan.aim && plan.aim.verb) || '';
    var vague = detectVagueVerbs(aimGoal);
    if (aimVerb && aimGoal.trim().length >= 8 && vague.length === 0) {
      score += 15;
      audits.push({
        id: 'aim',
        step: 'context',
        status: 'pass',
        title: '1. SMART Aim',
        msg: 'Observable Bloom verb ("' + aimVerb + '") + clear measurable goal.',
        target: 'secAim'
      });
    } else if (vague.length > 0) {
      score += 7;
      audits.push({
        id: 'aim',
        step: 'context',
        status: 'warn',
        title: '1. Vague Verb in Aim',
        msg: 'Remove "' + vague[0] + '" so your aim stays observable and measurable.',
        target: 'secAim'
      });
    } else {
      audits.push({
        id: 'aim',
        step: 'context',
        status: 'fail',
        title: '1. SMART Aim Incomplete',
        msg: "Pick a Bloom's verb and write a specific goal in Step 1.",
        target: 'secAim'
      });
    }

    // 2. Previous-Lesson Scaffolding Check (15 pts)
    if (!linkedPrev) {
      score += 8;
      audits.push({
        id: 'prev',
        step: 'context',
        status: 'warn',
        title: '2. Prior Scaffolding',
        msg: 'No previous lesson linked. Open Previous Lesson link to verify Bloom & vocab continuity.',
        target: 'secPrev'
      });
    } else {
      var curLvl = (plan.aim && plan.aim.bloomLevel) || 0;
      var diff = curLvl - (linkedPrev.bloomLevel || 1);
      var allText = (
        ((plan.tl && plan.tl.vocab) || '') + ' ' +
        ((plan.tl && plan.tl.grammar) || '') + ' ' +
        (plan.stages || []).map(function (s) { return s.procedure || ''; }).join(' ')
      ).toLowerCase();
      var prevTerms = Array.isArray(linkedPrev.tlTerms) ? linkedPrev.tlTerms : [];
      var recycled = prevTerms.some(function (t) { return t.length >= 3 && allText.indexOf(t.toLowerCase()) >= 0; });
      var hasBridgeStage = (plan.stages || []).some(function (s) {
        return s.type === 'Language Presentation' || s.type === 'Controlled Practice' || s.type === 'Pre-Task';
      });

      if (diff >= 3 && !hasBridgeStage) {
        score += 6;
        audits.push({
          id: 'prev',
          step: 'context',
          status: 'warn',
          title: '2. Steep Bloom Jump (+' + diff + ')',
          msg: 'Jumping L' + linkedPrev.bloomLevel + ' -> L' + curLvl + ' without a Presentation/Pre-Task bridge may feel abrupt.',
          target: 'secPrev'
        });
      } else if (!recycled && prevTerms.length > 0) {
        score += 10;
        audits.push({
          id: 'prev',
          step: 'context',
          status: 'warn',
          title: '2. Recycle Prior Language',
          msg: 'Bloom continuity is solid (L' + linkedPrev.bloomLevel + ' -> L' + curLvl + '), click a Recycle chip to weave prior vocab.',
          target: 'secPrev'
        });
      } else {
        score += 15;
        audits.push({
          id: 'prev',
          step: 'context',
          status: 'pass',
          title: '2. Scaffolded Progression',
          msg: 'Builds cleanly on "' + linkedPrev.title + '" (L' + linkedPrev.bloomLevel + ' -> L' + curLvl + ') with recycled language.',
          target: 'secPrev'
        });
      }
    }

    // 3. Stage Sequence & Gradual Release (15 pts)
    var stages = plan.stages || [];
    var types = stages.map(function (s) { return s.type; });
    var hasWarmOrLead = types.some(function (t) { return t === 'Warmer' || t === 'Lead-in'; });
    var taskIdx = types.findIndex(function (t) { return t === 'Task' || t === 'Freer Practice'; });
    var prepIdx = types.findIndex(function (t) {
      return t === 'Pre-Task' || t === 'Language Presentation' || t === 'Controlled Practice';
    });

    if (stages.length === 0) {
      audits.push({
        id: 'flow',
        step: 'stages',
        status: 'fail',
        title: '3. Stage Sequence',
        msg: 'Add stages to build your lesson flow.',
        target: 'secStages'
      });
    } else if (taskIdx >= 0 && (prepIdx === -1 || prepIdx > taskIdx)) {
      score += 7;
      audits.push({
        id: 'flow',
        step: 'stages',
        status: 'warn',
        title: '3. Missing Pre-Task / Scaffolding',
        msg: 'A Task or Freer Practice appears before Presentation, Controlled Practice, or Pre-Task.',
        target: 'secStages'
      });
    } else if (!hasWarmOrLead) {
      score += 10;
      audits.push({
        id: 'flow',
        step: 'stages',
        status: 'warn',
        title: '3. Activate Schemata',
        msg: 'Add a short Warmer or Lead-in at the start to wake students up.',
        target: 'secStages'
      });
    } else {
      score += 15;
      audits.push({
        id: 'flow',
        step: 'stages',
        status: 'pass',
        title: '3. Logical ESL Flow',
        msg: 'Smooth gradual release from activation -> modeling -> student task.',
        target: 'secStages'
      });
    }

    // 4. Student-Centered Balance (TTT vs STT) (15 pts)
    var sttPct = talk.sttPct;
    if (sttPct >= 50) {
      score += 15;
      audits.push({
        id: 'talk',
        step: 'stages',
        status: 'pass',
        title: '4. Student-Centered (STT ' + sttPct + '%)',
        msg: 'Healthy student talking & active practice balance!',
        target: 'secStages'
      });
    } else if (sttPct >= 35) {
      score += 9;
      audits.push({
        id: 'talk',
        step: 'stages',
        status: 'warn',
        title: '4. High Teacher Talk (TTT ' + (100 - sttPct) + '%)',
        msg: 'Shift more minutes to S-S pair work or Individual student practice.',
        target: 'secStages'
      });
    } else {
      score += 4;
      audits.push({
        id: 'talk',
        step: 'stages',
        status: 'fail',
        title: '4. Teacher-Dominated (STT ' + sttPct + '%)',
        msg: 'Aim for at least 50% STT so learners actively use the language.',
        target: 'secStages'
      });
    }

    // 5. Time Budget Accuracy (10 pts)
    if (stats.left === 0 && stats.planned > 0) {
      score += 10;
      audits.push({
        id: 'time',
        step: 'stages',
        status: 'pass',
        title: '5. Time Budget Exact',
        msg: 'All ' + stats.req + ' minutes are planned cleanly.',
        target: 'secTimeBar'
      });
    } else if (stats.left < 0) {
      score += 3;
      audits.push({
        id: 'time',
        step: 'stages',
        status: 'fail',
        title: '5. Overtime (' + stats.left + 'm)',
        msg: 'Over budget by ' + Math.abs(stats.left) + ' min(s). Click Auto-Fit Time or trim a stage.',
        target: 'secTimeBar'
      });
    } else if (stats.left > 5) {
      score += 5;
      audits.push({
        id: 'time',
        step: 'stages',
        status: 'warn',
        title: '5. ' + stats.left + 'm Unallocated',
        msg: 'Use Auto-Fit Time or expand Practice/Task to fill your class.',
        target: 'secTimeBar'
      });
    } else {
      score += 8;
      audits.push({
        id: 'time',
        step: 'stages',
        status: 'pass',
        title: '5. Time Budget Close',
        msg: 'Within ' + stats.left + ' min(s) of target duration.',
        target: 'secTimeBar'
      });
    }

    // 6. Class Ending / Closure Check (10 pts)
    var lastType = types[types.length - 1] || '';
    var validEndings = ['Consolidation', 'Post-Task', 'Feedback / Error Correction', 'Closing Routine'];
    if (validEndings.indexOf(lastType) >= 0) {
      score += 10;
      audits.push({
        id: 'closure',
        step: 'closure',
        status: 'pass',
        title: '6. Intentional Class Ending',
        msg: 'Ends cleanly with "' + lastType + '" instead of stopping abruptly.',
        target: 'secClosure'
      });
    } else {
      audits.push({
        id: 'closure',
        step: 'closure',
        status: 'fail',
        title: '6. Abrupt Class Ending',
        msg: 'Ends on "' + (lastType || 'nothing') + '". Use a Closure Strategy to add Consolidation or Closing Routine.',
        target: 'secClosure'
      });
    }

    // 7. Anticipated Problems & CCQs/ICQs (10 pts)
    var hasChallenges = Boolean(plan.challenges && plan.challenges.trim().length >= 5);
    var hasCCQs = Boolean(plan.ccqs && plan.ccqs.trim().length >= 5);
    if (hasChallenges && hasCCQs) {
      score += 10;
      audits.push({
        id: 'ccq',
        step: 'language',
        status: 'pass',
        title: '7. Challenges & CCQs/ICQs Ready',
        msg: 'Anticipated hurdles and checking questions are prepared.',
        target: 'secLang'
      });
    } else if (hasChallenges || hasCCQs) {
      score += 6;
      audits.push({
        id: 'ccq',
        step: 'language',
        status: 'warn',
        title: '7. Add ' + (hasChallenges ? 'CCQs / ICQs' : 'Student Challenges'),
        msg: hasChallenges
          ? 'Add 1-2 short CCQs/ICQs in Step 2 so instructions stay crystal clear.'
          : 'Note anticipated learner difficulties & solutions in Step 2.',
        target: 'secLang'
      });
    } else {
      audits.push({
        id: 'ccq',
        step: 'language',
        status: 'fail',
        title: '7. Missing Challenges & CCQs',
        msg: 'Fill Anticipated Challenges and CCQs/ICQs in Step 2 to anticipate confusion.',
        target: 'secLang'
      });
    }

    // 8. Materials Readiness (10 pts)
    if (mats.length > 0) {
      score += 10;
      audits.push({
        id: 'mats',
        step: 'language',
        status: 'pass',
        title: '8. Materials Captured',
        msg: mats.length + ' material(s) auto-synced to your Prep Checklist.',
        target: 'secLang'
      });
    } else {
      score += 5;
      audits.push({
        id: 'mats',
        step: 'language',
        status: 'warn',
        title: '8. No Materials Listed',
        msg: 'Wrap items in [brackets] inside procedures or add props in Step 2 to build your prep list.',
        target: 'secLang'
      });
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    var label = score >= 85 ? 'Binder Ready!' : score >= 60 ? 'Getting Strong' : 'Needs Polish';
    var tone = score >= 85 ? 'lp-solid-green' : score >= 60 ? 'lp-solid-orange' : 'lp-solid-pink';

    return {
      score: score,
      label: label,
      tone: tone,
      audits: audits
    };
  }

  function getSuggestedNextStages(plan) {
    var stages = (plan && Array.isArray(plan.stages)) ? plan.stages : [];
    if (!stages.length) {
      return [
        { type: 'Opening Routine', timing: 5, interactions: ['T-C'], hint: 'Welcome, rules & check-in' },
        { type: 'Warmer', timing: 5, interactions: ['S-S'], hint: 'Energize & recycle prior words' },
        { type: 'Lead-in', timing: 5, interactions: ['T-S'], hint: 'Spark interest in the topic' }
      ];
    }

    var lastType = stages[stages.length - 1].type || '';
    if (lastType === 'Opening Routine') {
      return [
        { type: 'Warmer', timing: 5, interactions: ['S-S'], hint: 'Quick vocab activation' },
        { type: 'Lead-in', timing: 5, interactions: ['T-S'], hint: 'Introduce today\'s context' },
        { type: 'Language Presentation', timing: 10, interactions: ['T-S'], hint: 'Model target structure' }
      ];
    }
    if (lastType === 'Warmer' || lastType === 'Lead-in') {
      return [
        { type: 'Language Presentation', timing: 10, interactions: ['T-S'], hint: 'Explicit modeling + CCQs' },
        { type: 'Pre-Task', timing: 8, interactions: ['T-S', 'S-S'], hint: 'Show model & check ICQs' },
        { type: 'Controlled Practice', timing: 10, interactions: ['Individual'], hint: 'Accuracy focus' }
      ];
    }
    if (lastType === 'Language Presentation' || lastType === 'Pre-Task') {
      return [
        { type: 'Controlled Practice', timing: 10, interactions: ['Individual'], hint: 'Structured accuracy drill' },
        { type: 'Task', timing: 15, interactions: ['S-S'], hint: 'Communicative student task' },
        { type: 'Freer Practice', timing: 12, interactions: ['S-S'], hint: 'Fluency practice in pairs' }
      ];
    }
    if (lastType === 'Controlled Practice') {
      return [
        { type: 'Freer Practice', timing: 12, interactions: ['S-S'], hint: 'Personalized speaking/writing' },
        { type: 'Task', timing: 15, interactions: ['S-S'], hint: 'Group/pair production' },
        { type: 'Consolidation', timing: 8, interactions: ['S-S'], hint: 'Quick recall check' }
      ];
    }
    if (lastType === 'Task' || lastType === 'Freer Practice') {
      return [
        { type: 'Post-Task', timing: 10, interactions: ['S-C'], hint: 'Present & share outcomes' },
        { type: 'Feedback / Error Correction', timing: 5, interactions: ['T-C'], hint: 'Praise & refine language' },
        { type: 'Consolidation', timing: 8, interactions: ['S-S'], hint: 'Verify SWBAT aim' },
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], hint: 'Wrap up cleanly' }
      ];
    }
    if (lastType === 'Post-Task' || lastType === 'Feedback / Error Correction') {
      return [
        { type: 'Consolidation', timing: 8, interactions: ['S-S'], hint: 'Exit check / recall game' },
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], hint: 'Homework, stickers & line up' }
      ];
    }
    if (lastType === 'Consolidation') {
      return [
        { type: 'Closing Routine', timing: 5, interactions: ['T-C'], hint: 'Calm dismissal & stickers' },
        { type: 'Feedback / Error Correction', timing: 5, interactions: ['T-C'], hint: 'Quick final praise/fix' }
      ];
    }
    return [
      { type: 'Task', timing: 15, interactions: ['S-S'], hint: 'Main student-centered task' },
      { type: 'Consolidation', timing: 8, interactions: ['S-S'], hint: 'Verify SWBAT aim' },
      { type: 'Closing Routine', timing: 5, interactions: ['T-C'], hint: 'Wrap up & dismiss' }
    ];
  }

  function getTopStepTip(coachResult, step) {
    if (!coachResult || !Array.isArray(coachResult.audits)) return null;
    var stepItems = coachResult.audits.filter(function (a) {
      return a.step === step && a.status !== 'pass';
    });
    if (!stepItems.length) return null;
    var failItem = stepItems.find(function (a) { return a.status === 'fail'; });
    return failItem || stepItems[0];
  }

  global.LPCoach = {
    detectVagueVerbs: detectVagueVerbs,
    computeClockTimes: computeClockTimes,
    computeTimeStats: computeTimeStats,
    computeTalkBalance: computeTalkBalance,
    extractBrackets: extractBrackets,
    getAggregatedMaterials: getAggregatedMaterials,
    autoFitStageTimings: autoFitStageTimings,
    runPedagogyAudit: runPedagogyAudit,
    getSuggestedNextStages: getSuggestedNextStages,
    getTopStepTip: getTopStepTip
  };
})(typeof window !== 'undefined' ? window : globalThis);
