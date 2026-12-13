/**
 * MY CLASS — Reflections, Skills Matrix, Comments & Report Generator
 */

const SKILL_CATEGORY_STYLES = {
  Classroom: { badge: 'bg-pink/15 text-pink-ink border-pink/30', icon: 'text-pink-ink', slider: 'accent-pink text-pink' },
  Social: { badge: 'bg-orange/15 text-orange-ink border-orange/30', icon: 'text-orange-ink', slider: 'accent-orange text-orange' },
  Academic: { badge: 'bg-blue/15 text-blue-ink border-blue/30', icon: 'text-blue-ink', slider: 'accent-blue text-blue' },
  Other: { badge: 'bg-surface-muted text-ink-muted border-line-muted', icon: 'text-ink-muted', slider: 'accent-blue text-blue' },
};

const ReflectionManager = {
  currentStep: 0,
  STEPS: ['description', 'feelings', 'evaluation', 'analysis', 'conclusion', 'action'],
  STEP_LABELS: ['Description', 'Feelings', 'Evaluation', 'Analysis', 'Conclusion', 'Action Plan'],
  STEP_STYLES: [
    { badge: 'bg-blue/15 text-blue-ink border-blue/30', label: 'text-blue-ink' },
    { badge: 'bg-pink/15 text-pink-ink border-pink/30', label: 'text-pink-ink' },
    { badge: 'bg-green/15 text-green-ink border-green/30', label: 'text-green-ink' },
    { badge: 'bg-orange/15 text-orange-ink border-orange/30', label: 'text-orange-ink' },
    { badge: 'bg-blue/15 text-blue-ink border-blue/30', label: 'text-blue-ink' },
    { badge: 'bg-pink/15 text-pink-ink border-pink/30', label: 'text-pink-ink' },
  ],
  editingId: null,
  editors: {},

  init() {
    this.STEPS.forEach(key => {
      const container = document.getElementById(`gibbs-${key}`);
      if (container && typeof Quill !== 'undefined') {
        this.editors[key] = new Quill(container, {
          theme: 'snow',
          placeholder: this.getPlaceholder(key),
          modules: {
            toolbar: [
              ['bold', 'italic', 'underline'],
              [{ list: 'ordered' }, { list: 'bullet' }],
              ['clean']
            ]
          }
        });
      }
    });
  },

  getPlaceholder(key) {
    const placeholders = {
      description: 'What happened? Describe the situation objectively...',
      feelings: 'What were you thinking and feeling?',
      evaluation: 'What was good and bad about the experience?',
      analysis: 'What sense can you make of the situation?',
      conclusion: 'What else could you have done?',
      action: 'If this arose again, what would you do?'
    };
    return placeholders[key] || 'Type here...';
  },

  sanitizeQuillHtml(html) {
    if (!html) return '';
    const str = String(html);
    if (!/<[a-z][\s\S]*>/i.test(str)) {
      return MyClassUtils.esc(str).replace(/\n/g, '<br>');
    }
    const ALLOWED_TAGS = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE', 'SPAN', 'DIV']);
    const DROP_TAGS = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'STYLE', 'LINK', 'META']);
    const tpl = document.createElement('template');
    tpl.innerHTML = str;

    const cleanNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) return;
      if (node.nodeType !== Node.ELEMENT_NODE) {
        node.remove();
        return;
      }
      const tag = node.tagName.toUpperCase();
      if (DROP_TAGS.has(tag)) {
        node.remove();
        return;
      }
      Array.from(node.childNodes).forEach(cleanNode);
      if (!ALLOWED_TAGS.has(tag)) {
        const frag = document.createDocumentFragment();
        while (node.firstChild) frag.appendChild(node.firstChild);
        node.replaceWith(frag);
        return;
      }
      Array.from(node.attributes).forEach(attr => {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || (name === 'href' && /^\s*(javascript|data):/i.test(attr.value))) {
          node.removeAttribute(attr.name);
        } else if (name !== 'class') {
          node.removeAttribute(attr.name);
        }
      });
    };

    Array.from(tpl.content.childNodes).forEach(cleanNode);
    return tpl.innerHTML;
  },

  render() {
    const list = document.getElementById('reflectionList');
    const empty = document.getElementById('noReflectionsState');
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!list || !empty) return;

    if (!list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-ref-edit]');
        if (editBtn) {
          this.edit(editBtn.getAttribute('data-ref-edit'));
          return;
        }
        const delBtn = e.target.closest('[data-ref-delete]');
        if (delBtn) {
          this.delete(delBtn.getAttribute('data-ref-delete'));
        }
      });
    }

    if (!classData || classData.reflections.length === 0) {
      list.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    list.innerHTML = [...classData.reflections]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map(r => {
        const stages = this.STEPS.map((key, i) => {
          const val = r[key] || r.gibbs?.[key] || '';
          if (!val) return '';
          const style = this.STEP_STYLES[i];
          return `
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <span class="w-5 h-5 rounded-md border flex items-center justify-center text-[9px] font-black ${style.badge}">${i + 1}</span>
                <span class="text-[10px] font-black uppercase tracking-widest ${style.label}">${this.STEP_LABELS[i]}</span>
              </div>
              <div class="font-body font-semibold text-xs text-ink-muted leading-relaxed pl-7 space-y-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5">${this.sanitizeQuillHtml(val)}</div>
            </div>
          `;
        }).filter(Boolean).join('');

        const legacyText = (!stages && r.text)
          ? `<p class="font-body font-semibold text-xs text-ink-muted whitespace-pre-wrap leading-relaxed">${MyClassUtils.esc(r.text)}</p>`
          : '';

        const d = MyClassUtils.parseDate(r.date);
        const dateLabel = d ? d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : (r.date || '');

        return `
        <div class="ms-panel p-6 relative hover:-translate-y-1 transition-transform">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-3 flex-wrap">
              <span class="px-3 py-1 bg-orange/15 text-orange-ink border border-orange/30 rounded-lg font-black text-[10px] uppercase tracking-widest">Gibbs' Cycle</span>
              <span class="font-mono text-xs font-bold text-ink-muted">${MyClassUtils.esc(dateLabel)}</span>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" data-ref-edit="${MyClassUtils.escAttr(r.id)}" class="p-1.5 rounded-lg text-ink-muted hover:text-blue-ink hover:bg-surface-muted transition-colors" title="Edit reflection" aria-label="Edit reflection">
                <i data-lucide="edit-3" class="w-4 h-4"></i>
              </button>
              <button type="button" data-ref-delete="${MyClassUtils.escAttr(r.id)}" class="p-1.5 rounded-lg text-ink-muted hover:text-pink-ink hover:bg-surface-muted transition-colors" title="Delete reflection" aria-label="Delete reflection">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
          ${stages ? `<div class="space-y-3">${stages}</div>` : legacyText}
        </div>
      `;
      }).join('');

    if (window.lucide) lucide.createIcons({ root: list });
  },

  openNew() {
    this.editingId = null;
    const today = MyClassUtils.getDay(new Date());
    document.getElementById('reflectionDateInput').value = today;
    this.STEPS.forEach(key => {
      if (this.editors[key]) this.editors[key].root.innerHTML = '';
    });
    this.goToStep(0);
    ModalManager.open('reflectionModal');
  },

  openForSession(date) {
    this.editingId = null;
    document.getElementById('reflectionDateInput').value = date;
    this.STEPS.forEach(key => {
      if (this.editors[key]) this.editors[key].root.innerHTML = '';
    });
    this.goToStep(0);
    ModalManager.open('reflectionModal');
  },

  edit(id) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const r = classData.reflections.find(ref => ref.id === id);
    if (!r) return;
    this.editingId = id;
    document.getElementById('reflectionDateInput').value = r.date;
    this.STEPS.forEach(key => {
      if (this.editors[key]) {
        const val = r[key] || r.gibbs?.[key] || '';
        this.editors[key].root.innerHTML = this.sanitizeQuillHtml(val);
      }
    });
    this.goToStep(0);
    ModalManager.open('reflectionModal');
  },

  goToStep(step) {
    this.currentStep = step;
    for (let i = 0; i < 6; i++) {
      document.getElementById(`gibbs-step-${i}`).classList.toggle('hidden', i !== step);
    }
    document.querySelectorAll('.gibbs-step-btn').forEach(btn => {
      const s = parseInt(btn.dataset.step, 10);
      btn.classList.remove('active', 'completed');
      if (s === step) btn.classList.add('active');
      else if (s < step) {
        const key = this.STEPS[s];
        const val = this.editors[key] ? this.editors[key].getText().trim() : '';
        if (val) btn.classList.add('completed');
      }
    });
    document.getElementById('gibbsPrevBtn').classList.toggle('hidden', step === 0);
    document.getElementById('gibbsNextBtn').classList.toggle('hidden', step === 5);
    document.getElementById('gibbsSaveBtn').classList.toggle('hidden', step !== 5);
  },

  nextStep() {
    if (this.currentStep < 5) this.goToStep(this.currentStep + 1);
  },

  prevStep() {
    if (this.currentStep > 0) this.goToStep(this.currentStep - 1);
  },

  save() {
    const date = document.getElementById('reflectionDateInput').value;
    if (!date) { UI.showToast('Please set a session date', 'error'); return; }

    const data = {};
    let hasContent = false;
    this.STEPS.forEach(key => {
      const html = this.editors[key] ? this.editors[key].root.innerHTML.trim() : '';
      const text = this.editors[key] ? this.editors[key].getText().trim() : '';

      if (text) {
        data[key] = html;
        hasContent = true;
      } else {
        data[key] = '';
      }
    });

    if (!hasContent) { UI.showToast('Please fill in at least one stage', 'error'); return; }

    const classData = ClassManager.data.classes[ClassManager.activeClass];

    if (this.editingId) {
      const existing = classData.reflections.find(r => r.id === this.editingId);
      if (existing) {
        existing.date = date;
        this.STEPS.forEach(key => { existing[key] = data[key]; });
      }
    } else {
      classData.reflections.push({
        id: crypto.randomUUID(),
        date,
        ...data,
        createdAt: new Date().toISOString()
      });
    }

    ClassManager.saveData();
    ModalManager.closeAll();
    this.render();
    ClassManager.updateUI();
    UI.showToast(this.editingId ? 'Reflection updated!' : 'Reflection saved!', 'success');
    this.editingId = null;
  },

  async delete(id) {
    const confirmed = await showConfirmModal('Are you sure you want to delete this reflection?', {
      title: 'Delete Reflection?',
      confirmText: 'Delete',
      cancelText: 'Keep',
      icon: 'trash-2',
      iconColor: 'pink'
    });
    if (!confirmed) return;

    const classData = ClassManager.data.classes[ClassManager.activeClass];
    classData.reflections = classData.reflections.filter(r => r.id !== id);

    ClassManager.saveData();
    this.render();
    ClassManager.updateUI();
    UI.showToast('Reflection deleted', 'info');
  }
};


const SkillsManager = {
  selectedStudentId: null,

  bindContentEvents(content) {
    if (!content || content.dataset.bound) return;
    content.dataset.bound = '1';

    content.addEventListener('click', (e) => {
      const stuBtn = e.target.closest('[data-skills-student]');
      if (stuBtn) {
        this.selectStudent(stuBtn.getAttribute('data-skills-student'));
        return;
      }
      const snapBtn = e.target.closest('[data-skills-snapshot]');
      if (snapBtn) {
        this.openSnapshot(snapBtn.getAttribute('data-skills-snapshot'));
      }
    });

    content.addEventListener('input', (e) => {
      const slider = e.target.closest('[data-skill-student][data-skill-id]');
      if (slider) {
        this.onSliderChange(
          slider.getAttribute('data-skill-student'),
          slider.getAttribute('data-skill-id'),
          slider.value
        );
      }
    });
  },

  render() {
    const content = document.getElementById('skillsContent');
    const empty = document.getElementById('noSkillsState');
    const classData = ClassManager.data.classes[ClassManager.activeClass];

    if (!classData || !content || !empty) return;
    this.bindContentEvents(content);

    this.ensureCoreSkills(classData);

    if (!classData.skills) classData.skills = [];
    if (!classData.studentSkills) classData.studentSkills = {};
    if (!classData.skillSnapshots) classData.skillSnapshots = {};

    if (classData.skills.length === 0) {
      content.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    const skills = classData.skills;
    const snapshots = classData.skillSnapshots;
    const students = classData.students || [];

    if (!this.selectedStudentId || !students.find(s => s.id === this.selectedStudentId)) {
      this.selectedStudentId = students.length > 0 ? students[0].id : null;
    }

    const categoryOrder = ['Classroom', 'Social', 'Academic', 'Other'];
    const categoryIcons = { Classroom: 'layout', Social: 'users', Academic: 'book-open', Other: 'shapes' };
    const skillsByCategory = {};
    skills.forEach(sk => {
      const cat = sk.category || 'Other';
      if (!skillsByCategory[cat]) skillsByCategory[cat] = [];
      skillsByCategory[cat].push(sk);
    });

    const studentPillsHTML = students.map(s => {
      const isActive = s.id === this.selectedStudentId;
      const hasScores = classData.studentSkills[s.id] && Object.values(classData.studentSkills[s.id]).some(v => v > 0);
      const snapCount = (snapshots[s.id] || []).length;
      return `
        <button type="button" data-skills-student="${MyClassUtils.escAttr(s.id)}"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200
          ${isActive
            ? 'bg-blue text-on-blue border-2 border-line shadow-neo-sm scale-105'
            : 'bg-surface-muted text-ink-muted border-2 border-line-muted hover:border-line hover:text-ink hover:scale-[1.02]'}">
          ${hasScores ? `<span class="w-1.5 h-1.5 rounded-full ${isActive ? 'bg-on-blue' : 'bg-green'} flex-shrink-0"></span>` : ''}
          <span class="truncate max-w-[90px]">${MyClassUtils.esc(s.nick || s.name)}</span>
          ${snapCount > 0 ? `<span class="font-mono text-[9px] px-1 rounded ${isActive ? 'bg-card/20 text-on-blue' : 'bg-card border border-line-muted text-ink'}">${snapCount}</span>` : ''}
        </button>
      `;
    }).join('');

    let sliderPanelHTML = '';
    const selectedStudent = students.find(s => s.id === this.selectedStudentId);

    if (selectedStudent) {
      const studentSkills = classData.studentSkills[selectedStudent.id] || {};
      const snapCount = (snapshots[selectedStudent.id] || []).length;

      let total = 0;
      let count = 0;
      skills.forEach(sk => {
        total += (studentSkills[sk.id] || 0);
        count++;
      });
      const avg = count > 0 ? Math.round(total / count) : 0;
      const avgColorClass = avg >= 70 ? 'text-green-ink' : avg >= 50 ? 'text-orange-ink' : 'text-pink-ink';

      const categoryBlocks = categoryOrder.filter(cat => skillsByCategory[cat]).map(cat => {
        const catSkills = skillsByCategory[cat];
        const catStyle = SKILL_CATEGORY_STYLES[cat] || SKILL_CATEGORY_STYLES.Other;
        const icon = categoryIcons[cat] || 'shapes';

        const slidersHTML = catSkills.map(sk => {
          const val = studentSkills[sk.id] || 0;
          return `
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label class="font-heading font-semibold text-ink text-[10px] flex items-center gap-1.5 uppercase tracking-tight">
                  ${MyClassUtils.esc(sk.name)}
                </label>
                <span id="sk-val-${MyClassUtils.escAttr(sk.id)}" class="font-mono text-xs font-bold border px-1.5 rounded-md ${catStyle.badge}">${val}</span>
              </div>
              <input type="range" min="0" max="100" value="${val}"
                data-skill-student="${MyClassUtils.escAttr(selectedStudent.id)}"
                data-skill-id="${MyClassUtils.escAttr(sk.id)}"
                class="kk-slider ${catStyle.slider}" />
            </div>
          `;
        }).join('');

        return `
          <div>
            <p class="text-[10px] font-black uppercase tracking-widest text-ink-muted mb-3 flex items-center gap-1.5">
              <i data-lucide="${icon}" class="w-3.5 h-3.5 ${catStyle.icon}"></i> ${MyClassUtils.esc(cat)}
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              ${slidersHTML}
            </div>
          </div>
        `;
      }).join('');

      sliderPanelHTML = `
        <div class="ms-panel p-5 space-y-5 animate-pop-in">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-blue/15 border-2 border-blue/30 flex items-center justify-center shrink-0">
                <i data-lucide="user" class="w-4 h-4 text-blue-ink"></i>
              </div>
              <div class="min-w-0">
                <h4 class="font-heading font-bold text-base text-ink leading-tight truncate">${MyClassUtils.esc(selectedStudent.nick || selectedStudent.name)}</h4>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="text-[10px] font-bold text-ink-muted uppercase">Average</span>
                  <span id="sk-avg-val" class="font-mono text-xs font-bold ${avgColorClass}">${avg}/100</span>
                </div>
              </div>
            </div>
            <button type="button" data-skills-snapshot="${MyClassUtils.escAttr(selectedStudent.id)}"
              class="btn-chunky inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-green/15 text-green-ink border-2 border-green/35 text-[10px] font-black uppercase hover:bg-green hover:text-on-green transition-all">
              <i data-lucide="camera" class="w-3.5 h-3.5"></i>
              Snapshot <span class="font-mono bg-card border border-line-muted text-ink px-1.5 rounded">${snapCount}</span>
            </button>
          </div>

          <div class="space-y-6">
            ${categoryBlocks}
          </div>
        </div>
      `;
    } else {
      sliderPanelHTML = `
        <div class="ms-panel p-8 text-center">
          <i data-lucide="user-x" class="w-10 h-10 text-ink-muted mx-auto mb-3"></i>
          <p class="font-heading font-bold text-sm text-ink-muted">No students in this class</p>
          <p class="text-xs text-ink-muted mt-1">Add students from the Students tab first.</p>
        </div>
      `;
    }

    content.innerHTML = `
      <div class="space-y-4">
        <div class="ms-panel p-4">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <i data-lucide="target" class="w-4 h-4 text-pink-ink"></i>
              <h4 class="font-heading font-bold text-sm uppercase tracking-tight text-ink">Skills Matrix</h4>
              <span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-lg bg-pink/15 text-pink-ink border border-pink/30">${skills.length} skills</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            ${studentPillsHTML}
          </div>
        </div>

        ${sliderPanelHTML}
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  },

  selectStudent(id) {
    this.selectedStudentId = id;
    this.render();
  },

  onSliderChange(studentId, skillId, value) {
    const numVal = parseInt(value, 10) || 0;
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData.studentSkills) classData.studentSkills = {};
    if (!classData.studentSkills[studentId]) classData.studentSkills[studentId] = {};
    classData.studentSkills[studentId][skillId] = numVal;

    const valLabel = document.getElementById(`sk-val-${skillId}`);
    if (valLabel) valLabel.textContent = numVal;

    let total = 0;
    let count = 0;
    classData.skills.forEach(sk => {
      total += (classData.studentSkills[studentId][sk.id] || 0);
      count++;
    });
    const avg = count > 0 ? Math.round(total / count) : 0;
    const avgLabel = document.getElementById('sk-avg-val');
    if (avgLabel) {
      avgLabel.textContent = `${avg}/100`;
      avgLabel.className = `font-mono text-xs font-bold ${avg >= 70 ? 'text-green-ink' : avg >= 50 ? 'text-orange-ink' : 'text-pink-ink'}`;
    }

    const student = classData.students.find(s => s.id === studentId);
    if (student) {
      if (!student.puScores) student.puScores = {};
      const skill = classData.skills.find(s => s.id === skillId);
      if (skill) {
        const REVERSE_MAP = {
          'Participation': 'participation', 'Listening': 'listening', 'Speaking': 'spoken',
          'Attendance': 'attendance', 'Social': 'social', 'Confidence': 'confidence',
          'Progress': 'progress', 'Grammar': 'grammar', 'Reading': 'reading',
          'Vocabulary': 'vocabulary', 'Writing': 'writing', 'Homework': 'homework',
          'Accuracy (Errors)': 'errors'
        };
        const puKey = REVERSE_MAP[skill.name];
        if (puKey) student.puScores[puKey] = numVal;
      }
    }

    ClassManager.saveData();
  },

  openAddSkill() {
    document.getElementById('skillNameInput').value = '';
    ModalManager.open('skillModal');
    setTimeout(() => document.getElementById('skillNameInput')?.focus(), 100);
  },

  saveSkill() {
    const name = document.getElementById('skillNameInput').value.trim();
    if (!name) return;

    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData.skills) classData.skills = [];

    classData.skills.push({
      id: crypto.randomUUID(),
      name,
      category: 'Other',
      createdAt: new Date().toISOString()
    });

    ClassManager.saveData();
    ModalManager.closeAll();
    this.render();
    UI.showToast('Skill added!', 'success');
  },

  async deleteSkill(skillId) {
    const confirmed = await showConfirmModal('Delete this skill? All student ratings and snapshot history will be lost.', {
      title: 'Delete Skill?',
      confirmText: 'Delete',
      cancelText: 'Keep',
      icon: 'trash-2',
      iconColor: 'pink'
    });
    if (!confirmed) return;
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    classData.skills = classData.skills.filter(s => s.id !== skillId);
    if (classData.studentSkills) {
      Object.keys(classData.studentSkills).forEach(sid => {
        delete classData.studentSkills[sid][skillId];
      });
    }
    if (classData.skillSnapshots) {
      Object.values(classData.skillSnapshots).forEach(snapList => {
        snapList.forEach(snap => delete snap.ratings[skillId]);
      });
    }
    ClassManager.saveData();
    this.render();
    UI.showToast('Skill removed', 'info');
  },

  syncFromCommentHelper(studentId, fields, labels) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData) return;
    if (!classData.skills) classData.skills = [];
    if (!classData.studentSkills) classData.studentSkills = {};

    const CATEGORY_MAP = {
      participation: 'Classroom', listening: 'Classroom', spoken: 'Classroom', attendance: 'Classroom',
      social: 'Social', confidence: 'Social',
      progress: 'Academic', grammar: 'Academic', reading: 'Academic', vocabulary: 'Academic', writing: 'Academic', homework: 'Academic', errors: 'Academic'
    };

    for (const [key, value] of Object.entries(fields)) {
      const skillName = labels[key];
      const category = CATEGORY_MAP[key] || 'Other';
      let skill = classData.skills.find(s => s.name === skillName);

      if (!skill) {
        skill = { id: crypto.randomUUID(), name: skillName, category, createdAt: new Date().toISOString() };
        classData.skills.push(skill);
      } else {
        skill.category = category;
      }

      if (!classData.studentSkills[studentId]) classData.studentSkills[studentId] = {};
      classData.studentSkills[studentId][skill.id] = parseInt(value, 10) || 0;
    }
  },

  setLevel(studentId, skillId, level) {
    level = Math.max(0, Math.min(100, level));
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!classData.studentSkills) classData.studentSkills = {};
    if (!classData.studentSkills[studentId]) classData.studentSkills[studentId] = {};
    classData.studentSkills[studentId][skillId] = level;
    ClassManager.saveData();
    this.render();
  },

  ensureCoreSkills(classData) {
    if (!classData) return;
    if (!classData.skills) classData.skills = [];

    const CORE_SKILLS = [
      { name: 'Participation', category: 'Classroom' },
      { name: 'Listening', category: 'Classroom' },
      { name: 'Speaking', category: 'Classroom' },
      { name: 'Attendance', category: 'Classroom' },
      { name: 'Social', category: 'Social' },
      { name: 'Confidence', category: 'Social' },
      { name: 'Progress', category: 'Academic' },
      { name: 'Grammar', category: 'Academic' },
      { name: 'Reading', category: 'Academic' },
      { name: 'Vocabulary', category: 'Academic' },
      { name: 'Writing', category: 'Academic' },
      { name: 'Homework', category: 'Academic' },
      { name: 'Accuracy (Errors)', category: 'Academic' }
    ];

    let changed = false;
    CORE_SKILLS.forEach(core => {
      const exists = classData.skills.find(s => s.name === core.name);
      if (!exists) {
        classData.skills.push({
          id: crypto.randomUUID(),
          name: core.name,
          category: core.category,
          createdAt: new Date().toISOString(),
          isCore: true
        });
        changed = true;
      }
    });

    if (changed) {
      ClassManager.saveData();
    }
  },

  adjustLevel(studentId, skillId, delta) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const current = classData.studentSkills?.[studentId]?.[skillId] || 0;
    this.setLevel(studentId, skillId, current + delta);
  },

  openSnapshot(studentId) {
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    const student = classData.students.find(s => s.id === studentId);
    if (!student) return;

    const ratings = classData.studentSkills?.[studentId] || {};
    const skills = classData.skills || [];

    document.getElementById('snapshotStudentId').value = studentId;
    document.getElementById('snapshotNotesInput').value = '';

    const preview = document.getElementById('snapshotPreviewSkills');
    if (skills.length === 0) {
      preview.innerHTML = '<span class="text-xs text-ink-muted italic">No skills defined</span>';
    } else {
      preview.innerHTML = skills.map(sk => {
        const val = ratings[sk.id] || 0;
        return `
          <div class="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-card border border-line-muted text-[10px] font-bold">
            <span class="text-ink-muted">${MyClassUtils.esc(sk.name)}</span>
            <span class="font-mono text-blue-ink font-black">${val}</span>
          </div>
        `;
      }).join('');
    }

    ModalManager.open('snapshotModal');
    if (window.lucide) lucide.createIcons();
  },

  saveSnapshot() {
    const studentId = document.getElementById('snapshotStudentId').value;
    const notes = document.getElementById('snapshotNotesInput').value.trim();
    const classData = ClassManager.data.classes[ClassManager.activeClass];
    if (!studentId || !classData) return;

    if (!classData.skillSnapshots) classData.skillSnapshots = {};
    if (!classData.skillSnapshots[studentId]) classData.skillSnapshots[studentId] = [];

    const ratings = { ...(classData.studentSkills?.[studentId] || {}) };

    classData.skillSnapshots[studentId].push({
      date: new Date().toISOString(),
      ratings,
      notes
    });

    ClassManager.saveData();
    ModalManager.closeAll();
    this.render();
    UI.showToast('Snapshot saved!', 'success');
  }
};


// ── Comments Manager (Native PU Helper) ────────────────────────────────────
const CommentsManager = {
  currentStudentId: null,
  currentPronoun: 'they',
  hopefulPhrases: {},
  STORAGE_KEY: 'kk_comments_phrases',

  render() {
    if (!ClassManager.activeClass) return;
    const label = document.getElementById('pu-class-label');
    if (label) label.textContent = ClassManager.activeClass;
    this.renderRoster();
    if (this.currentStudentId) {
      const s = this.getStudent(this.currentStudentId);
      if (s) this.loadStudent(this.currentStudentId);
      else this.clearForm();
    }
    if (window.lucide) lucide.createIcons();
  },

  getStudents() {
    const cd = ClassManager.data.classes[ClassManager.activeClass];
    return cd?.students || [];
  },

  getStudent(id) {
    return this.getStudents().find(s => s.id === id) || null;
  },

  formatCommentsList(comments) {
    if (!Array.isArray(comments) || comments.length === 0) return '';
    if (typeof comments[0] === 'string') return comments.join('\n\n');
    return comments.map(c => `${c.skill}: ${c.text}`).join('\n\n');
  },

  renderRoster() {
    const list = document.getElementById('pu-roster-list');
    const search = (document.getElementById('pu-roster-search')?.value || '').toLowerCase();
    const students = this.getStudents();
    const filtered = students.filter(s => (s.name || '').toLowerCase().includes(search));
    document.getElementById('pu-roster-count').textContent = students.length;
    list.innerHTML = '';

    if (students.length === 0) {
      list.innerHTML = '<p class="text-ink-muted font-semibold text-sm italic">No students in this class yet.</p>';
      return;
    }
    if (filtered.length === 0 && search) {
      list.innerHTML = '<p class="text-ink-muted font-semibold text-sm italic">No students matching search.</p>';
      return;
    }

    filtered.forEach(s => {
      const hasScores = s.puScores && Object.values(s.puScores).some(v => v !== '' && v !== undefined && v !== null);
      const isActive = s.id === this.currentStudentId;
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `pu-student-pill border-2 rounded-xl px-3 py-1.5 font-heading font-bold text-sm flex items-center gap-1.5 ${
        isActive
          ? 'bg-blue text-on-blue border-line shadow-neo-sm'
          : 'bg-surface-muted text-ink-muted border-line-muted hover:border-line hover:text-ink'
      }`;
      const checkMark = hasScores ? `<span class="${isActive ? 'text-on-blue' : 'text-green-ink'} font-black">✓</span>` : '';
      pill.innerHTML = `${checkMark}<span>${MyClassUtils.esc(s.nick || s.name)}</span>`;
      pill.onclick = () => this.loadStudent(s.id);
      list.appendChild(pill);
    });
  },

  setPronoun(p) {
    this.currentPronoun = p;
    this.renderPronounButtons();
    if (this.currentStudentId) {
      const s = this.getStudent(this.currentStudentId);
      if (s) { s.puPronoun = p; ClassManager.saveData(); }
    }
  },

  renderPronounButtons() {
    document.querySelectorAll('.pu-pronoun-btn').forEach(btn => {
      const p = btn.getAttribute('data-pronoun');
      const active = p === this.currentPronoun;
      btn.className = `pu-pronoun-btn flex-1 border-2 rounded-xl py-2 font-heading font-bold text-sm transition-colors ${
        active
          ? 'bg-blue text-on-blue border-line shadow-neo-sm'
          : 'bg-surface-muted text-ink-muted border-line-muted hover:text-ink hover:border-line'
      }`;
    });
  },

  loadStudent(id) {
    this.currentStudentId = id;
    const s = this.getStudent(id);
    if (!s) return;

    document.getElementById('pu-score-card').classList.remove('hidden');
    document.getElementById('pu-form-title').textContent = `Scores for ${s.nick || s.name}`;

    const classData = ClassManager.data.classes[ClassManager.activeClass] || {};
    const studentSkills = classData.studentSkills?.[id] || {};
    const skillList = classData.skills || [];

    const fieldIds = ['participation', 'social', 'listening', 'confidence', 'spoken', 'attendance', 'errors', 'progress', 'grammar', 'reading', 'vocabulary', 'writing', 'homework'];
    const labels = {
      participation: 'Participation', social: 'Social', listening: 'Listening', confidence: 'Confidence', spoken: 'Speaking', attendance: 'Attendance', errors: 'Accuracy (Errors)',
      progress: 'Progress', grammar: 'Grammar', reading: 'Reading', vocabulary: 'Vocabulary', writing: 'Writing', homework: 'Homework'
    };

    fieldIds.forEach(key => {
      const skillName = labels[key];
      const skill = skillList.find(sk => sk.name === skillName);

      let val = 0;
      if (skill && studentSkills[skill.id] !== undefined) {
        val = studentSkills[skill.id];
      } else {
        const sc = s.puScores || {};
        val = sc[key] ?? 0;
      }

      const el = document.getElementById(`pu-${key}`);
      if (el) {
        el.value = val;
        const valLabel = document.getElementById(`pu-${key}-val`);
        if (valLabel) valLabel.textContent = val;
      }
    });

    this.currentPronoun = s.puPronoun || 'they';
    this.renderPronounButtons();
    this.renderRoster();
    this.hideError();

    if (s.puComments) {
      this.renderComments(s.nick || s.name, s.puComments);
    } else {
      document.getElementById('pu-output-section').classList.add('hidden');
    }
    if (window.lucide) lucide.createIcons();
  },

  updateScore(key, value) {
    if (!this.currentStudentId) return;
    const s = this.getStudent(this.currentStudentId);
    if (!s) return;

    if (!s.puScores) s.puScores = {};
    const numVal = parseInt(value, 10) || 0;
    s.puScores[key] = numVal;

    const labels = {
      participation: 'Participation', social: 'Social', listening: 'Listening',
      confidence: 'Confidence', spoken: 'Speaking', attendance: 'Attendance', errors: 'Accuracy (Errors)',
      progress: 'Progress', grammar: 'Grammar', reading: 'Reading', vocabulary: 'Vocabulary', writing: 'Writing', homework: 'Homework'
    };

    const fieldObj = {};
    fieldObj[key] = numVal;
    SkillsManager.syncFromCommentHelper(this.currentStudentId, fieldObj, labels);

    const valLabel = document.getElementById(`pu-${key}-val`);
    if (valLabel) valLabel.textContent = numVal;

    ClassManager.saveData();
  },

  saveAndGenerate() {
    if (!this.currentStudentId) { this.showError('Please select a student first.'); return; }
    const s = this.getStudent(this.currentStudentId);
    if (!s) return;

    const fields = {};
    const enabledSkills = {};
    const fieldIds = ['participation', 'social', 'listening', 'confidence', 'spoken', 'attendance', 'errors', 'progress', 'grammar', 'reading', 'vocabulary', 'writing', 'homework'];
    fieldIds.forEach(id => {
      fields[id] = document.getElementById(`pu-${id}`).value;
      const toggle = document.getElementById(`pu-toggle-${id}`);
      enabledSkills[id] = toggle ? toggle.checked : true;
    });

    const labels = {
      participation: 'Participation', social: 'Social', listening: 'Listening',
      confidence: 'Confidence', spoken: 'Speaking', attendance: 'Attendance', errors: 'Accuracy (Errors)',
      progress: 'Progress', grammar: 'Grammar', reading: 'Reading', vocabulary: 'Vocabulary', writing: 'Writing', homework: 'Homework'
    };

    for (const [k, v] of Object.entries(fields)) {
      if (enabledSkills[k]) {
        if (v === '' || isNaN(+v)) { this.showError(`Please enter a score for "${labels[k]}".`); return; }
        if (+v < 0 || +v > 100) { this.showError(`"${labels[k]}" must be between 0 and 100.`); return; }
      }
    }
    this.hideError();

    s.puScores = fields;
    s.puPronoun = this.currentPronoun;
    s.puComments = this.buildComments(s.nick || s.name, fields, this.currentPronoun, enabledSkills);
    ClassManager.saveData();
    this.renderRoster();
    this.renderComments(s.nick || s.name, s.puComments);
  },

  clearForm() {
    this.currentStudentId = null;
    document.getElementById('pu-score-card').classList.add('hidden');
    document.getElementById('pu-output-section').classList.add('hidden');
    ['participation', 'social', 'listening', 'confidence', 'spoken', 'attendance', 'errors',
     'progress', 'grammar', 'reading', 'vocabulary', 'writing', 'homework']
      .forEach(id => {
        const el = document.getElementById(`pu-${id}`);
        if (el) {
          el.value = 0;
          const valLabel = document.getElementById(`pu-${id}-val`);
          if (valLabel) valLabel.textContent = 0;
        }
      });
    this.currentPronoun = 'they';
    this.renderPronounButtons();
    this.renderRoster();
    this.hideError();
  },

  buildComments(name, sc, pronoun, enabledSkills) {
    pronoun = pronoun || 'they';
    enabledSkills = enabledSkills || {};
    const labels = {
      participation: 'Participation', social: 'Social', listening: 'Listening', confidence: 'Confidence', spoken: 'Speaking', attendance: 'Attendance', errors: 'Accuracy',
      progress: 'Progress', grammar: 'Grammar', reading: 'Reading', vocabulary: 'Vocabulary', writing: 'Writing', homework: 'Homework'
    };
    const comments = [];
    for (const [k, v] of Object.entries(sc)) {
      if (!enabledSkills[k]) continue;
      const raw = this.pick(this.hopefulPhrases[k]?.[this.level(v)]);
      const withPronoun = this.applyPronoun(raw, pronoun);
      const personal = this.personalise(withPronoun, name, pronoun);
      comments.push({ skill: labels[k], text: personal });
    }
    return comments;
  },

  level(v) {
    v = +v;
    if (v >= 90) return 'excellent';
    if (v >= 70) return 'good';
    if (v >= 50) return 'developing';
    return 'needs_work';
  },

  pick(arr) {
    if (!arr || arr.length === 0) return '...';
    return arr[Math.floor(Math.random() * arr.length)];
  },

  applyPronoun(text, pronoun) {
    if (pronoun === 'they') return text;
    const m = {
      he: { subject: 'He', object: 'him', poss: 'his', refl: 'himself', are: 'is', were: 'was' },
      she: { subject: 'She', object: 'her', poss: 'her', refl: 'herself', are: 'is', were: 'was' },
      they: { subject: 'They', object: 'them', poss: 'their', refl: 'themselves', are: 'are', were: 'were' }
    }[pronoun];
    text = text.replace(/\bthemselves\b/g, m.refl).replace(/\bThemselves\b/g, m.refl.charAt(0).toUpperCase() + m.refl.slice(1));
    text = text.replace(/\bTheir\b/g, m.poss.charAt(0).toUpperCase() + m.poss.slice(1)).replace(/\btheir\b/g, m.poss);
    text = text.replace(/\bthem\b/g, m.object).replace(/\bThem\b/g, m.object.charAt(0).toUpperCase() + m.object.slice(1));
    text = text.replace(/\bThey are\b/g, m.subject + ' ' + m.are).replace(/\bthey are\b/g, m.subject.toLowerCase() + ' ' + m.are);
    text = text.replace(/\bThey were\b/g, m.subject + ' ' + m.were).replace(/\bthey were\b/g, m.subject.toLowerCase() + ' ' + m.were);
    text = text.replace(/\bThey have\b/g, m.subject + ' has').replace(/\bthey have\b/g, m.subject.toLowerCase() + ' has');
    text = text.replace(/\bThey (\w+)/g, (_, verb) => m.subject + ' ' + this.conjugate3rd(verb));
    text = text.replace(/\bthey (\w+)/g, (_, verb) => m.subject.toLowerCase() + ' ' + this.conjugate3rd(verb));
    return text;
  },

  conjugate3rd(verb) {
    const low = verb.toLowerCase();
    if (['can', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall'].includes(low)) return verb;
    if (low === 'are') return 'is';
    if (low === 'have') return 'has';
    if (low === 'do') return 'does';
    if (low === 'go') return 'goes';
    if (/(?:s|sh|ch|x|z)$/.test(low)) return verb + 'es';
    if (/[^aeiou]y$/.test(low)) return verb.slice(0, -1) + 'ies';
    return verb + 's';
  },

  personalise(text, name, pronoun) {
    if (Math.random() > 0.5) return text;
    if (pronoun === 'he') return text.replace(/\bHe\b/, name).replace(/\bhe\b/, name);
    if (pronoun === 'she') return text.replace(/\bShe\b/, name).replace(/\bshe\b/, name);
    return text.replace(/\bThey (\w+)/, (_, verb) => name + ' ' + this.conjugate3rd(verb))
      .replace(/\bthey (\w+)/, (_, verb) => name.toLowerCase() + ' ' + this.conjugate3rd(verb));
  },

  renderComments(name, comments) {
    document.getElementById('pu-output-name').textContent = `Comments for ${name}`;
    const container = document.getElementById('pu-comment-cards');
    container.innerHTML = '';

    if (!comments || comments.length === 0) {
      container.innerHTML = '<p class="text-ink-muted italic p-4 text-center text-sm font-bold">No skills selected for generation.</p>';
    } else if (typeof comments[0] === 'string') {
      comments.forEach((text, i) => {
        const card = document.createElement('div');
        card.className = 'pu-comment-card ms-panel p-5';
        card.style.animationDelay = (i * 0.08) + 's';
        card.innerHTML = `<p class="text-ink font-semibold leading-relaxed whitespace-pre-wrap">${MyClassUtils.esc(text).replace(/\n/g, '<br>')}</p>`;
        container.appendChild(card);
      });
    } else {
      comments.forEach((c, i) => {
        const card = document.createElement('div');
        card.className = 'pu-comment-card ms-panel p-4 relative';
        card.style.animationDelay = (i * 0.08) + 's';
        card.innerHTML = `
          <div class="flex items-center justify-between mb-2">
            <h5 class="text-[10px] font-black text-ink-muted uppercase tracking-widest">${MyClassUtils.esc(c.skill)}</h5>
            <button type="button" onclick="CommentsManager.copySkillComment(this)" class="btn-chunky bg-card border-2 border-line rounded-lg px-2 py-1 text-xs font-bold text-ink shadow-neo-sm flex items-center gap-1 hover:text-blue-ink">
              <i data-lucide="copy" class="w-3 h-3"></i> Copy
            </button>
          </div>
          <textarea class="w-full bg-transparent border-none p-0 text-ink font-semibold text-sm leading-relaxed resize-none focus:ring-0 focus:outline-none" rows="2" readonly>${MyClassUtils.esc(c.text)}</textarea>
        `;
        container.appendChild(card);
      });
    }

    document.getElementById('pu-output-section').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  copySkillComment(btn) {
    const textarea = btn.closest('.pu-comment-card').querySelector('textarea');
    if (textarea) {
      navigator.clipboard.writeText(textarea.value).then(() => UI.showToast('Skill comment copied!', 'success'));
    }
  },

  copyAll() {
    const s = this.getStudent(this.currentStudentId);
    if (!s || !s.puComments) return;

    let fullText = '';
    if (typeof s.puComments[0] === 'string') {
      fullText = s.puComments.join('\n\n');
    } else {
      fullText = `Here is ${s.nick || s.name}'s progress across selected skills:\n\n`;
      s.puComments.forEach(c => {
        fullText += `• ${c.skill}:\n  ${c.text}\n\n`;
      });
      fullText += `Keep up the great work, ${s.nick || s.name}!`;
    }

    navigator.clipboard.writeText(fullText.trim()).then(() => UI.showToast('Full comment copied!', 'success'));
  },

  showError(msg) {
    const box = document.getElementById('pu-error-box');
    box.textContent = '⚠ ' + msg;
    box.classList.remove('hidden');
  },

  hideError() {
    document.getElementById('pu-error-box').classList.add('hidden');
  },

  openArchiveModal() {
    const modal = document.getElementById('pu-archive-modal');
    const content = document.getElementById('pu-archive-content');
    content.innerHTML = '';
    modal.classList.remove('hidden');
    this.renderArchive();
  },

  closeArchiveModal() {
    document.getElementById('pu-archive-modal').classList.add('hidden');
  },

  renderArchive() {
    const content = document.getElementById('pu-archive-content');
    const students = this.getStudents().filter(s => s.puComments && s.puComments.length);

    if (!content.dataset.bound) {
      content.dataset.bound = '1';
      content.addEventListener('click', (e) => {
        const copyBtn = e.target.closest('[data-comment-copy]');
        if (copyBtn) {
          this.copyStudentComment(copyBtn.getAttribute('data-comment-copy'));
          return;
        }
        const editBtn = e.target.closest('[data-comment-edit]');
        if (editBtn) {
          this.loadStudent(editBtn.getAttribute('data-comment-edit'));
          this.closeArchiveModal();
          return;
        }
        const delBtn = e.target.closest('[data-comment-delete]');
        if (delBtn) {
          this.deleteStudentComment(delBtn.getAttribute('data-comment-delete'));
        }
      });
    }

    if (!students.length) {
      content.innerHTML = `
        <div class="text-center py-12">
          <div class="w-16 h-16 bg-surface-muted border-2 border-line rounded-2xl flex items-center justify-center mx-auto mb-4">
            <i data-lucide="message-square-text" class="w-8 h-8 text-ink-muted"></i>
          </div>
          <p class="text-ink font-bold text-sm">No saved comments yet.</p>
          <p class="text-ink-muted text-xs mt-1">Generate comments for students and they will appear here.</p>
        </div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 gap-4';
    students.forEach(s => {
      const card = document.createElement('div');
      card.className = 'ms-panel p-5';
      const hasScores = s.puScores && Object.values(s.puScores).some(v => v !== '' && v !== undefined && v !== null);
      const scoreTags = hasScores && s.puScores
        ? Object.entries(s.puScores).map(([k, v]) => `<span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-muted border border-line-muted text-ink">${MyClassUtils.esc(k.charAt(0).toUpperCase() + k.slice(1))}: ${MyClassUtils.esc(v)}</span>`).join('')
        : '';
      const formattedText = this.formatCommentsList(s.puComments);
      const safeId = MyClassUtils.escAttr(s.id);
      const displayName = s.nick || s.name || 'Student';

      card.innerHTML = `
        <div class="flex items-start justify-between gap-3 mb-3 flex-wrap">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-8 h-8 rounded-full bg-blue text-on-blue border border-line flex items-center justify-center font-heading font-bold text-sm shrink-0">${MyClassUtils.esc(displayName.charAt(0).toUpperCase())}</div>
            <div class="min-w-0">
              <p class="font-heading font-bold text-base text-ink truncate">${MyClassUtils.esc(displayName)}</p>
              <p class="text-[10px] font-bold text-ink-muted capitalize">${MyClassUtils.esc(s.puPronoun || 'they')}</p>
            </div>
          </div>
          <div class="flex gap-1.5 shrink-0">
            <button type="button" data-comment-copy="${safeId}" class="btn-chunky bg-green text-on-green border-2 border-line rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-neo-sm flex items-center gap-1">
              <i data-lucide="copy" class="w-3 h-3"></i> Copy
            </button>
            <button type="button" data-comment-edit="${safeId}" class="btn-chunky bg-blue text-on-blue border-2 border-line rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-neo-sm flex items-center gap-1">
              <i data-lucide="edit" class="w-3 h-3"></i> Edit
            </button>
            <button type="button" data-comment-delete="${safeId}" aria-label="Delete comment" class="btn-chunky bg-pink/15 text-pink-ink border-2 border-pink/35 rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-neo-sm flex items-center gap-1">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
            </button>
          </div>
        </div>
        ${scoreTags ? `<div class="flex flex-wrap gap-1.5 mb-3">${scoreTags}</div>` : ''}
        <div class="bg-surface-muted border-2 border-line-muted rounded-xl p-4 text-sm text-ink leading-relaxed whitespace-pre-wrap font-medium">${MyClassUtils.esc(formattedText).replace(/\n/g, '<br>')}</div>
      `;
      grid.appendChild(card);
    });
    content.appendChild(grid);
    if (window.lucide) lucide.createIcons();
  },

  copyStudentComment(id) {
    const s = this.getStudent(id);
    if (!s || !s.puComments) return;
    navigator.clipboard.writeText(this.formatCommentsList(s.puComments)).then(() => UI.showToast('Copied!', 'success'));
  },

  async deleteStudentComment(id) {
    const confirmed = await showConfirmModal('Delete this saved comment?', {
      title: 'Delete Comment?',
      confirmText: 'Delete',
      cancelText: 'Keep',
      icon: 'message-square-x',
      iconColor: 'pink'
    });
    if (!confirmed) return;
    const s = this.getStudent(id);
    if (!s) return;
    s.puComments = null;
    s.puScores = null;
    s.puPronoun = null;
    if (this.currentStudentId === id) this.clearForm();
    ClassManager.saveData();
    this.renderArchive();
    this.renderRoster();
    UI.showToast('Comment deleted', 'info');
  },

  copyAllClassComments() {
    const students = this.getStudents().filter(s => s.puComments && s.puComments.length);
    if (!students.length) return UI.showToast('No comments to copy', 'warning');
    const text = students.map(s => `--- ${s.nick || s.name} ---\n${this.formatCommentsList(s.puComments)}`).join('\n\n');
    navigator.clipboard.writeText(text).then(() => UI.showToast('All comments copied!', 'success'));
  },

  exportClassComments() {
    const students = this.getStudents().filter(s => s.puComments && s.puComments.length);
    if (!students.length) return UI.showToast('No comments to export', 'warning');
    const data = students.map(s => ({
      name: s.nick || s.name,
      pronoun: s.puPronoun || 'they',
      scores: s.puScores || {},
      comment: this.formatCommentsList(s.puComments),
      timestamp: new Date().toISOString()
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KlassKit_Comments_${ClassManager.activeClass || 'class'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    UI.showToast('Exported successfully!', 'success');
  },

  async loadComments() {
    try {
      const resp = await fetch('./data/pu-comments.json');
      if (!resp.ok) throw new Error('Network response was not ok');
      this.hopefulPhrases = await resp.json();
    } catch (e) {
      console.error('Failed to load comments:', e);
    }
  }
};

// ── Report Manager (Native Report Helper) ─────────────────────────────────
const ReportManager = {
  commentBank: [],
  state: {},
  activeAccordion: null,

  STORAGE_KEY: 'kk_reportgen_state',
  pronouns: {
    she: { subject: 'she', object: 'her', possessive: 'her', reflexive: 'herself', CapSubject: 'She', CapPossessive: 'Her' },
    he: { subject: 'he', object: 'him', possessive: 'his', reflexive: 'himself', CapSubject: 'He', CapPossessive: 'His' },
    they: { subject: 'they', object: 'them', possessive: 'their', reflexive: 'themselves', CapSubject: 'They', CapPossessive: 'Their' }
  },
  themeMetaMap: {
    pink: { bg: 'bg-pink text-on-pink', border: 'border-t-pink' },
    orange: { bg: 'bg-orange text-on-orange', border: 'border-t-orange' },
    amber: { bg: 'bg-orange text-on-orange', border: 'border-t-orange' },
    blue: { bg: 'bg-blue text-on-blue', border: 'border-t-blue' },
    purple: { bg: 'bg-pink text-on-pink', border: 'border-t-pink' },
    green: { bg: 'bg-green text-on-green', border: 'border-t-green' },
  },
  getThemeMeta(rawTheme) {
    const key = String(rawTheme || '').replace(/^kk-/, '');
    return this.themeMetaMap[key] || this.themeMetaMap.blue;
  },
  tagColorMap: {
    'Confidence': 'bg-blue/15 text-blue-ink border-blue/35',
    'Attitude': 'bg-pink/15 text-pink-ink border-pink/35',
    'Progress': 'bg-green/15 text-green-ink border-green/35',
    'Engagement': 'bg-blue/15 text-blue-ink border-blue/35',
    'Character': 'bg-pink/15 text-pink-ink border-pink/35',
    'Teamwork': 'bg-blue/15 text-blue-ink border-blue/35',
    'Participation': 'bg-green/15 text-green-ink border-green/35',
    'Respect': 'bg-pink/15 text-pink-ink border-pink/35',
    'Communication': 'bg-orange/15 text-orange-ink border-orange/35',
    'Leadership': 'bg-orange/15 text-orange-ink border-orange/35',
    'Motivation': 'bg-pink/15 text-pink-ink border-pink/35',
    'Perseverance': 'bg-green/15 text-green-ink border-green/35',
    'Initiative': 'bg-blue/15 text-blue-ink border-blue/35',
    'Focus': 'bg-blue/15 text-blue-ink border-blue/35',
    'Resilience': 'bg-green/15 text-green-ink border-green/35',
    'Grammar': 'bg-blue/15 text-blue-ink border-blue/35',
    'Vocabulary': 'bg-pink/15 text-pink-ink border-pink/35',
    'Speaking': 'bg-orange/15 text-orange-ink border-orange/35',
    'Listening': 'bg-blue/15 text-blue-ink border-blue/35',
    'Reading': 'bg-green/15 text-green-ink border-green/35',
    'Writing': 'bg-green/15 text-green-ink border-green/35',
    'Phonics': 'bg-orange/15 text-orange-ink border-orange/35',
    'Encouragement': 'bg-green/15 text-green-ink border-green/35',
    'Celebration': 'bg-orange/15 text-orange-ink border-orange/35',
    'Gratitude': 'bg-pink/15 text-pink-ink border-pink/35',
    'Growth': 'bg-green/15 text-green-ink border-green/35',
    'Default': 'bg-surface-muted text-ink-muted border-line-muted'
  },

  currentStudentId: null,

  getStudents() {
    const cd = ClassManager.data.classes[ClassManager.activeClass];
    return cd?.students || [];
  },

  getStudent(id) {
    return this.getStudents().find(s => s.id === id) || null;
  },

  render() {
    if (!ClassManager.activeClass) return;
    const label = document.getElementById('report-class-label');
    if (label) label.textContent = ClassManager.activeClass;
    this.renderRoster();
    if (!this.commentBank.length) this.fetchComments();
    else if (this.currentStudentId) {
      const s = this.getStudent(this.currentStudentId);
      if (s) { this.loadStudentState(s); this.renderStepper(); this.renderAccordions(); this.compileReport(); }
      else { this.currentStudentId = null; document.getElementById('report-editor').classList.add('hidden'); }
    }
    if (window.lucide) lucide.createIcons();
  },

  renderRoster() {
    const list = document.getElementById('report-roster-list');
    const search = (document.getElementById('report-roster-search')?.value || '').toLowerCase();
    const students = this.getStudents();
    const filtered = students.filter(s => (s.name || '').toLowerCase().includes(search));
    document.getElementById('report-roster-count').textContent = students.length;
    list.innerHTML = '';
    if (students.length === 0) {
      list.innerHTML = '<p class="text-ink-muted font-semibold text-sm italic">No students in this class yet.</p>';
      return;
    }
    if (filtered.length === 0 && search) {
      list.innerHTML = '<p class="text-ink-muted font-semibold text-sm italic">No students matching search.</p>';
      return;
    }
    filtered.forEach(s => {
      const hasReport = s.reportState && Object.values(s.reportState).some(st => st.selectionIndex !== null);
      const isActive = s.id === this.currentStudentId;
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `pu-student-pill border-2 rounded-xl px-3 py-1.5 font-heading font-bold text-sm flex items-center gap-1.5 ${
        isActive
          ? 'bg-blue text-on-blue border-line shadow-neo-sm'
          : 'bg-surface-muted text-ink-muted border-line-muted hover:border-line hover:text-ink'
      }`;
      const checkMark = hasReport ? `<span class="${isActive ? 'text-on-blue' : 'text-green-ink'} font-black">✓</span>` : '';
      pill.innerHTML = `${checkMark}<span>${MyClassUtils.esc(s.nick || s.name)}</span>`;
      pill.onclick = () => this.selectStudent(s.id);
      list.appendChild(pill);
    });
  },

  selectStudent(id) {
    this.currentStudentId = id;
    const s = this.getStudent(id);
    if (!s) return;
    document.getElementById('report-editor').classList.remove('hidden');
    document.getElementById('report-student-display').textContent = s.nick || s.name;
    document.getElementById('report-student-name').value = s.nick || s.name;
    const pronoun = s.puPronoun || s.reportPronoun || 'they';
    document.getElementById('report-pronoun').value = pronoun;
    this.loadStudentState(s);
    if (!this.activeAccordion && this.commentBank.length) this.activeAccordion = this.commentBank[0].id;
    this.renderRoster();
    this.renderStepper();
    this.renderAccordions();
    this.compileReport();
    if (window.lucide) lucide.createIcons();
  },

  loadStudentState(s) {
    if (s.reportState) {
      this.state = JSON.parse(JSON.stringify(s.reportState));
    } else {
      this.initEmptyState();
    }
  },

  initEmptyState() {
    this.state = {};
    this.commentBank.forEach(cat => {
      this.state[cat.id] = { level: 'good', selectionIndex: null, activeTag: 'All' };
    });
    if (this.commentBank.length) this.activeAccordion = this.commentBank[0].id;
  },

  onPronounChange() {
    const s = this.getStudent(this.currentStudentId);
    if (s) { s.reportPronoun = document.getElementById('report-pronoun').value; ClassManager.saveData(); }
    this.compileReport();
  },

  saveStudentReport() {
    const s = this.getStudent(this.currentStudentId);
    if (!s) return;
    s.reportState = JSON.parse(JSON.stringify(this.state));
    s.reportPronoun = document.getElementById('report-pronoun').value;
    s.reportText = document.getElementById('report-output').value;
    ClassManager.saveData();
    this.renderRoster();
    UI.showToast('Report saved!', 'success');
  },

  saveState() {
    if (!this.currentStudentId) return;
    const s = this.getStudent(this.currentStudentId);
    if (!s) return;
    s.reportState = JSON.parse(JSON.stringify(this.state));
    s.reportPronoun = document.getElementById('report-pronoun').value;
    s.reportText = document.getElementById('report-output').value;
    ClassManager.saveData();
  },

  openArchiveModal() {
    const modal = document.getElementById('report-archive-modal');
    const content = document.getElementById('report-archive-content');
    content.innerHTML = '';
    modal.classList.remove('hidden');
    this.renderArchive();
  },

  closeArchiveModal() {
    document.getElementById('report-archive-modal').classList.add('hidden');
  },

  renderArchive() {
    const content = document.getElementById('report-archive-content');
    const students = this.getStudents().filter(s => s.reportState && Object.values(s.reportState).some(st => st.selectionIndex !== null));

    if (!content.dataset.bound) {
      content.dataset.bound = '1';
      content.addEventListener('click', (e) => {
        const copyBtn = e.target.closest('[data-report-copy]');
        if (copyBtn) {
          this.copyStudentReport(copyBtn.getAttribute('data-report-copy'));
          return;
        }
        const editBtn = e.target.closest('[data-report-edit]');
        if (editBtn) {
          this.selectStudent(editBtn.getAttribute('data-report-edit'));
          this.closeArchiveModal();
          return;
        }
        const delBtn = e.target.closest('[data-report-delete]');
        if (delBtn) {
          this.deleteStudentReport(delBtn.getAttribute('data-report-delete'));
        }
      });
    }

    if (!students.length) {
      content.innerHTML = `
        <div class="text-center py-12">
          <div class="w-16 h-16 bg-surface-muted border-2 border-line rounded-2xl flex items-center justify-center mx-auto mb-4">
            <i data-lucide="file-text" class="w-8 h-8 text-ink-muted"></i>
          </div>
          <p class="text-ink font-bold text-sm">No saved reports yet.</p>
          <p class="text-ink-muted text-xs mt-1">Build reports for students and they will appear here.</p>
        </div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 gap-4';
    students.forEach(s => {
      const completedCount = Object.values(s.reportState).filter(st => st.selectionIndex !== null).length;
      const total = this.commentBank.length;
      const card = document.createElement('div');
      card.className = 'ms-panel p-5';
      const displayName = s.nick || s.name || 'Student';
      const safeId = MyClassUtils.escAttr(s.id);
      const reportBody = s.reportText
        ? MyClassUtils.esc(s.reportText).replace(/\n/g, '<br>')
        : '<span class="text-ink-muted italic">No compiled text yet.</span>';

      card.innerHTML = `
        <div class="flex items-start justify-between gap-3 mb-3 flex-wrap">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-8 h-8 rounded-full bg-orange text-on-orange border border-line flex items-center justify-center font-heading font-bold text-sm shrink-0">${MyClassUtils.esc(displayName.charAt(0).toUpperCase())}</div>
            <div class="min-w-0">
              <p class="font-heading font-bold text-base text-ink truncate">${MyClassUtils.esc(displayName)}</p>
              <p class="text-[10px] font-bold text-ink-muted capitalize">${MyClassUtils.esc(s.reportPronoun || s.puPronoun || 'they')} • ${completedCount}/${total} sections</p>
            </div>
          </div>
          <div class="flex gap-1.5 shrink-0">
            <button type="button" data-report-copy="${safeId}" class="btn-chunky bg-green text-on-green border-2 border-line rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-neo-sm flex items-center gap-1">
              <i data-lucide="copy" class="w-3 h-3"></i> Copy
            </button>
            <button type="button" data-report-edit="${safeId}" class="btn-chunky bg-blue text-on-blue border-2 border-line rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-neo-sm flex items-center gap-1">
              <i data-lucide="edit" class="w-3 h-3"></i> Edit
            </button>
            <button type="button" data-report-delete="${safeId}" aria-label="Delete report" class="btn-chunky bg-pink/15 text-pink-ink border-2 border-pink/35 rounded-lg px-2.5 py-1.5 text-[10px] font-bold shadow-neo-sm flex items-center gap-1">
              <i data-lucide="trash-2" class="w-3 h-3"></i>
            </button>
          </div>
        </div>
        <div class="bg-surface-muted border-2 border-line-muted rounded-xl p-4 text-sm text-ink leading-relaxed whitespace-pre-wrap font-medium">${reportBody}</div>
      `;
      grid.appendChild(card);
    });
    content.appendChild(grid);
    if (window.lucide) lucide.createIcons();
  },

  copyStudentReport(id) {
    const s = this.getStudent(id);
    if (!s || !s.reportText) return;
    navigator.clipboard.writeText(s.reportText).then(() => UI.showToast('Copied!', 'success'));
  },

  async deleteStudentReport(id) {
    const confirmed = await showConfirmModal('Delete this saved report?', {
      title: 'Delete Report?',
      confirmText: 'Delete',
      cancelText: 'Keep',
      icon: 'file-x',
      iconColor: 'pink'
    });
    if (!confirmed) return;
    const s = this.getStudent(id);
    if (!s) return;
    s.reportState = null; s.reportPronoun = null; s.reportText = null;
    if (this.currentStudentId === id) this.clearAll();
    ClassManager.saveData();
    this.renderArchive();
    this.renderRoster();
    UI.showToast('Report deleted', 'info');
  },

  copyAllClassReports() {
    const students = this.getStudents().filter(s => s.reportState && Object.values(s.reportState).some(st => st.selectionIndex !== null));
    if (!students.length) return UI.showToast('No reports to copy', 'warning');
    const text = students.map(s => `--- ${s.nick || s.name} ---\n${s.reportText || '(incomplete)'}`).join('\n\n');
    navigator.clipboard.writeText(text).then(() => UI.showToast('All reports copied!', 'success'));
  },

  exportClassReports() {
    const students = this.getStudents().filter(s => s.reportState && Object.values(s.reportState).some(st => st.selectionIndex !== null));
    if (!students.length) return UI.showToast('No reports to export', 'warning');
    const data = students.map(s => ({
      name: s.nick || s.name,
      pronoun: s.reportPronoun || s.puPronoun || 'they',
      state: s.reportState,
      text: s.reportText || '',
      timestamp: new Date().toISOString()
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KlassKit_Reports_${ClassManager.activeClass || 'class'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    UI.showToast('Exported successfully!', 'success');
  },

  loadState() {
    try { const raw = localStorage.getItem(this.STORAGE_KEY); return raw ? JSON.parse(raw) : null; }
    catch { return null; }
  },

  onInputChange() { this.compileReport(); this.saveState(); },

  async fetchComments() {
    try {
      const response = await fetch('./data/report-comments.json');
      if (!response.ok) throw new Error('Network error');
      this.commentBank = await response.json();
      this.initEmptyState();
      document.getElementById('report-loading').style.display = 'none';
      if (this.currentStudentId) {
        const s = this.getStudent(this.currentStudentId);
        if (s) this.loadStudentState(s);
      }
      this.renderStepper();
      this.renderAccordions();
      this.compileReport();
    } catch (error) {
      document.getElementById('report-loading').innerHTML = '<div class="text-pink-ink font-bold">Failed to load report comments</div>';
    }
  },

  parseText(text, nameStr, pronounObj) {
    if (!text) return '';
    return text.replace(/\[Name\]/g, nameStr)
      .replace(/\[CapSubject\]/g, pronounObj.CapSubject)
      .replace(/\[subject\]/g, pronounObj.subject)
      .replace(/\[CapPossessive\]/g, pronounObj.CapPossessive)
      .replace(/\[possessive\]/g, pronounObj.possessive)
      .replace(/\[object\]/g, pronounObj.object)
      .replace(/\[reflexive\]/g, pronounObj.reflexive);
  },

  getTagColor(tag) { return this.tagColorMap[tag] || this.tagColorMap.Default; },

  extractTags(category, level) {
    const items = category.levels[level];
    const tags = new Set();
    items.forEach(item => { if (typeof item === 'string' && item.includes(' | ')) tags.add(item.split(' | ')[0].trim()); });
    return Array.from(tags);
  },

  renderStepper() {
    const container = document.getElementById('report-stepper');
    container.innerHTML = '';
    this.commentBank.forEach((cat, idx) => {
      const catState = this.state[cat.id];
      const isCompleted = catState && catState.selectionIndex !== null;
      const isActive = this.activeAccordion === cat.id;
      const colorClass = this.getThemeMeta(cat.theme).bg;

      const dotWrap = document.createElement('button');
      dotWrap.type = 'button';
      dotWrap.className = 'flex flex-col items-center gap-1 cursor-pointer group relative bg-transparent border-0 p-0';
      dotWrap.style.zIndex = '2';
      dotWrap.onclick = () => {
        this.activeAccordion = cat.id;
        this.renderStepper();
        this.renderAccordions();
        this.saveState();
      };

      const dot = document.createElement('div');
      const base = 'report-stepper-dot w-9 h-9 rounded-full border-2 flex items-center justify-center font-heading font-bold text-sm transition-all';
      if (isCompleted) {
        dot.className = `${base} completed border-line`;
        dot.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i>';
      } else if (isActive) {
        dot.className = `${base} active ${colorClass} border-line`;
        dot.innerText = idx + 1;
      } else {
        dot.className = `${base} bg-card text-ink-muted border-line-muted group-hover:border-blue`;
        dot.innerText = idx + 1;
      }
      dotWrap.appendChild(dot);

      const label = document.createElement('span');
      const shortTitle = cat.title.replace(/^\d+\.\s*/, '').split(' ')[0];
      label.className = `text-[10px] font-bold uppercase tracking-wider max-w-[70px] text-center leading-tight ${isActive ? 'text-ink' : 'text-ink-muted'}`;
      label.innerText = shortTitle;
      dotWrap.appendChild(label);
      container.appendChild(dotWrap);

      if (idx < this.commentBank.length - 1) {
        const line = document.createElement('div');
        line.className = `report-stepper-line flex-1 h-[3px] rounded-full -mt-4 ${isCompleted ? 'bg-green' : 'bg-line-muted'}`;
        container.appendChild(line);
      }
    });
    if (window.lucide) lucide.createIcons({ root: container });
  },

  renderAccordions() {
    const container = document.getElementById('report-options-container');
    const loading = document.getElementById('report-loading');
    if (loading) loading.style.display = 'none';
    Array.from(container.children).forEach(c => { if (c.id !== 'report-loading') c.remove(); });

    this.commentBank.forEach((category, idx) => {
      if (this.activeAccordion !== category.id) return;
      const catState = this.state[category.id];
      const themeMeta = this.getThemeMeta(category.theme);
      const colorClass = themeMeta.bg;
      const topBorderClass = themeMeta.border;

      const section = document.createElement('div');
      section.className = `bg-card border-2 border-line rounded-2xl mb-5 shadow-neo border-t-4 ${topBorderClass} overflow-hidden`;

      const header = document.createElement('div');
      header.className = 'w-full px-5 py-4 flex justify-between items-center text-left bg-surface-muted border-b-2 border-line-muted';

      const tw = document.createElement('div');
      tw.className = 'flex items-center gap-3';
      const nb = document.createElement('div');
      nb.className = `w-8 h-8 rounded-full flex items-center justify-center font-heading font-bold text-sm ${colorClass} border-2 border-line shadow-neo-sm`;
      nb.innerText = idx + 1;
      tw.appendChild(nb);

      const tt = document.createElement('h3');
      tt.className = 'font-heading font-bold text-xl text-ink tracking-tight';
      tt.innerText = category.title.replace(/^\d+\.\s*/, '');
      tw.appendChild(tt);
      header.appendChild(tw);
      section.appendChild(header);

      const body = document.createElement('div');
      body.className = 'p-5 flex flex-col gap-4';

      const levelNav = document.createElement('div');
      levelNav.className = 'flex gap-2 bg-surface-muted p-1.5 rounded-xl border-2 border-line w-fit flex-wrap';
      [{ key: 'support', label: 'Needs Support' }, { key: 'good', label: 'Developing/Good' }, { key: 'excellent', label: 'Excellent' }].forEach(lvl => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `report-level-tab px-4 py-1.5 rounded-lg text-sm font-bold font-heading border-2 border-transparent text-ink-muted ${catState.level === lvl.key ? 'active' : ''}`;
        btn.innerText = lvl.label;
        btn.onclick = (e) => {
          e.stopPropagation();
          this.state[category.id].level = lvl.key;
          this.state[category.id].selectionIndex = null;
          this.state[category.id].activeTag = 'All';
          this.renderStepper();
          this.renderAccordions();
          this.compileReport();
          this.saveState();
        };
        levelNav.appendChild(btn);
      });
      body.appendChild(levelNav);

      const tags = this.extractTags(category, catState.level);
      if (tags.length > 0) {
        const chipRow = document.createElement('div');
        chipRow.className = 'flex flex-wrap gap-2';

        const allChip = document.createElement('button');
        allChip.type = 'button';
        const isAll = catState.activeTag === 'All';
        allChip.className = `report-tag-chip px-3 py-1 rounded-lg text-xs font-bold border-2 ${isAll ? 'active-chip' : 'bg-surface-muted text-ink-muted border-line-muted hover:border-line hover:text-ink'}`;
        allChip.innerText = `All (${category.levels[catState.level].length})`;
        allChip.onclick = (e) => {
          e.stopPropagation();
          this.state[category.id].activeTag = 'All';
          this.renderAccordions();
          this.saveState();
        };
        chipRow.appendChild(allChip);

        tags.forEach(tag => {
          const chip = document.createElement('button');
          chip.type = 'button';
          const isTagActive = catState.activeTag === tag;
          const count = category.levels[catState.level].filter(i => typeof i === 'string' && i.startsWith(tag + ' | ')).length;
          chip.className = `report-tag-chip px-3 py-1 rounded-lg text-xs font-bold border-2 ${isTagActive ? 'active-chip' : 'bg-surface-muted text-ink-muted border-line-muted hover:border-line hover:text-ink'}`;
          chip.innerText = `${tag} (${count})`;
          chip.onclick = (e) => {
            e.stopPropagation();
            this.state[category.id].activeTag = tag;
            this.renderAccordions();
            this.saveState();
          };
          chipRow.appendChild(chip);
        });
        body.appendChild(chipRow);
      }

      const optionsGrid = document.createElement('div');
      optionsGrid.className = 'flex flex-col gap-3';
      const optionsArray = category.levels[catState.level];
      optionsArray.forEach((optItem, index) => {
        let tag = null;
        let rawText = optItem;
        if (typeof optItem === 'string' && optItem.includes(' | ')) {
          const parts = optItem.split(' | ');
          tag = parts[0].trim();
          rawText = parts[1].trim();
        }
        if (catState.activeTag !== 'All' && tag !== catState.activeTag) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        const isSelected = catState.selectionIndex === index;
        btn.className = `report-option-card text-left p-4 border-2 border-line-muted rounded-xl bg-surface-muted font-semibold text-sm cursor-pointer leading-relaxed flex flex-col gap-2 ${isSelected ? 'selected' : 'text-ink'}`;
        if (tag) {
          const badgeColor = isSelected ? 'bg-card/20 text-on-blue border-line-muted' : this.getTagColor(tag);
          btn.innerHTML = `<span class="inline-block w-fit px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border-2 ${badgeColor}">${MyClassUtils.esc(tag)}</span>`;
        }
        const textSpan = document.createElement('span');
        textSpan.innerText = this.parseText(rawText, 'Student', this.pronouns.he);
        btn.appendChild(textSpan);

        btn.onclick = (e) => {
          e.stopPropagation();
          this.state[category.id].selectionIndex = index;
          if (idx < this.commentBank.length - 1) this.activeAccordion = this.commentBank[idx + 1].id;
          else this.activeAccordion = null;
          this.renderStepper();
          this.renderAccordions();
          this.compileReport();
          this.saveState();
        };
        optionsGrid.appendChild(btn);
      });
      body.appendChild(optionsGrid);
      section.appendChild(body);
      container.appendChild(section);
    });
    if (window.lucide) lucide.createIcons({ root: container });
  },

  compileReport() {
    const s = this.getStudent(this.currentStudentId);
    const nameInput = s ? (s.nick || s.name) : '[Name]';
    const pData = this.pronouns[document.getElementById('report-pronoun')?.value || s?.reportPronoun || s?.puPronoun || 'they'];
    const parts = [];
    this.commentBank.forEach(cat => {
      const catState = this.state[cat.id];
      if (catState && catState.selectionIndex !== null) {
        let rawItem = cat.levels[catState.level][catState.selectionIndex];
        if (typeof rawItem === 'string' && rawItem.includes(' | ')) rawItem = rawItem.split(' | ')[1].trim();
        parts.push(this.parseText(rawItem, nameInput, pData));
      }
    });
    const finalText = parts.join(' ');
    const outputArea = document.getElementById('report-output');
    outputArea.value = finalText;
    const isComplete = parts.length === this.commentBank.length && parts.length > 0;
    const badge = document.getElementById('report-completion-badge');
    if (isComplete) badge.classList.remove('hidden'); else badge.classList.add('hidden');
    const trimmed = finalText.trim();
    document.getElementById('report-word-count').innerText = trimmed ? trimmed.split(/\s+/).length : 0;
    document.getElementById('report-char-count').innerText = trimmed.length;
  },

  clearAll() {
    const s = this.getStudent(this.currentStudentId);
    if (s) { s.reportState = null; s.reportText = null; s.reportPronoun = null; ClassManager.saveData(); }
    this.initEmptyState();
    this.renderStepper();
    this.renderAccordions();
    this.compileReport();
    this.renderRoster();
  },

  copyReport() {
    const output = document.getElementById('report-output');
    if (!output.value) return;
    navigator.clipboard.writeText(output.value).catch(() => { output.select(); document.execCommand('copy'); });
    const btn = document.getElementById('report-copy-btn');
    const orig = btn.innerHTML;
    btn.innerHTML = '<i data-lucide="check" class="w-3.5 h-3.5"></i> Copied!';
    btn.classList.remove('bg-green', 'text-on-green');
    btn.classList.add('bg-blue', 'text-on-blue');
    if (window.lucide) lucide.createIcons();
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.classList.remove('bg-blue', 'text-on-blue');
      btn.classList.add('bg-green', 'text-on-green');
      if (window.lucide) lucide.createIcons();
    }, 1500);
  }
};
