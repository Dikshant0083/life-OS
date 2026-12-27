-- A member can be a real account. That person sees and edits the group too.
ALTER TABLE group_members ADD COLUMN user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE group_members ADD COLUMN invite_code VARCHAR(8);
UPDATE group_members SET user_id = (SELECT g.user_id FROM friend_groups g WHERE g.id = group_members.group_id) WHERE is_me;
UPDATE group_members SET name = (SELECT LEFT(u.full_name, 60) FROM users u WHERE u.id = group_members.user_id) WHERE is_me;
ALTER TABLE group_members DROP COLUMN is_me;
CREATE UNIQUE INDEX idx_group_members_user ON group_members(user_id, group_id);
CREATE UNIQUE INDEX idx_group_members_invite ON group_members(invite_code);

ALTER TABLE verification_tokens ADD COLUMN failed_attempts INTEGER DEFAULT 0 NOT NULL;

-- Reminders ring from the phone itself now, not from server pushes
DROP TABLE device_tokens;
