import { Request, Response } from 'express';

export const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'RecycleX API Documentation (Day 1)',
    version: '1.0.0',
    description:
      'RecycleX Authentication, RBAC, Account Approval & Audit API (Day 1 Foundation)',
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
      patch: { summary: 'Update account status (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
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
  },
};

export function serveSwaggerJson(_req: Request, res: Response): void {
  res.json(swaggerSpec);
}
