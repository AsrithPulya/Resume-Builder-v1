export const TEMPLATE_OPTIONS = [
  {
    key: 'ats_optimized',
    name: 'ATS Optimized',
    description: 'Clean, traditional layout ideal for corporate and ATS-heavy hiring.',
    bestFor: ['Finance', 'Consulting', 'Healthcare', 'Operations', 'Government'],
    style: 'ats'
  },
  {
    key: 'modern_tech',
    name: 'Modern Tech',
    description: 'Contemporary design with bold accents—great for engineering roles.',
    bestFor: ['Software Engineer', 'Data Scientist', 'DevOps', 'ML Engineer', 'Developer'],
    style: 'modern'
  },
  {
    key: 'executive_leadership',
    name: 'Executive Leadership',
    description: 'Premium spacing and typography suited for senior leadership positions.',
    bestFor: ['Director', 'VP', 'C‑Level', 'Senior Manager', 'Executive'],
    style: 'executive'
  },
  {
    key: 'creative_minimal',
    name: 'Creative Minimal',
    description: 'Minimal yet expressive styling for creative professionals.',
    bestFor: ['Designer', 'UX/UI', 'Creative Director', 'Product Designer', 'Copywriter'],
    style: 'creative'
  },
  {
    key: 'professional_clean',
    name: 'Professional Clean',
    description: 'Balanced, highly readable layout for business-focused roles.',
    bestFor: ['Business Analyst', 'Project Manager', 'Consultant', 'HR', 'Marketing'],
    style: 'professional'
  }
];

export const TEMPLATE_STYLE_MAP = {
  ats: {
    headerClass: 'text-left border-b-2 border-gray-800 pb-4',
    sectionClass: 'text-base font-semibold text-gray-800 mb-2 uppercase tracking-wide'
  },
  modern: {
    headerClass: 'text-center border-b-2 border-blue-600 pb-4',
    sectionClass: 'text-lg font-bold text-blue-600 mb-3 uppercase tracking-wide'
  },
  executive: {
    headerClass: 'border-b-2 border-indigo-900 pb-4',
    sectionClass: 'text-lg font-semibold text-indigo-900 mb-3 uppercase tracking-[0.2em]'
  },
  creative: {
    headerClass: 'text-center pb-4 border-b-2 border-purple-500',
    sectionClass: 'text-lg font-bold text-purple-600 mb-3 uppercase tracking-wide'
  },
  professional: {
    headerClass: 'border-b-2 border-gray-900 pb-4',
    sectionClass: 'text-lg font-bold text-gray-900 mb-3 uppercase'
  }
};

