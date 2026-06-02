import pg from 'pg';

export const handler = async () => {
  const client = new pg.Client({
    host: process.env.DB_HOST,
    port: 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();

    const flights = await client.query('SELECT COUNT(*) FROM flights');
    const bookings = await client.query('SELECT COUNT(*) FROM bookings');
    const confirmed = await client.query("SELECT COUNT(*) FROM bookings WHERE status = 'CONFIRMED'");
    const revenue = await client.query(
      "SELECT COALESCE(SUM(total_amount),0) AS total FROM bookings WHERE status IN ('CONFIRMED','CHECKED_IN')"
    );

    const summary = {
      generatedAt: new Date().toISOString(),
      totalFlights: parseInt(flights.rows[0].count),
      totalBookings: parseInt(bookings.rows[0].count),
      confirmedBookings: parseInt(confirmed.rows[0].count),
      totalRevenue: parseFloat(revenue.rows[0].total),
    };

    console.log('📊 AeroLink Daily Summary:', JSON.stringify(summary, null, 2));

    return { statusCode: 200, body: JSON.stringify(summary) };
  } catch (err) {
    console.error('Report generation failed:', err.message);
    throw err;
  } finally {
    await client.end();
  }
};