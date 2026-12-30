-- =============================================================================
-- AeroLink sample data (local development / demo)
-- Departure times are relative to the moment the database is initialised, so
-- the timetable always lies in the future.
-- =============================================================================

INSERT INTO flights (id, flight_number, origin, origin_city, destination, destination_city,
                     departure_time, arrival_time, aircraft, total_seats, available_seats, price)
VALUES
  ('FL001', 'AL101', 'LHR', 'London',    'CMB', 'Colombo',   date_trunc('day', NOW()) + INTERVAL '7 days 08:00',  date_trunc('day', NOW()) + INTERVAL '7 days 19:00',  'Boeing 777-300ER', 300, 145,  850.00),
  ('FL002', 'AL202', 'CMB', 'Colombo',   'DXB', 'Dubai',     date_trunc('day', NOW()) + INTERVAL '8 days 10:30',  date_trunc('day', NOW()) + INTERVAL '8 days 13:45',  'Airbus A330-300',  250,  89,  420.00),
  ('FL003', 'AL303', 'DXB', 'Dubai',     'JFK', 'New York',  date_trunc('day', NOW()) + INTERVAL '9 days 23:00',  date_trunc('day', NOW()) + INTERVAL '10 days 13:00', 'Boeing 787-9',     280, 200, 1200.00),
  ('FL004', 'AL404', 'CMB', 'Colombo',   'SIN', 'Singapore', date_trunc('day', NOW()) + INTERVAL '10 days 06:00', date_trunc('day', NOW()) + INTERVAL '10 days 10:30', 'Airbus A320neo',   180,  45,  380.00),
  ('FL005', 'AL505', 'LHR', 'London',    'JFK', 'New York',  date_trunc('day', NOW()) + INTERVAL '11 days 11:00', date_trunc('day', NOW()) + INTERVAL '11 days 19:00', 'Boeing 777-300ER', 300, 175,  950.00),
  ('FL006', 'AL606', 'CMB', 'Colombo',   'MLE', 'Malé',      date_trunc('day', NOW()) + INTERVAL '12 days 09:15', date_trunc('day', NOW()) + INTERVAL '12 days 10:45', 'Airbus A320neo',   180, 120,  210.00),
  ('FL007', 'AL707', 'SIN', 'Singapore', 'SYD', 'Sydney',    date_trunc('day', NOW()) + INTERVAL '13 days 20:00', date_trunc('day', NOW()) + INTERVAL '14 days 03:50', 'Airbus A350-900',  300, 230,  690.00),
  ('FL008', 'AL808', 'CMB', 'Colombo',   'BKK', 'Bangkok',   date_trunc('day', NOW()) + INTERVAL '14 days 13:40', date_trunc('day', NOW()) + INTERVAL '14 days 18:20', 'Airbus A321neo',   200,  64,  330.00),
  ('FL009', 'AL909', 'DXB', 'Dubai',     'LHR', 'London',    date_trunc('day', NOW()) + INTERVAL '15 days 07:45', date_trunc('day', NOW()) + INTERVAL '15 days 11:35', 'Airbus A380-800',  480, 310,  560.00),
  ('FL010', 'AL110', 'CMB', 'Colombo',   'DEL', 'New Delhi', date_trunc('day', NOW()) + INTERVAL '16 days 16:10', date_trunc('day', NOW()) + INTERVAL '16 days 19:40', 'Boeing 737 MAX 8', 170,  98,  290.00)
ON CONFLICT (id) DO NOTHING;

-- Local administrator for the auth-service (email: admin@aerolink.com,
-- password: AdminPass123). Development only: change or remove before deploying.
INSERT INTO users (id, email, password_hash, first_name, last_name, role, status, email_verified)
VALUES ('USR00001', 'admin@aerolink.com',
        '$2b$10$1OETuMb060qxUgNmeWhyFeCVHl3JlM6hKvpM.dPnZ6P2ESddlm6jC',
        'AeroLink', 'Admin', 'ADMIN', 'ACTIVE', TRUE)
ON CONFLICT (email) DO NOTHING;

-- The rows above have fixed IDs, so move the sequences past them (never backwards).
SELECT setval('flight_id_seq', GREATEST((SELECT last_value FROM flight_id_seq), 10));
SELECT setval('user_id_seq', GREATEST((SELECT last_value FROM user_id_seq), 1));
