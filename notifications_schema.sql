-- ============================================
-- Order Status Notifications Database Schema
-- ZellaMart Marketplace
-- ============================================

-- ============================================
-- 1. NOTIFICATIONS TABLE
-- Stores notifications for users when order status changes
-- ============================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  order_id integer REFERENCES public.orders(id) ON DELETE CASCADE,
  is_read boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_order_id ON public.notifications(order_id);

-- ============================================
-- 2. FUNCTION: notify_order_status_change
-- Creates notification when order status changes
-- ============================================

CREATE OR REPLACE FUNCTION notify_order_status_change()
RETURNS TRIGGER AS $$
DECLARE
  buyer_name text;
  vendor_name text;
BEGIN
  -- Only trigger when the status changes
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    -- Get buyer and vendor names for a more descriptive message
    SELECT firstname || ' ' || lastname INTO buyer_name
    FROM public.users WHERE id = NEW.user_id;

    SELECT firstname || ' ' || lastname INTO vendor_name
    FROM public.users WHERE id = NEW.vendor_id;

    -- Insert notification for the buyer
    INSERT INTO public.notifications (user_id, vendor_id, title, message, order_id)
    VALUES (
      NEW.user_id,
      NEW.vendor_id,
      'Order Status Updated',
      format(
        'Hi %s, your order #%s has been updated to "%s" by vendor %s.',
        COALESCE(buyer_name, 'Customer'),
        NEW.id,
        NEW.status,
        COALESCE(vendor_name, 'Vendor')
      ),
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 3. TRIGGER: on_order_status_update
-- Triggers notification creation on order status update
-- ============================================

DROP TRIGGER IF EXISTS on_order_status_update ON public.orders;

CREATE TRIGGER on_order_status_update
AFTER UPDATE ON public.orders
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION notify_order_status_change();

-- ============================================
-- 4. ENABLE REALTIME
-- Enable real-time updates for notifications
-- ============================================

-- Enable realtime for notifications table
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- ============================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own notifications
CREATE POLICY "Users can view their own notifications"
ON public.notifications FOR SELECT
USING (auth.uid() = user_id);

-- Policy: Users can update their own notifications (to mark as read)
CREATE POLICY "Users can update their own notifications"
ON public.notifications FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Note: Insertions are handled by the trigger, so no INSERT policy is needed for users

