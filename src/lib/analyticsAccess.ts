// Emails allowed to view the Analytics & Reports section.
// Keep this list in sync with the company's leadership/finance team.
export const ANALYTICS_ALLOWED_EMAILS: string[] = [
  'admin@orbitengineerings.com',
  'sales@orbitengineerings.com',
  'accounts@orbitengineerings.com',
  'hr.orbitengineering.group@gmail.com',
  'shubh.orbitengineering.group@gmail.com',
  'vijaytiwari@orbitengineerings.com',
  'deepesh@orbitengineerings.com',
];

export const canViewAnalytics = (email?: string | null): boolean => {
  if (!email) return false;
  return ANALYTICS_ALLOWED_EMAILS.includes(email.trim().toLowerCase());
};
