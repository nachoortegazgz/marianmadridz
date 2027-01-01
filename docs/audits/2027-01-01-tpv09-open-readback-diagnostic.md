# TPV session-opening read-back diagnostic — 2027-01-01

This offline test branch instruments the TPV-09 session-opening assertion with a safe, allowlisted snapshot of the local Wix CMS test double. It records only collection names, IDs, operation/session markers and projection status fields needed to identify which of the four post-write read-backs fails.

No tenant data, secrets, payment credentials, external payment collection, customer notifications or AEAT remittance are used.
