/**
 * Clean English display titles for built-in SKILL.md entries whose frontmatter
 * ships localized titles. Keeps the stable skill `id` contract untouched.
 */
export const ENGLISH_SKILL_TITLES: Readonly<Record<string, string>> = {
  'build-personal-skill': 'Build Personal Skill',
  'curriculum-planner': 'Curriculum Planner',
  'deep-interactive': 'Deep Interactive Lab',
  'deep-research': 'Deep Research',
  'fact-check': 'Fact Check',
  'feynman-learning': 'Feynman Learning',
  'k12-core-literacy-planning': 'K-12 Core Literacy Design',
  'learning-to-learn': 'Learning to Learn',
  'lecture-style': 'Master Lecture',
  'long-form-sitting': 'Long-Form Lesson',
  'page-clone': 'Slide Layout Clone',
  'pptx-import': 'PowerPoint Import',
  'predict-observe-explain': 'Predict-Observe-Explain',
  'pro-editing': 'Pro Slide Editing',
  'slide-craft': 'Slide Craft',
  'slide-dsl': 'Slide DSL Structure',
  'social-emotional-learning': 'Social-Emotional Learning',
  'spiral-curriculum': 'Spiral Curriculum',
  'stage-design': 'Classroom Design',
  'stage-dsl': 'Classroom Structure',
  'style-clone': 'Teaching Style Clone',
  'teacher-style-clone': 'Master Teacher Style',
  'understanding-by-design': 'Understanding by Design (UbD)',
  vocational: 'Vocational Practice',
  'workshop-style': 'Interactive Workshop',
  'zone-of-proximal-development': 'Guided Practice (ZPD)',
};

const CJK_RE = /[\u4e00-\u9fff]/;

export function resolveEnglishSkillTitle(id: string, rawTitle?: string): string | undefined {
  const mapped = ENGLISH_SKILL_TITLES[id];
  if (mapped && (!rawTitle || CJK_RE.test(rawTitle))) return mapped;
  return rawTitle || mapped;
}
