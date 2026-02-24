# End of Day Payment Reconciliation App

A lightweight web app for staff to reconcile daily payment totals between:

- Payment terminal totals
- Customer management software totals

## Supported payment methods

- Cash
- Insurance Cheques
- Visa
- Mastercard
- American Express
- Debit
- Rotessa PAD

## Features

- Side-by-side entry of terminal vs software amounts for each payment method
- Automatic per-method difference calculation
- Overall totals and day-level difference summary
- Status panel that highlights any mismatches
- Save each day as a closing record and keep a local review history
- Management review table to load prior closings and delete old records

## Run locally

Because this is a static app, any simple static server works:

```bash
python -m http.server 4173
```

Then open `http://localhost:4173`.
