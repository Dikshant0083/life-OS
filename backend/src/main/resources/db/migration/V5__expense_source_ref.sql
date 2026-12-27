-- Bank reference of an entry read from an SMS, so reading the same message twice adds it once
ALTER TABLE expenses ADD COLUMN source_ref VARCHAR(64);
CREATE UNIQUE INDEX idx_expenses_source_ref ON expenses(user_id, source_ref);
