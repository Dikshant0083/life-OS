CREATE TABLE focus_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    minutes INTEGER NOT NULL,
    finished_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_focus_user_finished ON focus_sessions(user_id, finished_at);

CREATE TABLE habits (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_habits_user ON habits(user_id);

CREATE TABLE habit_checks (
    id UUID PRIMARY KEY,
    habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    checked_on DATE NOT NULL,
    CONSTRAINT uq_habit_check UNIQUE (habit_id, checked_on)
);

CREATE TABLE day_notes (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    noted_on DATE NOT NULL,
    top_task_ids VARCHAR(120),
    mood VARCHAR(8),
    note VARCHAR(1000),
    CONSTRAINT uq_day_note UNIQUE (user_id, noted_on)
);

CREATE TABLE bill_files (
    id UUID PRIMARY KEY,
    bill_id UUID NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
    content_type VARCHAR(32) NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_bill_files_bill ON bill_files(bill_id);

-- A group of friends who share costs. With dates it is a trip.
CREATE TABLE friend_groups (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    destination VARCHAR(80),
    start_date DATE,
    end_date DATE,
    currency VARCHAR(8) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_friend_groups_user ON friend_groups(user_id);

CREATE TABLE group_members (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES friend_groups(id) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL,
    upi_id VARCHAR(140),
    is_me BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_group_members_group ON group_members(group_id);

CREATE TABLE group_expenses (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES friend_groups(id) ON DELETE CASCADE,
    paid_by UUID NOT NULL REFERENCES group_members(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    spent_on DATE NOT NULL,
    settlement BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_group_expenses_group ON group_expenses(group_id);

CREATE TABLE group_shares (
    id UUID PRIMARY KEY,
    expense_id UUID NOT NULL REFERENCES group_expenses(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES group_members(id) ON DELETE CASCADE,
    amount NUMERIC(14, 2) NOT NULL
);
CREATE INDEX idx_group_shares_expense ON group_shares(expense_id);

CREATE TABLE trip_items (
    id UUID PRIMARY KEY,
    group_id UUID NOT NULL REFERENCES friend_groups(id) ON DELETE CASCADE,
    kind VARCHAR(8) NOT NULL,
    title VARCHAR(160) NOT NULL,
    planned_on DATE,
    done BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_trip_items_group ON trip_items(group_id);
