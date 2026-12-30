// booking-service/src/validators.js
// Input validation and sanitisation using Joi schemas

const Joi = require('joi');

// ============================================================
// SCHEMAS
// ============================================================

const bookingSchema = Joi.object({
  flightId: Joi.string()
    .pattern(/^FL\d{3,}$/)
    .required()
    .messages({
      'string.pattern.base': 'Flight ID must be in format FL### (e.g., FL001)',
      'any.required': 'flightId is required',
    }),

  passengerName: Joi.string()
    .min(2)
    .max(200)
    .pattern(/^[a-zA-Z\s\-'.]+$/)
    .required()
    .messages({
      'string.min': 'Passenger name must be at least 2 characters',
      'string.max': 'Passenger name cannot exceed 200 characters',
      'string.pattern.base': 'Passenger name can only contain letters, spaces, hyphens, apostrophes, and periods',
      'any.required': 'passengerName is required',
    }),

  passengerEmail: Joi.string()
    .email({ tlds: { allow: false } }) // Allow any TLD (.com, .lk, .io etc.)
    .max(200)
    .required()
    .messages({
      'string.email': 'Must be a valid email address',
      'any.required': 'passengerEmail is required',
    }),

  passengerPhone: Joi.string()
    .min(7)
    .max(20)
    .pattern(/^[\d\s+\-()]+$/)
    .optional()
    .messages({
      'string.pattern.base': 'Phone can only contain digits, spaces, +, -, ( and )',
    }),

  seatNumber: Joi.string()
    .uppercase() // 12a and 12A are the same seat
    .max(10)
    .pattern(/^[A-Z0-9]+$/i)
    .optional()
    .messages({
      'string.pattern.base': 'Seat number can only contain letters and numbers (e.g., 12A)',
    }),
});

const checkInSchema = Joi.object({
  // Check-in only needs the booking ID from the URL; extend for passport details etc.
});

// ============================================================
// MIDDLEWARE FUNCTIONS
// ============================================================

/**
 * Validates booking creation requests.
 * Strips unknown fields, sanitizes input, returns 400 with details on failure.
 */
function validateBooking(req, res, next) {
  const { error, value } = bookingSchema.validate(req.body, {
    abortEarly: false, // Show ALL errors, not just the first one
    stripUnknown: true, // Remove fields not in the schema (security!)
  });

  if (error) {
    console.log(`Validation failed: ${error.details.map((d) => d.message).join('; ')}`);
    return res.status(400).json({
      error: 'Validation failed',
      details: error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      })),
    });
  }

  req.body = value; // Use the sanitized values
  next();
}

function validateCheckIn(req, res, next) {
  const { error, value } = checkInSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    return res.status(400).json({
      error: 'Validation failed',
      details: error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      })),
    });
  }

  req.body = value;
  next();
}

module.exports = {
  validateBooking,
  validateCheckIn,
};
