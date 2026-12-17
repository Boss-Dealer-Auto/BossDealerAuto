CREATE TABLE app_notifications (
 id UUID PRIMARY KEY, audience TEXT NOT NULL CHECK (audience IN ('staff','customer')),
 recipient TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL, href TEXT NOT NULL,
 event_key TEXT NOT NULL, read_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE (audience, recipient, event_key)
);
CREATE INDEX app_notifications_inbox ON app_notifications (audience, recipient, created_at DESC);
