// payment-service/src/validators.js
// Input validation for payment requests

const Joi = require('joi');

const paymentSchema = Joi.object({
  bookingId: Joi.string()
    .pattern(/^BK\d{5,}$/)
    .required()
    .messages({ 'string.pattern.base': 'Booking ID must be in format BK##### (e.g., BK00001)' }),
  amount: Joi.number().positive().precision(2).max(99999.99).required(),
  currency: Joi.string().length(3).uppercase().default('USD'),
  paymentMethod: Joi.string().valid('CARD', 'WALLET', 'BANK_TRANSFER').default('CARD'),
  cardNumber: Joi.string()
    .pattern(/^[\d\s]{13,23}$/)
    .required()
    .messages({ 'string.pattern.base': 'Card number must be 13-19 digits' }),
  cardHolder: Joi.string()
    .min(2)
    .max(200)
    .pattern(/^[a-zA-Z\s\-'.]+$/)
    .required(),
  cardExpiry: Joi.string()
    .pattern(/^(0[1-9]|1[0-2])\/\d{2}$/)
    .required()
    .messages({ 'string.pattern.base': 'Expiry must be MM/YY format' }),
  cardCvv: Joi.string()
    .pattern(/^\d{3,4}$/)
    .required()
    .messages({ 'string.pattern.base': 'CVV must be 3 or 4 digits' }),
  idempotencyKey: Joi.string().min(10).max(100).optional(),
});

const refundSchema = Joi.object({
  amount: Joi.number().positive().precision(2).optional(),
  reason: Joi.string().max(500).optional(),
});

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map((d) => ({ field: d.path.join('.'), message: d.message })),
      });
    }
    req.body = value;
    next();
  };
}

module.exports = {
  validatePayment: validate(paymentSchema),
  validateRefund: validate(refundSchema),
};
