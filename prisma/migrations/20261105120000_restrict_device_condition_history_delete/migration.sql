-- H3: Device condition history must survive device deletion attempts.
--
-- `device_condition_history` is the audit trail for every device condition
-- change (previous condition, new condition, note, who changed it, when).
-- With ON DELETE CASCADE, deleting a `devices` row silently destroyed that
-- history: the device master could be removed and with it every record of what
-- its condition had been and who changed it. No application code checked first,
-- so the loss was invisible.
--
-- This migration makes the database itself refuse that outcome. The constraint
-- is switched to ON DELETE RESTRICT, which blocks the delete and raises
-- P2003/P2014 instead of cascading. `DevicesService.remove()` additionally
-- pre-checks the row count inside an interactive transaction and returns a
-- clean 400 carrying the explicit count, so an operator is told what is
-- blocking the delete rather than receiving an opaque foreign-key error.
--
-- ON UPDATE CASCADE is preserved unchanged: it only affects a device id change,
-- which never happens in this schema (ids are cuid primary keys).

ALTER TABLE "device_condition_history" DROP CONSTRAINT IF EXISTS "device_condition_history_device_id_fkey";
ALTER TABLE "device_condition_history" ADD CONSTRAINT "device_condition_history_device_id_fkey"
  FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
