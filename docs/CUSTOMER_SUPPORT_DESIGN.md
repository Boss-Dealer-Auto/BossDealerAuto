# Customer and support operations design handoff

The `/dev/admin/support` group now has responsive Customer Directory, Customer Profile, Follow-ups, Support Cases, and After-sales screens. Super Admin and Sales/Admin Staff can navigate to the group in the design shell. The screens use shared tabs, cards, table headers, and empty states, without displaying invented customer data or claiming that actions save.

The current database has leads and import requests, but no unified customer identity, task, support case, service request, warranty, or completed handover relationship. Do not merge people by matching name, phone, or email without an approved identity and privacy policy. Live implementation needs product decisions on ownership, access to personal information, consent and communications, retention/deletion, case stages, service eligibility, coverage terms, and audit history. Add server-side role checks and dedicated APIs before enabling staff actions.
