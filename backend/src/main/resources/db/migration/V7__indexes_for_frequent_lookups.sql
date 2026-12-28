-- Read on every chat message, bills screen and reminder update; without these the whole table is searched
CREATE INDEX idx_ai_messages_user ON ai_messages(user_id, role, created_at);
CREATE INDEX idx_ai_conversations_user ON ai_conversations(user_id, created_at);
CREATE INDEX idx_bill_payments_user ON bill_payments(user_id, paid_at);
CREATE INDEX idx_task_reminders_task ON task_reminders(task_id);
