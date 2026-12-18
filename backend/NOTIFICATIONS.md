# RecycleX Day 4 Notifications

The Day 4 notification system provides authenticated, recipient-scoped in-app notifications. It also stores notification preferences and device tokens so an FCM/APNs provider can be added later.

## Authentication

Every endpoint requires an active account and a bearer access token:

```http
Authorization: Bearer <access-token>
```

All supported RecycleX roles may use their own notification resources. The server derives the recipient from the verified access token; clients cannot choose a recipient.

## Model

`Notification` stores:

- `recipientId`
- `title` and `message`
- `type`: `PICKUP_CREATED`, `PICKUP_ASSIGNED`, `PICKUP_ACCEPTED`, `PICKUP_IN_PROGRESS`, `PICKUP_COMPLETED`, `PICKUP_CANCELLED`, or `GENERAL`
- optional `relatedResourceId` and `relatedResourceType` (`Collection`)
- `read`
- server-generated `dedupeKey`
- `createdAt` and `updatedAt`

Indexes cover recipient/date, recipient/read/date, recipient/type/date, and the recipient/event deduplication key.

Notification preferences are stored separately with these defaults:

```json
{
  "pickupNotifications": true,
  "promotionalNotifications": false
}
```

Server-created pickup notifications honor `pickupNotifications`; `GENERAL` notifications honor `promotionalNotifications`. Internal deduplication keys are excluded from API responses.

Device tokens are stored separately. Provider tokens are excluded from normal Mongoose projections and are never returned by the API. A token already registered to another account is rejected with `409`, and at most one active token is allowed per user/device installation.

## Endpoints

Base path: `/api/v1/notifications`

### Notifications

`GET /`

Query parameters:

- `page`: integer, default `1`
- `limit`: integer from `1` to `100`, default `20`
- `read`: `true` or `false`
- `type`: one of the notification types above

Example response:

```json
{
  "success": true,
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 },
  "timestamp": "2026-12-17T00:00:00.000Z"
}
```

`PATCH /:id/read` marks one notification as read. A notification owned by another user returns `404`.

`PATCH /read-all` marks all unread notifications for the authenticated user as read and returns:

```json
{ "success": true, "data": { "updatedCount": 2 } }
```

`GET /unread-count` returns `{ "data": { "count": 2 } }` for the authenticated user.

### Preferences

`GET /preferences` returns the two supported preference fields.

`PATCH /preferences` accepts only the following strict body fields:

```json
{
  "pickupNotifications": true,
  "promotionalNotifications": false
}
```

Unknown user fields, role fields, and empty updates are rejected.

### Device tokens

`POST /device-token` accepts:

```json
{
  "token": "provider-token-from-the-device",
  "platform": "ANDROID",
  "deviceId": "optional-installation-id"
}
```

`platform` must be `ANDROID`, `IOS`, or `WEB`. Tokens are validated, upserted without duplicates, and never returned. When a `deviceId` is supplied, an older active token for the same user and installation is deactivated.

## Pickup triggers

Notification creation is server-side and is integrated into `CollectionService`:

| Event | Recipients |
|---|---|
| Pickup created | Customer |
| Collector assigned | Customer and assigned collector |
| Pickup accepted | Customer |
| Pickup moves to `IN_PROGRESS` | Customer |
| Pickup completed | Customer |
| Pickup cancelled | Customer and assigned collector, when applicable |

Repeated assignment requests and repeated event keys are deduplicated. Existing pickup operations are completed before notifications are attempted. Notification failures are logged and do not turn a successful pickup operation into a failed request.

## Security rules

- Authentication and active-account checks apply to every route.
- Notification filters always include the authenticated `recipientId`.
- Mark-read and mark-all operations cannot affect another user.
- Preferences are upserted only for the authenticated user and accept a strict allowlist.
- Device tokens are not exposed through notification responses or any read endpoint.
- Pagination is capped at 100 records per request.
- Notification creation is not exposed as a public API operation.

## Postman

Import [`postman/RecycleX_Day4_Notifications.postman_collection.json`](postman/RecycleX_Day4_Notifications.postman_collection.json), set `accessToken` to an active user's access token, and run the requests under the `Notifications`, `Notification Preferences`, and `Device Tokens` folders. Run `Get all notifications` first if you want the collection to populate `notificationId` automatically.

## Push delivery limitation

Day 4 includes a `PushNotificationProvider` abstraction and an inert provider. In-app persistence works independently. No Firebase or APNs credentials are configured, no provider secrets are hardcoded, and the backend does not claim to deliver push notifications until a real provider is configured and tested.
