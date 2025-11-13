-- ============================================
-- Real-time Chat System Database Schema
-- ZellaMart Marketplace
-- ============================================

-- ============================================
-- 1. CONVERSATIONS TABLE
-- Stores private chat sessions between two users
-- ============================================

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user1_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user2_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_message TEXT,
  last_message_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT unique_conversation UNIQUE (user1_id, user2_id),
  CONSTRAINT no_self_conversation CHECK (user1_id != user2_id)
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_conversations_user1 ON conversations(user1_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user2 ON conversations(user2_id);
CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);

-- ============================================
-- 2. MESSAGES TABLE
-- Stores all messages exchanged between users
-- ============================================

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT content_not_empty CHECK (length(trim(content)) > 0)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON messages(conversation_id, is_read) WHERE is_read = FALSE;

-- ============================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on both tables
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- ============================================
-- CONVERSATIONS POLICIES
-- ============================================

-- Users can select conversations where they are a participant
CREATE POLICY "Users can view their conversations"
ON conversations FOR SELECT
USING (
  auth.uid() = user1_id OR auth.uid() = user2_id
);

-- Users can insert conversations where they are user1
CREATE POLICY "Users can create conversations"
ON conversations FOR INSERT
WITH CHECK (
  auth.uid() = user1_id
);

-- Users can update conversations where they are a participant (for last_message)
CREATE POLICY "Users can update their conversations"
ON conversations FOR UPDATE
USING (
  auth.uid() = user1_id OR auth.uid() = user2_id
)
WITH CHECK (
  auth.uid() = user1_id OR auth.uid() = user2_id
);

-- ============================================
-- MESSAGES POLICIES
-- ============================================

-- Users can view messages from conversations they participate in
CREATE POLICY "Users can view messages in their conversations"
ON messages FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM conversations
    WHERE conversations.id = messages.conversation_id
    AND (conversations.user1_id = auth.uid() OR conversations.user2_id = auth.uid())
  )
);

-- Users can send messages to conversations they participate in
CREATE POLICY "Users can send messages"
ON messages FOR INSERT
WITH CHECK (
  auth.uid() = sender_id
  AND EXISTS (
    SELECT 1 FROM conversations
    WHERE conversations.id = messages.conversation_id
    AND (conversations.user1_id = auth.uid() OR conversations.user2_id = auth.uid())
  )
);

-- Users can update their own messages (for read receipts)
CREATE POLICY "Users can update messages"
ON messages FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM conversations
    WHERE conversations.id = messages.conversation_id
    AND (conversations.user1_id = auth.uid() OR conversations.user2_id = auth.uid())
  )
);

-- ============================================
-- 4. FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update conversation updated_at and last_message
CREATE OR REPLACE FUNCTION update_conversation_on_message()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE conversations
  SET 
    updated_at = NOW(),
    last_message = NEW.content,
    last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update conversation when message is inserted
CREATE TRIGGER trigger_update_conversation_on_message
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION update_conversation_on_message();

-- ============================================
-- 5. ENABLE REALTIME
-- ============================================

-- Enable realtime for messages table
ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- Enable realtime for conversations table (optional, for conversation list updates)
ALTER PUBLICATION supabase_realtime ADD TABLE conversations;

-- ============================================
-- 6. HELPERS VIEW (Optional)
-- ============================================

-- View to get conversations with participant info
CREATE OR REPLACE VIEW conversations_with_participants AS
SELECT 
  c.*,
  u1.firstname || ' ' || u1.lastname AS user1_name,
  u1.profileimageurl AS user1_avatar,
  u2.firstname || ' ' || u2.lastname AS user2_name,
  u2.profileimageurl AS user2_avatar
FROM conversations c
LEFT JOIN users u1 ON c.user1_id = u1.id
LEFT JOIN users u2 ON c.user2_id = u2.id;

-- ============================================
-- NOTES:
-- ============================================
-- 1. Make sure you've enabled Realtime in Supabase Dashboard
-- 2. Run this SQL in your Supabase SQL Editor
-- 3. The auth.uid() function requires Supabase Auth
-- 4. Adjust table/column names to match your existing schema if different
-- ============================================

