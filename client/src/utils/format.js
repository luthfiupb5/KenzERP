/**
 * Format number in Indian style: ₹1,00,000
 */
export const formatINR = (amount) => {
  const num = parseFloat(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
};

/**
 * Format number as plain Indian number: 1,00,000
 */
export const formatNumber = (num) => {
  return new Intl.NumberFormat('en-IN').format(parseFloat(num) || 0);
};

/**
 * Format date as DD MMM YYYY (e.g., 05 Jan 2026)
 */
export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Format date for input fields: YYYY-MM-DD
 */
export const toInputDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toISOString().split('T')[0];
};

/**
 * Get today's date in YYYY-MM-DD format
 */
export const today = () => new Date().toISOString().split('T')[0];

/**
 * Calculate how many months since join date
 */
export const monthsSince = (dateStr) => {
  const diff = new Date() - new Date(dateStr);
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 30.44));
};

/**
 * Days until a due date (negative = overdue)
 */
export const daysUntil = (dateStr) => {
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

/**
 * Get color class based on loan due status
 */
export const loanDueStatus = (dueDateStr) => {
  const days = daysUntil(dueDateStr);
  if (days < 0) return 'danger';
  if (days <= 30) return 'warning';
  return 'success';
};
