// notification-service/src/services/notificationService.js
// Notification senders — in production these would call SendGrid, Twilio, etc.

const pool = require('../db');

/**
 * Send an email notification.
 * In production: would call SendGrid, AWS SES, or similar.
 * For this assignment: logs the email and stores in DB.
 */
async function sendEmail({ to, subject, body, eventType, relatedBookingId, relatedFlightId, payload }) {
  // Mock the email sending (in production, replace with real SDK call)
  console.log('\n📧 ═══════════════════════════════════════════');
  console.log(`📧  EMAIL NOTIFICATION`);
  console.log(`📧  To:      ${to}`);
  console.log(`📧  Subject: ${subject}`);
  console.log(`📧  Body:`);
  body.split('\n').forEach(line => console.log(`📧    ${line}`));
  console.log('📧 ═══════════════════════════════════════════\n');
  
  // Store in database for history
  try {
    const countResult = await pool.query('SELECT COUNT(*) FROM notifications');
    const notificationId = `NOT${String(parseInt(countResult.rows[0].count) + 1).padStart(5, '0')}`;
    
    await pool.query(
      `INSERT INTO notifications 
       (id, event_type, recipient_email, subject, body, channel, status, related_booking_id, related_flight_id, payload)
       VALUES ($1, $2, $3, $4, $5, 'EMAIL', 'SENT', $6, $7, $8)`,
      [notificationId, eventType, to, subject, body, relatedBookingId || null, relatedFlightId || null, JSON.stringify(payload || {})]
    );
    
    return { success: true, notificationId };
  } catch (err) {
    console.error('Failed to store notification:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Send an SMS notification (mocked).
 */
async function sendSMS({ to, body, eventType, payload }) {
  console.log('\n📱 ═══════════════════════════════════════════');
  console.log(`📱  SMS NOTIFICATION`);
  console.log(`📱  To:   ${to}`);
  console.log(`📱  Body: ${body}`);
  console.log('📱 ═══════════════════════════════════════════\n');
  
  try {
    const countResult = await pool.query('SELECT COUNT(*) FROM notifications');
    const notificationId = `NOT${String(parseInt(countResult.rows[0].count) + 1).padStart(5, '0')}`;
    
    await pool.query(
      `INSERT INTO notifications 
       (id, event_type, recipient_phone, body, channel, status, payload)
       VALUES ($1, $2, $3, $4, 'SMS', 'SENT', $5)`,
      [notificationId, eventType, to, body, JSON.stringify(payload || {})]
    );
    
    return { success: true, notificationId };
  } catch (err) {
    console.error('Failed to store SMS:', err.message);
    return { success: false, error: err.message };
  }
}

module.exports = { sendEmail, sendSMS };