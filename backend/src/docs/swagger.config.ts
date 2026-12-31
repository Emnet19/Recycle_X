import { Request, Response } from 'express';

export const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'RecycleX API Documentation (Day 1 + Day 2 + Day 3 + Day 4)',
    version: '1.3.0',
    description:
      'RecycleX Authentication, RBAC, Account Approval, Password Recovery, Audit Logging, Pickup Requests, Collector Operations, Company Records, Notifications & Administrative APIs',
  },
  servers: [
    {
      url: '/api/v1',
      description: 'API v1 Base Endpoint',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'API & Database Health Check',
        responses: {
          '200': { description: 'API and MongoDB connected' },
          '503': { description: 'MongoDB disconnected' },
        },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register Customer, Collector, or Company account (Admin forbidden)',
        responses: {
          '201': { description: 'Registered' },
          '400': { description: 'Validation error' },
          '403': { description: 'Admin self-registration forbidden' },
          '409': { description: 'Duplicate email or phone number' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate active user and issue access + refresh tokens',
        responses: {
          '200': { description: 'Authenticated' },
          '401': { description: 'Invalid credentials or account locked' },
          '403': { description: 'Account pending approval, rejected, suspended, or deactivated' },
        },
      },
    },
    '/auth/email-verification/verify': {
      post: {
        summary: 'Verify an email address with a single-use token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } },
            },
          },
        },
        responses: {
          '200': { description: 'Email verified' },
          '400': { description: 'Invalid, expired, or reused token' },
          '429': { description: 'Too many verification attempts' },
        },
      },
    },
    '/auth/email-verification/resend': {
      post: {
        summary: 'Request an email-verification message',
        description: 'Always returns the same generic response to prevent account enumeration.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } },
            },
          },
        },
        responses: {
          '200': { description: 'Generic verification response' },
          '400': { description: 'Validation error' },
          '429': { description: 'Too many verification attempts' },
        },
      },
    },
    '/auth/password-reset/request': {
      post: {
        summary: 'Request a password-reset email',
        description: 'Always returns the same generic response whether or not the email exists.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } } },
        },
        responses: {
          '200': { description: 'Generic password-reset response' },
          '400': { description: 'Validation error' },
          '429': { description: 'Too many reset requests' },
        },
      },
    },
    '/auth/password-reset/validate': {
      post: {
        summary: 'Validate a password-reset token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } } } },
        },
        responses: {
          '200': { description: 'Token is valid' },
          '400': { description: 'Invalid or expired token' },
          '429': { description: 'Too many reset attempts' },
        },
      },
    },
    '/auth/password-reset/reset': {
      post: {
        summary: 'Reset a password with a valid single-use token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['token', 'newPassword'], properties: { token: { type: 'string' }, newPassword: { type: 'string', format: 'password', minLength: 12 } } } } },
        },
        responses: {
          '200': { description: 'Password reset and existing sessions revoked' },
          '400': { description: 'Invalid token or password validation error' },
          '429': { description: 'Too many reset attempts' },
        },
      },
    },
    '/auth/refresh-token': {
      post: {
        summary: 'Rotate refresh token and issue a fresh token pair',
        responses: {
          '200': { description: 'Tokens rotated' },
          '401': { description: 'Invalid, expired, or reused refresh token' },
        },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Revoke refresh session(s) and invalidate current access token version',
        security: [{ bearerAuth: [] }],
        responses: { '204': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user' } },
      },
    },
    '/users/profile': {
      get: { summary: 'Get own profile', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update own safe profile fields', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
    },
    '/users': {
      get: {
        summary: 'List/search users (Admin)',
        description: 'Paginated. Filters: page, limit, status, role, search (email/fullName/phone).',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '403': { description: 'Admin permission required' } },
      },
    },
    '/users/{id}': {
      get: {
        summary: 'View a user account (Admin)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
    '/users/pending': {
      get: { summary: 'List pending approval accounts (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/users/{id}/approve': {
      patch: { summary: 'Approve pending account (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Approved' } } },
    },
    '/users/{id}/reject': {
      patch: { summary: 'Reject pending account (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Rejected' } } },
    },
    '/users/{id}/status': {
      patch: { summary: 'Suspend / reactivate / deactivate account (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
    },
    '/collections': {
      post: {
        summary: 'Create a pickup request (Customer)',
        description:
          'Body: type?, categories[], estimatedWeightKg?, scheduledDate, address{street,subcity,kebele?,coordinates?}, notes?. Protected fields are rejected.',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Created (status PENDING)' },
          '400': { description: 'Validation error' },
          '403': { description: 'Customer permission required' },
        },
      },
      get: {
        summary: 'List / filter / paginate all pickup requests (Admin)',
        description: 'Filters: page, limit, status, category, subcity, customerId, collectorId.',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '403': { description: 'Admin permission required' } },
      },
    },
    '/collections/my': {
      get: { summary: 'List own pickup requests (Customer)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/collections/my/{id}': {
      get: { summary: 'View own pickup request (Customer)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' }, '404': { description: 'Not found or not owned' } } },
    },
    '/collections/my/{id}/cancel': {
      patch: {
        summary: 'Cancel an eligible own pickup request (Customer)',
        description: 'Allowed only from PENDING, ASSIGNED, or ACCEPTED.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Cancelled' },
          '400': { description: 'Cancellation no longer permitted' },
          '404': { description: 'Not found or not owned' },
        },
      },
    },
    '/collections/assigned': {
      get: { summary: 'List pickup requests assigned to the current collector', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/collections/available': {
      get: {
        summary: 'List PENDING pickups in the collector authorized service area',
        description: 'Uses the collector User.zoneOrSubcity as the authorized service area.',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/collections/assigned/{id}': {
      get: { summary: 'View an assigned pickup request (Collector)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' }, '404': { description: 'Not assigned to caller' } } },
    },
    '/collections/assigned/{id}/status': {
      patch: {
        summary: 'Update status of own assigned pickup (Collector)',
        description:
          'Body: status (ACCEPTED|IN_PROGRESS|COMPLETED|REJECTED), actualWeightKg?, note?. Transitions validated.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Updated' },
          '400': { description: 'Invalid transition' },
          '404': { description: 'Not assigned to caller' },
        },
      },
    },
    '/collections/{id}': {
      get: { summary: 'View pickup request details (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } },
    },
    '/collections/{id}/assign': {
      patch: {
        summary: 'Assign or reassign an eligible collector (Admin)',
        description: 'Body: collectorId, companyId?, note?. Collector must be an active collector account.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Assigned (status ASSIGNED)' },
          '400': { description: 'Ineligible collector/company or invalid status' },
          '404': { description: 'Pickup not found' },
        },
      },
    },
    '/collections/{id}/status': {
      patch: {
        summary: 'Manage pickup status with controlled transitions (Admin)',
        description: 'ASSIGNED must be set through the assignment endpoint.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Updated' },
          '400': { description: 'Invalid transition or missing assignment' },
          '404': { description: 'Not found' },
        },
      },
    },
    '/company/profile': {
      get: { summary: 'Get own company profile (Company)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
      patch: {
        summary: 'Update permitted company profile fields (Company)',
        description: 'Body: fullName?, companyName?, registrationNumber?, phoneNumber?, zoneOrSubcity?.',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Updated' }, '400': { description: 'Validation error' } },
      },
    },
    '/company/collections': {
      get: {
        summary: 'List collection records associated with own company (Company)',
        description: 'Paginated. Filters: page, limit, status.',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/company/collections/{id}': {
      get: {
        summary: 'View one own-company collection record (Company)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found or not owned by company' } },
      },
    },
    '/notifications': {
      get: {
        summary: 'List notifications for the authenticated user',
        description: 'Paginated, newest first. Filters: page, limit, read, type.',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '400': { description: 'Validation error' }, '401': { description: 'Authentication required' } },
      },
    },
    '/notifications/unread-count': {
      get: {
        summary: 'Get unread notification count for the authenticated user',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '401': { description: 'Authentication required' } },
      },
    },
    '/notifications/preferences': {
      get: {
        summary: 'Get notification preferences for the authenticated user',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'OK' }, '401': { description: 'Authentication required' } },
      },
      patch: {
        summary: 'Update own notification preferences',
        description: 'Body: pickupNotifications?, promotionalNotifications?. Unknown fields are rejected.',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Updated' }, '400': { description: 'Validation error' } },
      },
    },
    '/notifications/device-token': {
      post: {
        summary: 'Register a device token for future push delivery',
        description: 'Body: token, platform (ANDROID|IOS|WEB), deviceId?. Tokens are never returned.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Registered' },
          '400': { description: 'Validation error' },
          '409': { description: 'Token belongs to another account' },
        },
      },
    },
    '/notifications/read-all': {
      patch: {
        summary: 'Mark all of the authenticated user notifications as read',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Updated' }, '401': { description: 'Authentication required' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        summary: 'Mark one of the authenticated user notifications as read',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Updated' }, '400': { description: 'Invalid notification ID' }, '404': { description: 'Not found or not owned' } },
      },
    },
    '/roles': {
      get: { summary: 'List RBAC roles', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/roles/requests': {
      post: { summary: 'Submit role change request (Admin)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/roles/requests/{id}/review': {
      patch: { summary: 'Approve/reject role change request with SoD check (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Reviewed' } } },
    },
    '/audit': {
      get: { summary: 'List immutable audit logs (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
    },
    '/audit/users/{userId}': {
      get: { summary: 'List immutable audit activity for one user (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' }, '400': { description: 'Invalid user ID' } } },
    },
  },
};

export function serveSwaggerJson(_req: Request, res: Response): void {
  res.json(swaggerSpec);
}
