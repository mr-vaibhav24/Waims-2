-- Runnable DOWN migration 0006: Rollback Lane B domain stores persistence
DROP TABLE IF EXISTS public_event_categories CASCADE;
DROP TABLE IF EXISTS public_events CASCADE;
DROP TABLE IF EXISTS scheduling_bookings CASCADE;
DROP TABLE IF EXISTS downloads_print_catalog CASCADE;
DROP TABLE IF EXISTS cover_assets CASCADE;
DROP TABLE IF EXISTS cover_designs CASCADE;
DROP TABLE IF EXISTS acceptance_certificates CASCADE;
DROP TABLE IF EXISTS publishing_orders CASCADE;
DROP TABLE IF EXISTS agreement_acceptances CASCADE;
DROP TABLE IF EXISTS publishing_agreement_versions CASCADE;
DROP TABLE IF EXISTS uploaded_manuscripts CASCADE;
DROP TABLE IF EXISTS edit_ticket_contexts CASCADE;
DROP TABLE IF EXISTS edit_trail_entries CASCADE;
DROP TABLE IF EXISTS edit_suggestions CASCADE;
DROP TABLE IF EXISTS editorial_desk_tickets CASCADE;
