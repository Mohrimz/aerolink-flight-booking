import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8080';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

// Send the user to the sign-in page when a request is rejected as unauthenticated.
// Calls that handle a 401 themselves pass `skipAuthRedirect`.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !error.config?.skipAuthRedirect &&
      typeof window !== 'undefined' &&
      window.location.pathname !== '/login'
    ) {
      window.location.href = '/login';
    }

    return Promise.reject(error);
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
    // Normalise the response shape: always return a single flight object.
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
    // If a flight list is returned, derive the seat summary from the matching flight.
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
    // Normalise the response shape: always return a single booking object.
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
    // Normalise the response shape: always return a single payment object.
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
    // /api/users only accepts tokens issued by the auth-service, so a 401 for a
    // Cognito session is left to the caller instead of redirecting to sign-in.
    const response = await apiClient.get('/api/users', { skipAuthRedirect: true });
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
