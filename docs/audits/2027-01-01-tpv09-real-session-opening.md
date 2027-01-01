# TPV-09 real session-opening integration — 2027-01-01

The persistent TPV-09 integration test now starts by invoking the real `abrirSesionCaja` WebMethod with the current Madrid session identifier and a zero opening fund. It no longer inserts a synthetic open-session record directly into the repository.

After opening, the test continues with three separate tenders (cash, external card and Bizum), persistent read-back of each state transition, and Ticket Z rejection/success assertions.

The test uses local Wix CMS and eCommerce doubles only. It does not write to the Wix tenant, initiate payment collection, notify customers or emit AEAT records. CI is offline integration evidence and does not prove Wix Runtime behavior.
