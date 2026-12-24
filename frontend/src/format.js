export const formatOrderId = (id) => `PO-${String(id).padStart(5, '0')}`;

export const formatQuantity = (quantity) => quantity.toLocaleString('en');

export const formatDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const formatDateTime = (timestamp) =>
  new Date(timestamp).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDays = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** Today as YYYY-MM-DD on the user's device. */
export function todayLocal(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
