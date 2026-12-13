/* ============================================================================
   LESSON PLANNER PRO — Course Sequence Binder, Markdown & Print Renderer
   ============================================================================ */
(function (global) {
  'use strict';

  function esc(str) {
    return global.LPData ? global.LPData.esc(str) : String(str == null ? '' : str);
  }

  function getUniqueClassCodes(savedLessons) {
    var set = {};
    (savedLessons || []).forEach(function (l) {
      var code = String(l.classCode || '').trim();
      if (code) set[code] = true;
    });
    return Object.keys(set).sort();
  }

  function filterSavedLessons(savedLessons, filters) {
    var query = String((filters && filters.search) || '').trim().toLowerCase();
    var classFilter = String((filters && filters.classCode) || '').trim();

    return (savedLessons || []).filter(function (l) {
      if (classFilter && String(l.classCode || '').trim() !== classFilter) {
        return false;
      }
      if (!query) return true;
      var haystack = [
        l.title,
        l.classCode,
        l.teacher,
        l.lessonNo,
        l.cefr,
        l.methodology,
        l.tl && l.tl.vocab,
        l.tl && l.tl.grammar
      ].filter(Boolean).join(' ').toLowerCase();
      return haystack.indexOf(query) >= 0;
    });
  }

  function renderSavedList(savedLessons, activePlanId, filters) {
    var blooms = (global.LPData && global.LPData.BLOOMS) || [];
    var filtered = filterSavedLessons(savedLessons, filters);
    if (filtered.length === 0) {
      return '<div style="text-align:center; padding:1.75rem; color:var(--lp-muted); font-size:0.84rem; border:2px dashed var(--lp-border); border-radius:1rem;">No matching saved lessons found.</div>';
    }

    return filtered.map(function (l) {
      var b = blooms.find(function (x) { return x.level === (l.aim && l.aim.bloomLevel); });
      var totalMins = Array.isArray(l.stages)
        ? l.stages.reduce(function (a, s) { return a + (parseInt(s.timing, 10) || 0); }, 0)
        : 0;
      var isCurrent = activePlanId && l.id === activePlanId;

      return '<div class="lp-card-sm" style="padding:0.75rem 0.9rem; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.65rem;">' +
        '<div class="min-w-0" style="flex:1; min-width:220px;">' +
          '<div style="display:flex; flex-wrap:wrap; gap:0.35rem; align-items:center;">' +
            '<strong style="font-size:0.88rem;">' + esc(l.title || 'Untitled') + '</strong>' +
            (isCurrent ? '<span class="lp-badge lp-solid-green">Editing</span>' : '') +
            '<span class="lp-badge lp-solid-blue">' + esc(l.classCode || l.methodology || 'ESL') + '</span>' +
            (l.cefr ? '<span class="lp-badge">' + esc(l.cefr) + '</span>' : '') +
            (b ? '<span class="lp-badge lp-solid-orange">L' + b.level + ' ' + esc(b.name) + '</span>' : '') +
            '<span class="lp-badge">' + (Array.isArray(l.stages) ? l.stages.length : 0) + ' stages • ' + totalMins + 'm</span>' +
          '</div>' +
          '<div style="font-size:0.75rem; color:var(--lp-muted); margin-top:4px;">' +
            esc((l.aim && l.aim.starter) || 'SWBAT') + ' ' + esc((l.aim && l.aim.verb) || '') + ' ' + esc((l.aim && l.aim.goal) || '') +
          '</div>' +
        '</div>' +
        '<div style="display:flex; flex-wrap:wrap; gap:0.38rem;">' +
          '<button type="button" data-saved-action="link" data-lesson-id="' + esc(l.id) + '" class="lp-btn lp-btn-xs lp-solid-blue">' +
            '<i data-lucide="link" class="w-3 h-3"></i><span>Link as Prev</span>' +
          '</button>' +
          '<button type="button" data-saved-action="duplicate" data-lesson-id="' + esc(l.id) + '" class="lp-btn lp-btn-xs">' +
            '<i data-lucide="copy" class="w-3 h-3"></i><span>Duplicate</span>' +
          '</button>' +
          '<button type="button" data-saved-action="open" data-lesson-id="' + esc(l.id) + '" class="lp-btn lp-btn-xs lp-solid-green">Open</button>' +
          '<button type="button" data-saved-action="delete" data-lesson-id="' + esc(l.id) + '" class="lp-btn lp-btn-xs lp-solid-pink">Delete</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderLessonBinderHTML(lesson) {
    var coach = global.LPCoach;
    var times = coach ? coach.computeClockTimes(lesson) : [];
    var stats = coach ? coach.computeTimeStats(lesson) : { planned: 0, req: 80, left: 0 };
    var mats = coach ? coach.getAggregatedMaterials(lesson) : [];
    var stages = Array.isArray(lesson.stages) ? lesson.stages : [];
    var showcaseCount = stages.filter(function (s) { return s.showcase; }).length;
    var refl = lesson.reflection || {};

    return '<div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid #18181b; padding-bottom:8px; margin-bottom:12px;">' +
      '<div>' +
        '<div style="font-size:11px; font-weight:800; text-transform:uppercase;">Course Binder Lesson Plan</div>' +
        '<h2 style="font-size:20px; color:#18181b;">' + esc(lesson.title || 'Untitled Lesson') + '</h2>' +
      '</div>' +
      '<div style="font-size:11.5px; font-weight:700; text-align:right;">' +
        esc(lesson.methodology || 'ESA') + ' | CEFR ' + esc(lesson.cefr || 'A2') + ' | Start: ' + esc(lesson.startTime || '18:00') +
      '</div>' +
    '</div>' +
    '<table class="binder-table">' +
      '<tr>' +
        '<th>Teacher(s)</th><td>' + esc(lesson.teacher || '-') + '</td>' +
        '<th>PA / Co-Teacher</th><td>' + esc(lesson.pa || '-') + '</td>' +
        '<th>Class Code</th><td>' + esc(lesson.classCode || '-') + '</td>' +
        '<th>Classroom</th><td>' + esc(lesson.classroom || '-') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<th>No. of Students</th><td>' + esc(lesson.numStudents || '-') + ' (' + esc(lesson.ageGroup || '') + ')</td>' +
        '<th>Date</th><td>' + esc(lesson.date || '-') + '</td>' +
        '<th>Lesson No.</th><td>' + esc(lesson.lessonNo || '-') + '</td>' +
        '<th>Time Summary</th><td>Req: ' + stats.req + 'm | Plan: ' + stats.planned + 'm | Left: ' + stats.left + 'm</td>' +
      '</tr>' +
      '<tr>' +
        '<th>Lesson Aim(s)</th>' +
        '<td colspan="7">' +
          '<strong>' + esc((lesson.aim && lesson.aim.starter) || 'SWBAT') + ' ' + esc((lesson.aim && lesson.aim.verb) || '') + ' ' + esc((lesson.aim && lesson.aim.goal) || '') + '</strong>' +
          ((lesson.aim && lesson.aim.secondary) ? '<div style="margin-top:3px; font-size:11px;"><strong>Secondary Aim:</strong> ' + esc(lesson.aim.secondary) + '</div>' : '') +
        '</td>' +
      '</tr>' +
      '<tr>' +
        '<th>Target Language</th>' +
        '<td colspan="7">' +
          '<strong>Vocab:</strong> ' + esc((lesson.tl && lesson.tl.vocab) || '-') + ' &nbsp;|&nbsp; ' +
          '<strong>Grammar:</strong> ' + esc((lesson.tl && lesson.tl.grammar) || '-') + ' &nbsp;|&nbsp; ' +
          '<strong>Speaking/Phonics:</strong> ' + esc((lesson.tl && lesson.tl.speaking) || '-') +
        '</td>' +
      '</tr>' +
      '<tr>' +
        '<th>Materials Needed</th>' +
        '<td colspan="3">' + (mats.length ? mats.map(function (m) { return esc(m.name); }).join('; ') : '-') + '</td>' +
        '<th>Challenges &amp; CCQs</th>' +
        '<td colspan="3">' +
          '<div>' + esc(lesson.challenges || '-') + '</div>' +
          (lesson.ccqs ? '<div style="margin-top:3px;"><strong>CCQs/ICQs:</strong> ' + esc(lesson.ccqs) + '</div>' : '') +
        '</td>' +
      '</tr>' +
    '</table>' +
    '<div style="font-size:11.5px; font-weight:700; margin-bottom:6px;">' +
      'No. of Stages: ' + stages.length + ' &nbsp;|&nbsp; Showcase Stages: ' + showcaseCount +
    '</div>' +
    '<table class="binder-table">' +
      '<thead>' +
        '<tr>' +
          '<th style="width:38px;">No.</th>' +
          '<th style="width:92px;">Time</th>' +
          '<th style="width:46px;">Mins</th>' +
          '<th style="width:125px;">Stage</th>' +
          '<th style="width:82px;">Interaction</th>' +
          '<th>Procedure / Activity</th>' +
          '<th style="width:62px; text-align:center;">Showcase</th>' +
        '</tr>' +
      '</thead>' +
      '<tbody>' +
        stages.map(function (st, idx) {
          var t = times[idx] || { start: '--:--', end: '--:--' };
          return '<tr>' +
            '<td>' + (idx + 1) + '</td>' +
            '<td><strong>' + esc(t.start) + '</strong><br><span style="font-size:10px; color:#52525b;">to ' + esc(t.end) + '</span></td>' +
            '<td>' + (parseInt(st.timing, 10) || 0) + 'm</td>' +
            '<td><strong>' + esc(st.type) + '</strong>' + (st.stageAim ? '<div style="font-size:10px; color:#52525b; margin-top:2px;">Aim: ' + esc(st.stageAim) + '</div>' : '') + '</td>' +
            '<td>' + esc((st.interactions || []).join(', ')) + '</td>' +
            '<td style="white-space:pre-line;">' + esc(st.procedure || '') + '</td>' +
            '<td style="text-align:center; font-weight:700;">' + (st.showcase ? 'YES' : 'NO') + '</td>' +
          '</tr>';
        }).join('') +
      '</tbody>' +
    '</table>' +
    ((refl.wentWell || refl.nextClassNotes)
      ? '<table class="binder-table"><tr><th style="width:150px;">What Went Well</th><td>' + esc(refl.wentWell || '-') + '</td><th style="width:150px;">Next Class Notes</th><td>' + esc(refl.nextClassNotes || '-') + '</td></tr></table>'
      : '');
  }

  function renderPrintPreview(currentPlan, savedLessons, mode, selectedIds) {
    if (mode === 'binder') {
      var chosen = (savedLessons || []).filter(function (l) {
        return Array.isArray(selectedIds) && selectedIds.indexOf(l.id) >= 0;
      });
      if (!chosen.length) {
        return '<div style="text-align:center; padding:2rem; color:#52525b; font-weight:700;">Select at least one saved lesson above to build your Multi-Lesson Course Binder.</div>';
      }
      return chosen.map(function (lesson, idx) {
        var wrapStart = idx > 0 ? '<div class="binder-page-break">' : '<div>';
        return wrapStart + renderLessonBinderHTML(lesson) + '</div>';
      }).join('');
    }
    return renderLessonBinderHTML(currentPlan);
  }

  function planToMarkdown(lesson) {
    var coach = global.LPCoach;
    var times = coach ? coach.computeClockTimes(lesson) : [];
    var stats = coach ? coach.computeTimeStats(lesson) : { planned: 0, req: 80, left: 0 };
    var mats = coach ? coach.getAggregatedMaterials(lesson) : [];
    var stages = Array.isArray(lesson.stages) ? lesson.stages : [];
    var lines = [];

    lines.push('# ' + (lesson.title || 'Untitled ESL Lesson'));
    lines.push('');
    lines.push('- **Teacher(s):** ' + (lesson.teacher || '-') + ' | **PA:** ' + (lesson.pa || '-'));
    lines.push('- **Class:** ' + (lesson.classCode || '-') + ' (' + (lesson.classroom || '-') + ') | **Students:** ' + (lesson.numStudents || '-') + ' (' + (lesson.ageGroup || '') + ')');
    lines.push('- **CEFR:** ' + (lesson.cefr || 'A2') + ' | **Methodology:** ' + (lesson.methodology || 'ESA') + ' | **Lesson No.:** ' + (lesson.lessonNo || '-'));
    lines.push('- **Date & Time:** ' + (lesson.date || '-') + ' @ ' + (lesson.startTime || '18:00') + ' (' + stats.planned + 'm / ' + stats.req + 'm)');
    lines.push('');
    lines.push('## Lesson Aim');
    lines.push('**' + ((lesson.aim && lesson.aim.starter) || 'SWBAT') + ' ' + ((lesson.aim && lesson.aim.verb) || '') + ' ' + ((lesson.aim && lesson.aim.goal) || '') + '**');
    if (lesson.aim && lesson.aim.secondary) {
      lines.push('- *Secondary Aim:* ' + lesson.aim.secondary);
    }
    lines.push('');
    lines.push('## Target Language & Checking');
    lines.push('- **Vocabulary:** ' + ((lesson.tl && lesson.tl.vocab) || '-'));
    lines.push('- **Grammar:** ' + ((lesson.tl && lesson.tl.grammar) || '-'));
    lines.push('- **Speaking / Phonics:** ' + ((lesson.tl && lesson.tl.speaking) || '-'));
    lines.push('- **Anticipated Challenges:** ' + (lesson.challenges || '-'));
    lines.push('- **CCQs / ICQs:** ' + (lesson.ccqs || '-'));
    lines.push('');
    lines.push('## Materials Prep Checklist');
    if (mats.length) {
      mats.forEach(function (m) {
        lines.push('- [ ] ' + m.name + ' (' + Array.from(m.sources).join(', ') + ')');
      });
    } else {
      lines.push('- None listed');
    }
    lines.push('');
    lines.push('## Lesson Stages');
    lines.push('| # | Clock | Mins | Stage | Interaction | Procedure | Showcase |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');
    stages.forEach(function (st, idx) {
      var t = times[idx] || { start: '--:--', end: '--:--' };
      var cleanProc = String(st.procedure || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      lines.push('| ' + (idx + 1) + ' | ' + t.start + '-' + t.end + ' | ' + (parseInt(st.timing, 10) || 0) + 'm | ' + st.type + ' | ' + (st.interactions || []).join(', ') + ' | ' + cleanProc + ' | ' + (st.showcase ? 'YES' : 'NO') + ' |');
    });

    if (lesson.reflection && (lesson.reflection.wentWell || lesson.reflection.nextClassNotes)) {
      lines.push('');
      lines.push('## Post-Lesson Reflection');
      lines.push('- **What Went Well:** ' + (lesson.reflection.wentWell || '-'));
      lines.push('- **Next Class Notes:** ' + (lesson.reflection.nextClassNotes || '-'));
    }

    return lines.join('\n');
  }

  function materialsToChecklistText(mats) {
    if (!Array.isArray(mats) || !mats.length) return 'No materials required.';
    return mats.map(function (m) {
      return '- [ ] ' + m.name + ' (' + Array.from(m.sources).join(', ') + ')';
    }).join('\n');
  }

  function parseImportedJSON(rawText) {
    var parsed = JSON.parse(rawText);
    var list = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' ? [parsed] : null);
    if (!list) throw new Error('Expected a JSON array of lessons or a lesson object.');
    var normalize = global.LPData ? global.LPData.normalizePlan : function (x) { return x; };
    return list.map(function (item) {
      var normalized = normalize(item);
      if (!normalized.id) normalized.id = 'imported-' + Math.random().toString(36).slice(2, 9);
      return normalized;
    });
  }

  function mergeLessons(existing, imported) {
    var byId = new Map();
    (existing || []).forEach(function (item) {
      if (item && item.id) byId.set(item.id, item);
    });
    var added = 0;
    var updated = 0;
    (imported || []).forEach(function (item) {
      if (!item || !item.id) return;
      if (byId.has(item.id)) {
        updated++;
      } else {
        added++;
      }
      byId.set(item.id, item);
    });
    return {
      lessons: Array.from(byId.values()),
      added: added,
      updated: updated
    };
  }

  global.LPBinder = {
    getUniqueClassCodes: getUniqueClassCodes,
    filterSavedLessons: filterSavedLessons,
    renderSavedList: renderSavedList,
    renderLessonBinderHTML: renderLessonBinderHTML,
    renderPrintPreview: renderPrintPreview,
    planToMarkdown: planToMarkdown,
    materialsToChecklistText: materialsToChecklistText,
    parseImportedJSON: parseImportedJSON,
    mergeLessons: mergeLessons
  };
})(typeof window !== 'undefined' ? window : globalThis);
