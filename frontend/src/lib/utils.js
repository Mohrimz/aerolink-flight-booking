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
 * Returns the default landing route for a user based on their role.
 * ADMIN users land on the admin dashboard, everyone else on flight search.
 */
export function roleHomePath(user) {
  return user?.role === 'ADMIN' ? '/admin' : '/flights';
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
    return responseData.errors
      .map((item) => item.message || item.msg || String(item))
      .join(', ');
  }

  // Joi-style validation responses: { error: 'Validation failed', details: [{ field, message }] }
  if (Array.isArray(responseData.details) && responseData.details.length > 0) {
    return responseData.details
      .map((item) => item.message || item.msg || String(item))
      .join(', ');
  }

  if (responseData.error) {
    return responseData.error;
  }

  return 'Something went wrong. Please try again.';
}