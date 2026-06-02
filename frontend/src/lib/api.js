import axios from 'axios';
import {
  clearStoredAuth,
  getAccessToken,
  getRefreshToken,
  setStoredAuth,
} from './auth';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8080';

const apiClient = axios.create({
  baseURL: API_BASE_URL
});

const authClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise = null;

function redirectToLogin() {
  if (typeof window === 'undefined') {
    return;
  }

  if (window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();

  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest || error.response?.status !== 401 || originalRequest._retry || originalRequest.skipAuthRefresh) {
      return Promise.reject(error);
    }

    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      clearStoredAuth();
      redirectToLogin();
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = authClient
          .post('/api/auth/refresh', { refreshToken })
          .then((response) => response.data.accessToken)
          .finally(() => {
            refreshPromise = null;
          });
      }

      const accessToken = await refreshPromise;
      setStoredAuth({ accessToken, refreshToken });
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;

      return apiClient(originalRequest);
    } catch (refreshError) {
      clearStoredAuth();
      redirectToLogin();
      return Promise.reject(refreshError);
    }
  }
);

// Flight APIs
export const getAllFlights = async () => {
  try {
    const response = await apiClient.get('/api/flights');
    return response.data.flights || response.data || [];
  } catch (error) {
    console.error('Error fetching flights:', error);
    throw error;
  }
};

export const getFlightById = async (id) => {
  try {
    const response = await apiClient.get(`/api/flights/${id}`);
    const data = response.data;
    // Some deployed builds return the full flight list from /flights/:id;
    // pick the matching flight so the caller always gets a single object.
    if (data && Array.isArray(data.flights)) {
      return data.flights.find((flight) => flight.id === id) || null;
    }
    return data.flight || data;
  } catch (error) {
    console.error('Error fetching flight:', error);
    throw error;
  }
};

export const getFlightSeats = async (id) => {
  try {
    const response = await apiClient.get(`/api/flights/${id}/seats`);
    const data = response.data;
    // Tolerate backends that return the full flight list instead of seat info.
    if (data && Array.isArray(data.flights)) {
      const flight = data.flights.find((item) => item.id === id);
      if (flight) {
        return {
          flightId: flight.id,
          flightNumber: flight.flight_number,
          totalSeats: flight.total_seats,
          availableSeats: flight.available_seats,
        };
      }
    }
    return data;
  } catch (error) {
    console.error('Error fetching seat availability:', error);
    throw error;
  }
};

// Booking APIs
export const createBooking = async (bookingData) => {
  try {
    const response = await apiClient.post('/api/bookings', bookingData);
    return response.data;
  } catch (error) {
    console.error('Error creating booking:', error);
    throw error;
  }
};

export const getBookings = async (params = {}) => {
  try {
    const response = await apiClient.get('/api/bookings', { params });
    return response.data.bookings || response.data || [];
  } catch (error) {
    console.error('Error fetching bookings:', error);
    throw error;
  }
};

export const getBookingById = async (id) => {
  try {
    const response = await apiClient.get(`/api/bookings/${id}`);
    const data = response.data;
    // The gateway may return the full list instead of one booking; pick the match.
    if (data && Array.isArray(data.bookings)) {
      return data.bookings.find((booking) => booking.id === id) || null;
    }
    return data.booking || data;
  } catch (error) {
    console.error('Error fetching booking:', error);
    throw error;
  }
};

export const cancelBooking = async (id) => {
  try {
    const response = await apiClient.delete(`/api/bookings/${id}`);
    return response.data;
  } catch (error) {
    console.error('Error cancelling booking:', error);
    throw error;
  }
};

export const checkInBooking = async (id) => {
  try {
    const response = await apiClient.put(`/api/bookings/${id}/check-in`);
    return response.data;
  } catch (error) {
    console.error('Error checking in booking:', error);
    throw error;
  }
};

// Payment APIs
export const processPayment = async (paymentData) => {
  try {
    const response = await apiClient.post('/api/payments', paymentData);
    return response.data;
  } catch (error) {
    console.error('Error processing payment:', error);
    throw error;
  }
};

export const getPaymentById = async (id) => {
  try {
    const response = await apiClient.get(`/api/payments/${id}`);
    const data = response.data;
    // Tolerate the gateway returning the full list instead of one payment.
    if (data && Array.isArray(data.payments)) {
      return data.payments.find((payment) => payment.id === id) || null;
    }
    return data.payment || data;
  } catch (error) {
    console.error('Error fetching payment:', error);
    throw error;
  }
};

export const getPaymentsByBooking = async (bookingId) => {
  try {
    const response = await apiClient.get('/api/payments', { params: { bookingId } });
    return response.data.payments || response.data || [];
  } catch (error) {
    console.error('Error fetching payments:', error);
    throw error;
  }
};

// Admin: list every payment (optionally filtered by status).
export const getAllPayments = async (params = {}) => {
  try {
    const response = await apiClient.get('/api/payments', { params });
    return response.data.payments || response.data || [];
  } catch (error) {
    console.error('Error fetching payments:', error);
    throw error;
  }
};

export const refundPayment = async (id, payload = {}) => {
  try {
    const response = await apiClient.post(`/api/payments/${id}/refund`, payload);
    return response.data;
  } catch (error) {
    console.error('Error refunding payment:', error);
    throw error;
  }
};

// Auth APIs
export const loginUser = async (credentials) => {
  try {
    const response = await authClient.post('/api/auth/login', credentials);
    return response.data;
  } catch (error) {
    console.error('Error logging in:', error);
    throw error;
  }
};

export const registerUser = async (payload) => {
  try {
    const response = await authClient.post('/api/auth/register', payload);
    return response.data;
  } catch (error) {
    console.error('Error registering user:', error);
    throw error;
  }
};

export const getCurrentUser = async () => {
  try {
    const response = await apiClient.get('/api/auth/me');
    return response.data;
  } catch (error) {
    console.error('Error fetching current user:', error);
    throw error;
  }
};

export const logoutUser = async (refreshToken) => {
  try {
    const response = await apiClient.post('/api/auth/logout', { refreshToken });
    return response.data;
  } catch (error) {
    console.error('Error logging out:', error);
    throw error;
  }
};

export const refreshAccessToken = async (refreshToken) => {
  try {
    const response = await authClient.post('/api/auth/refresh', { refreshToken });
    return response.data;
  } catch (error) {
    console.error('Error refreshing access token:', error);
    throw error;
  }
};

// Baggage APIs
export const checkInBaggage = async (bookingId, payload) => {
  try {
    const response = await apiClient.post(`/api/bookings/${bookingId}/baggage`, payload);
    return response.data;
  } catch (error) {
    console.error('Error checking in baggage:', error);
    throw error;
  }
};

export const getBookingBaggage = async (bookingId) => {
  try {
    const response = await apiClient.get(`/api/bookings/${bookingId}/baggage`);
    return response.data.baggage || response.data || [];
  } catch (error) {
    console.error('Error fetching baggage:', error);
    throw error;
  }
};

export const trackBaggage = async (tagId) => {
  try {
    const response = await apiClient.get(`/api/baggage/${tagId}`);
    return response.data;
  } catch (error) {
    console.error('Error tracking baggage:', error);
    throw error;
  }
};

export const updateBaggageStatus = async (tagId, payload) => {
  try {
    const response = await apiClient.put(`/api/baggage/${tagId}/status`, payload);
    return response.data;
  } catch (error) {
    console.error('Error updating baggage status:', error);
    throw error;
  }
};

// Notification APIs
export const getNotificationsByEmail = async (email) => {
  try {
    const response = await apiClient.get('/api/notifications', { params: { email } });
    return response.data.notifications || response.data || [];
  } catch (error) {
    console.error('Error fetching notifications:', error);
    throw error;
  }
};

export const getNotificationById = async (id) => {
  try {
    const response = await apiClient.get(`/api/notifications/${id}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching notification:', error);
    throw error;
  }
};

// Admin APIs
export const getUsers = async () => {
  try {
    // skipAuthRefresh: a 401 here (e.g. the custom auth-service not yet validating
    // Cognito tokens) must NOT trigger the global logout-redirect, or the admin
    // dashboard would bounce to /login in a loop. Let the caller handle it.
    const response = await apiClient.get('/api/users', { skipAuthRefresh: true });
    return response.data.users || response.data || [];
  } catch (error) {
    console.error('Error fetching users:', error);
    throw error;
  }
};

export const createFlight = async (flightData) => {
  try {
    const response = await apiClient.post('/api/flights', flightData);
    return response.data;
  } catch (error) {
    console.error('Error creating flight:', error);
    throw error;
  }
};

export const updateFlight = async (id, flightData) => {
  try {
    const response = await apiClient.put(`/api/flights/${id}`, flightData);
    return response.data;
  } catch (error) {
    console.error('Error updating flight:', error);
    throw error;
  }
};

export const deleteFlight = async (id) => {
  try {
    const response = await apiClient.delete(`/api/flights/${id}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting flight:', error);
    throw error;
  }
};
