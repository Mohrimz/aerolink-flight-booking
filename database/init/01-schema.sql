-- =============================================================================
-- AeroLink PostgreSQL schema
-- -----------------------------------------------------------------------------
-- All services share one database (aerolink_db) but each service owns its own
-- tables. Foreign keys are only declared inside a service boundary; references
-- across services (e.g. bookings -> flights) are kept as plain IDs so services
-- can evolve and be deployed independently.
--
-- Docker Compose applies this file automatically on the first start of the
-- postgres container (docker-entrypoint-initdb.d). For Amazon RDS run:
--   psql "host=<RDS_ENDPOINT> dbname=aerolink_db user=aerolink sslmode=require" \
--        -f database/init/01-schema.sql -f database/init/02-seed.sql
-- =============================================================================

-- Readable IDs such as BK00001 are numbered by sequences: two requests that arrive at the
-- same moment never get the same number, and numbers are not reused after a delete.
CREATE SEQUENCE IF NOT EXISTS flight_id_seq;
CREATE SEQUENCE IF NOT EXISTS booking_id_seq;
CREATE SEQUENCE IF NOT EXISTS baggage_tag_seq;
CREATE SEQUENCE IF NOT EXISTS payment_id_seq;
CREATE SEQUENCE IF NOT EXISTS user_id_seq;
CREATE SEQUENCE IF NOT EXISTS notification_id_seq;

-- ---------------------------------------------------------------- flight-service
CREATE TABLE IF NOT EXISTS flights (
    id               VARCHAR(20)   PRIMARY KEY,                  -- FL001
    flight_number    VARCHAR(10)   NOT NULL UNIQUE,              -- AL101
    airline          VARCHAR(100)  NOT NULL DEFAULT 'AeroLink Airways',
    origin           VARCHAR(10)   NOT NULL,                     -- IATA code
    origin_city      VARCHAR(100),
    destination      VARCHAR(10)   NOT NULL,
    destination_city VARCHAR(100),
    departure_time   TIMESTAMPTZ   NOT NULL,
    arrival_time     TIMESTAMPTZ   NOT NULL,
    duration_minutes INTEGER GENERATED ALWAYS AS
                     ((EXTRACT(EPOCH FROM (arrival_time - departure_time)) / 60)::INTEGER) STORED,
    aircraft         VARCHAR(100)  NOT NULL DEFAULT 'TBD',
    total_seats      INTEGER       NOT NULL CHECK (total_seats > 0),
    available_seats  INTEGER       NOT NULL CHECK (available_seats >= 0),
    price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    currency         CHAR(3)       NOT NULL DEFAULT 'USD',
    status           VARCHAR(20)   NOT NULL DEFAULT 'SCHEDULED',
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT flights_seats_within_capacity CHECK (available_seats <= total_seats),
    CONSTRAINT flights_arrival_after_departure CHECK (arrival_time > departure_time)
);

CREATE INDEX IF NOT EXISTS idx_flights_route ON flights (origin, destination);
CREATE INDEX IF NOT EXISTS idx_flights_departure ON flights (departure_time);

-- --------------------------------------------------------------- booking-service
CREATE TABLE IF NOT EXISTS bookings (
    id              VARCHAR(20)   PRIMARY KEY,                   -- BK00001
    flight_id       VARCHAR(20)   NOT NULL,
    flight_number   VARCHAR(10)   NOT NULL,
    passenger_name  VARCHAR(200)  NOT NULL,
    passenger_email VARCHAR(255)  NOT NULL,
    passenger_phone VARCHAR(30),
    seat_number     VARCHAR(10),
    total_amount    NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
    status          VARCHAR(20)   NOT NULL DEFAULT 'CONFIRMED'
                    CHECK (status IN ('CONFIRMED', 'CHECKED_IN', 'CANCELLED')),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    cancelled_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bookings_email  ON bookings (passenger_email);
CREATE INDEX IF NOT EXISTS idx_bookings_flight ON bookings (flight_id);

-- One passenger per seat. Cancelling a booking frees its seat again.
CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_seat ON bookings (flight_id, seat_number)
    WHERE status <> 'CANCELLED';

CREATE TABLE IF NOT EXISTS baggage (
    tag_id           VARCHAR(40)  PRIMARY KEY,                   -- BAG-AL101-001
    booking_id       VARCHAR(20)  NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
    flight_id        VARCHAR(20)  NOT NULL,
    weight_kg        NUMERIC(5,2) NOT NULL CHECK (weight_kg > 0 AND weight_kg <= 50),
    baggage_type     VARCHAR(20)  NOT NULL CHECK (baggage_type IN ('CHECKED', 'CARRY_ON', 'OVERSIZED')),
    status           VARCHAR(20)  NOT NULL DEFAULT 'CHECKED_IN'
                     CHECK (status IN ('CHECKED_IN', 'SECURITY_SCAN', 'LOADED', 'IN_TRANSIT',
                                       'ARRIVED', 'COLLECTED', 'LOST')),
    current_location VARCHAR(100),
    checked_in_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_scanned_at  TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_baggage_booking ON baggage (booking_id);
CREATE INDEX IF NOT EXISTS idx_baggage_flight  ON baggage (flight_id);

-- --------------------------------------------------------------- payment-service
-- Only the last four digits and brand of a card are stored, plus a SHA-256 hash
-- of the cardholder name. Full PAN, expiry and CVV are never persisted.
CREATE TABLE IF NOT EXISTS payments (
    id                    VARCHAR(20)   PRIMARY KEY,             -- PAY00001
    booking_id            VARCHAR(20)   NOT NULL,
    amount                NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    currency              CHAR(3)       NOT NULL DEFAULT 'USD',
    status                VARCHAR(20)   NOT NULL
                          CHECK (status IN ('COMPLETED', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED')),
    payment_method        VARCHAR(20)   NOT NULL DEFAULT 'CARD',
    card_last_four        CHAR(4),
    card_brand            VARCHAR(20),
    card_holder_hash      CHAR(64),
    transaction_reference VARCHAR(50),
    idempotency_key       VARCHAR(100)  UNIQUE,
    failure_reason        TEXT,
    refunded_amount       NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
    processed_at          TIMESTAMPTZ,
    refunded_at           TIMESTAMPTZ,
    created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT payments_refund_within_amount CHECK (refunded_amount <= amount)
);

CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments (booking_id);

-- ------------------------------------------------------------------ auth-service
CREATE TABLE IF NOT EXISTS users (
    id             VARCHAR(20)  PRIMARY KEY,                     -- USR00001
    email          VARCHAR(255) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,                        -- bcrypt
    first_name     VARCHAR(100) NOT NULL,
    last_name      VARCHAR(100) NOT NULL,
    phone          VARCHAR(30),
    role           VARCHAR(20)  NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'ADMIN')),
    status         VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    email_verified BOOLEAN      NOT NULL DEFAULT FALSE,
    last_login_at  TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         BIGSERIAL    PRIMARY KEY,
    user_id    VARCHAR(20)  NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token      VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    revoked    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id);

-- ---------------------------------------------------------- notification-service
CREATE TABLE IF NOT EXISTS notifications (
    id                 VARCHAR(20)  PRIMARY KEY,                 -- NOT00001
    event_type         VARCHAR(50)  NOT NULL,                    -- e.g. booking.created
    channel            VARCHAR(10)  NOT NULL CHECK (channel IN ('EMAIL', 'SMS')),
    recipient_email    VARCHAR(255),
    recipient_phone    VARCHAR(30),
    subject            VARCHAR(255),
    body               TEXT         NOT NULL,
    status             VARCHAR(20)  NOT NULL DEFAULT 'SENT',
    related_booking_id VARCHAR(20),
    related_flight_id  VARCHAR(20),
    payload            JSONB        NOT NULL DEFAULT '{}'::jsonb,
    sent_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_email   ON notifications (recipient_email);
CREATE INDEX IF NOT EXISTS idx_notifications_booking ON notifications (related_booking_id);
