#!/usr/bin/env bash
# Author: Nahid Hasan Rayan (NHR)
# Real parallel sessions against the booking function. Needs PGURL. Commits its own data, so run it on a scratch database only.
set -euo pipefail
: "${PGURL:?PGURL is required}"
q() { psql "$PGURL" -v ON_ERROR_STOP=1 -tAq -c "$1"; }
fail=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (expected $3, got $2)"; fail=1; fi; }

q "insert into auth.users (id, email) select ('cccccccc-0000-0000-0000-' || lpad(to_hex(n), 12, '0'))::uuid, 'c' || n || '@example.test' from generate_series(1, 12) n"
q "insert into public.appointment_slots (id, appointment_type_id, starts_at, ends_at, capacity) values
   ('dddddddd-0000-0000-0000-000000000001', 'mjiit-office-visit', now() + interval '5 days', now() + interval '5 days 15 minutes', 1),
   ('dddddddd-0000-0000-0000-000000000002', 'mjiit-office-visit', now() + interval '6 days', now() + interval '6 days 15 minutes', 3)"

# 12 students race for the last place, and 12 race for three places
for n in $(seq 1 12); do
  u="cccccccc-0000-0000-0000-$(printf '%012x' "$n")"
  ( q "select * from private.book_appointment('$u', 'mjiit-office-visit', 'dddddddd-0000-0000-0000-000000000001', 'race', null, 'race-one-key-$n')" >/dev/null 2>&1 || true ) &
  ( q "select * from private.book_appointment('$u', 'mjiit-office-visit', 'dddddddd-0000-0000-0000-000000000002', 'race', null, 'race-three-key-$n')" >/dev/null 2>&1 || true ) &
done
wait
check "one place, twelve racers: exactly one booking" "$(q "select count(*) from public.appointments where slot_id = 'dddddddd-0000-0000-0000-000000000001'")" 1
check "one place: reserved_count is 1" "$(q "select reserved_count from public.appointment_slots where id = 'dddddddd-0000-0000-0000-000000000001'")" 1
check "three places, twelve racers: exactly three bookings" "$(q "select count(*) from public.appointments where slot_id = 'dddddddd-0000-0000-0000-000000000002'")" 3
check "three places: reserved_count is 3" "$(q "select reserved_count from public.appointment_slots where id = 'dddddddd-0000-0000-0000-000000000002'")" 3

# one student double-clicks: five parallel calls with the same key
q "insert into public.appointment_slots (id, appointment_type_id, starts_at, ends_at, capacity) values ('dddddddd-0000-0000-0000-000000000003', 'mjiit-office-visit', now() + interval '7 days', now() + interval '7 days 15 minutes', 5)"
for i in 1 2 3 4 5; do
  ( q "select * from private.book_appointment('cccccccc-0000-0000-0000-00000000000c', 'mjiit-office-visit', 'dddddddd-0000-0000-0000-000000000003', 'dbl', null, 'double-click-key')" >/dev/null 2>&1 || true ) &
done
wait
check "double click: one appointment" "$(q "select count(*) from public.appointments where slot_id = 'dddddddd-0000-0000-0000-000000000003'")" 1
check "double click: one place held" "$(q "select reserved_count from public.appointment_slots where id = 'dddddddd-0000-0000-0000-000000000003'")" 1

# staff confirm and student cancel at the same moment: only one wins, the place count stays correct
aid="$(q "select id from public.appointments where slot_id = 'dddddddd-0000-0000-0000-000000000003'")"
q "insert into auth.users (id, email) values ('eeeeeeee-0000-0000-0000-000000000001', 's@example.test')"
q "insert into public.staff_roles (user_id, role, office_id) values ('eeeeeeee-0000-0000-0000-000000000001', 'utm_staff', null)"
( q "select * from private.transition_appointment('eeeeeeee-0000-0000-0000-000000000001', '$aid', 'decline', 1, 'full')" >/dev/null 2>&1 || true ) &
( q "select * from private.transition_appointment('cccccccc-0000-0000-0000-00000000000c', '$aid', 'cancel', 1)" >/dev/null 2>&1 || true ) &
wait
check "decline and cancel race: version moved once" "$(q "select version from public.appointments where id = '$aid'")" 2
check "decline and cancel race: place released once" "$(q "select reserved_count from public.appointment_slots where id = 'dddddddd-0000-0000-0000-000000000003'")" 0
[ "$fail" = 0 ] && echo "concurrency: all ok" || { echo "concurrency: FAILED"; exit 1; }
