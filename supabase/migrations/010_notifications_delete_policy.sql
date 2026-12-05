-- =========================================================
-- CollabLab Migration 010: Allow users to delete own notifications
-- =========================================================

drop policy if exists "Delete own notifications" on public.notifications;
create policy "Delete own notifications"
on public.notifications for delete
to authenticated
using (user_id = (select auth.uid()));
