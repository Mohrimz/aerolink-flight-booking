// payment-service/src/utils/paymentUtils.js
// PCI-DSS compliant payment utilities
// Task 3: Encryption and secure handling of cardholder data

const crypto = require('crypto');
const CryptoJS = require('crypto-js');

const ENCRYPTION_KEY = process.env.PAYMENT_ENCRYPTION_KEY || 'fallback-key-do-not-use';

/**
 * Detect card brand from card number (Luhn-like prefix matching).
 * No card data is stored — only the brand.
 */
function detectCardBrand(cardNumber) {
  const cleanNumber = cardNumber.replace(/\s/g, '');
  
  if (/^4/.test(cleanNumber)) return 'VISA';
  if (/^5[1-5]/.test(cleanNumber)) return 'MASTERCARD';
  if (/^3[47]/.test(cleanNumber)) return 'AMEX';
  if (/^6(?:011|5)/.test(cleanNumber)) return 'DISCOVER';
  return 'UNKNOWN';
}

/**
 * Get last 4 digits of card (the only digit storage allowed under PCI-DSS).
 */
function getLastFourDigits(cardNumber) {
  const clean = cardNumber.replace(/\s/g, '');
  return clean.slice(-4);
}

/**
 * Luhn algorithm — validates card number checksum.
 * Industry-standard card number validation.
 */
function isValidCardNumber(cardNumber) {
  const clean = cardNumber.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(clean)) return false;
  
  let sum = 0;
  let isEven = false;
  
  for (let i = clean.length - 1; i >= 0; i--) {
    let digit = parseInt(clean.charAt(i), 10);
    if (isEven) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    isEven = !isEven;
  }
  
  return sum % 10 === 0;
}

/**
 * Hash the cardholder name (one-way) for fraud detection without storing PII.
 */
function hashCardholderName(name) {
  return crypto.createHash('sha256').update(name.toUpperCase().trim()).digest('hex');
}

/**
 * Encrypt sensitive data (e.g., temporary card storage during processing).
 * In production, this happens in a tokenization service (e.g., Stripe Vault).
 */
function encryptData(data) {
  return CryptoJS.AES.encrypt(data, ENCRYPTION_KEY).toString();
}

function decryptData(encrypted) {
  const bytes = CryptoJS.AES.decrypt(encrypted, ENCRYPTION_KEY);
  return bytes.toString(CryptoJS.enc.Utf8);
}

/**
 * Generate a unique transaction reference (like real payment processors).
 */
function generateTransactionRef() {
  return `TXN-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Mocked payment processor call.
 * In production: would call Stripe, PayPal, or similar.
 * 
 * Behavior:
 *   - Card "4242 4242 4242 4242" → always succeeds (test card)
 *   - Card "4000 0000 0000 0002" → always declined (test card)
 *   - Other valid cards → succeed 95% of the time (simulates real-world)
 */
async function processPaymentWithGateway(cardNumber, amount) {
  // Simulate network delay (real gateways take 1-3 seconds)
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));
  
  const clean = cardNumber.replace(/\s/g, '');
  
  // Test card: always succeeds
  if (clean === '4242424242424242') {
    return {
      success: true,
      transactionRef: generateTransactionRef(),
      processedAt: new Date().toISOString()
    };
  }
  
  // Test card: always declined
  if (clean === '4000000000000002') {
    return {
      success: false,
      error: 'CARD_DECLINED',
      message: 'Card declined by issuing bank'
    };
  }
  
  // Random 5% failure for realism
  if (Math.random() < 0.05) {
    return {
      success: false,
      error: 'INSUFFICIENT_FUNDS',
      message: 'Insufficient funds'
    };
  }
  
  // Otherwise, success
  return {
    success: true,
    transactionRef: generateTransactionRef(),
    processedAt: new Date().toISOString()
  };
}

module.exports = {
  detectCardBrand,
  getLastFourDigits,
  isValidCardNumber,
  hashCardholderName,
  encryptData,
  decryptData,
  generateTransactionRef,
  processPaymentWithGateway
};