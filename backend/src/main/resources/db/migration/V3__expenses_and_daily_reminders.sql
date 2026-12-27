CREATE TABLE expenses (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    direction VARCHAR(8) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    currency VARCHAR(8) NOT NULL DEFAULT 'INR',
    category VARCHAR(32) NOT NULL,
    note VARCHAR(160),
    spent_on DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_expenses_user_date ON expenses(user_id, spent_on);

ALTER TABLE user_preferences ADD COLUMN monthly_budget NUMERIC(14, 2);
ALTER TABLE user_preferences ADD COLUMN briefed_on DATE;
