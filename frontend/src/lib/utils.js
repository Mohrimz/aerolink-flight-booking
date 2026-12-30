/**
 * Formats a numeric value as currency.
 */
export function formatCurrency(amount, currency = 'USD') {
  const value = Number(amount);

  if (Number.isNaN(value)) {
    return `${currency} 0.00`;
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(value);
}

/**
 * Converts an ISO date string into a readable time label.
 */
export function formatFlightTime(value) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
  }).format(new Date(value));
}

/**
 * Converts a number of minutes into a label such as "3h 15m".
 */
export function formatDuration(minutes) {
  const total = Number(minutes);

  if (!Number.isFinite(total) || total <= 0) {
    return '-';
  }

  const hours = Math.floor(total / 60);
  const rest = total % 60;

  return [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ');
}

/**
 * Turns a status constant such as CHECKED_IN into a label.
 */
export function formatStatus(value) {
  return String(value || '').replace(/_/g, ' ');
}

/**
 * Extracts a readable error message from Axios or backend responses.
 */
export function getApiErrorMessage(error) {
  const responseData = error?.response?.data;

  if (!responseData) {
    return error?.message || 'Something went wrong. Please try again.';
  }

  if (typeof responseData === 'string') {
    return responseData;
  }

  if (responseData.message) {
    return responseData.message;
  }

  if (Array.isArray(responseData.errors) && responseData.errors.length > 0) {
    return responseData.errors.map((item) => item.message || item.msg || String(item)).join(', ');
  }

  // Joi-style validation responses: { error: 'Validation failed', details: [{ field, message }] }
  if (Array.isArray(responseData.details) && responseData.details.length > 0) {
    return responseData.details.map((item) => item.message || item.msg || String(item)).join(', ');
  }

  if (responseData.error) {
    return responseData.error;
  }

  return 'Something went wrong. Please try again.';
}
