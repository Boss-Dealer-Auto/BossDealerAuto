# Content and settings design handoff

The next frontend group includes `/dev/admin/settings` (overview), `/dev/admin/settings/business` (business profile), and `/dev/admin/settings/imports` (import operations). The existing `/dev/admin/security` screen handles personal password, MFA, and sessions; it is linked separately from the account dropdown and settings overview.

The overview and two settings screens share the admin shell and tab navigation. Business and import fields are read-only design placements, with no sample values or invented policy defaults. The Prisma schema has a general `PlatformSetting` key/value model, but there is no approved business profile or import configuration API contract yet. Before enabling edits, define typed settings, validation, Super Admin authorization, audit history, and which business details become public. Confirm request routing, response targets, and customer notification rules before saving import settings.

Notification preferences and configuration audit history remain outside the current MVP design scope pending product and API decisions. Blog content management is a separate application feature, not a setting value.
