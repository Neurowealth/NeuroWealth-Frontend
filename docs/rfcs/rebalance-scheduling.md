# RFC: User-configurable rebalance scheduling (#1405)

Status: proposed, blocked on backend support

No API accepts a cadence override today, so the frontend control only stores the choice on the device and says so.

## Backend needs

- `PUT /api/strategy` accepts an optional `rebalanceCadence` (`daily`, `weekly`, `monthly` or `null` for the default).
- `GET /api/strategy` returns it.
- The rebalancer honours it, and states which cadences each tier allows (fees rise with frequency).

## Frontend follow-up

Send the override with the strategy preference and remove the preview notice.
