import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { type APIRequestContext, type Page } from '@playwright/test';
import { expect, test } from './fixtures/authenticatedTest';

// Load local test configuration without overriding variables supplied by the shell or CI.
const backendRequire = createRequire(resolve(process.cwd(), 'backend/package.json'));
const dotenv = backendRequire('dotenv') as { config: (options: { path: string; override: boolean }) => void };
dotenv.config({ path: resolve(process.cwd(), 'frontend/.env'), override: false });
dotenv.config({ path: resolve(process.cwd(), 'backend/.env'), override: false });

interface NotificationRecord {
  id: string;
  recipientRole: string;
  type: string;
  title: string;
  message: string;
  entityId: string | null;
  readAt: Date | null;
}

interface TestDatabaseClient {
  notification: {
    findFirst: (args: { where: { entityId: string; recipientRole: 'ADMIN'; type: 'NEW_CUSTOMER_REGISTRATION' }; select: { id: true; recipientRole: true; type: true; title: true; message: true; entityId: true; readAt: true } }) => Promise<NotificationRecord | null>;
    findUnique: (args: { where: { id: string }; select: { readAt: true } }) => Promise<{ readAt: Date | null } | null>;
    deleteMany: (args: { where: { id?: string; entityId?: string; recipientRole?: 'ADMIN'; type?: 'NEW_CUSTOMER_REGISTRATION' } }) => Promise<unknown>;
  };
  user: {
    deleteMany: (args: { where: { id: string } }) => Promise<unknown>;
  };
  $disconnect: () => Promise<void>;
}

const { PrismaClient } = backendRequire('@prisma/client') as {
  PrismaClient: new () => TestDatabaseClient;
};
const prisma = new PrismaClient();

const databaseUrl = process.env.DATABASE_URL;
const apiBaseUrl = (process.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

interface NotificationFixture {
  api: APIRequestContext;
  customerId: string;
  notificationId: string;
  title: string;
  message: string;
}

interface PlaywrightRequestFactory {
  request: {
    newContext: (options: { baseURL: string }) => Promise<APIRequestContext>;
  };
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface CreatedUserResponse extends ApiEnvelope<{ user: { id: string } }> {}
interface AdminNotificationFeed extends ApiEnvelope<NotificationRecord[]> {
  unreadCount: number;
}

test.beforeEach(() => {
  test.skip(!databaseUrl, 'Set DATABASE_URL (or configure it in backend/.env) to verify and clean isolated notification fixtures.');
});

async function createNotificationFixture(playwright: PlaywrightRequestFactory): Promise<NotificationFixture> {
  const api = await playwright.request.newContext({ baseURL: apiBaseUrl });
  const uniqueId = randomUUID();
  const fixture: NotificationFixture = {
    api,
    customerId: '',
    notificationId: '',
    title: `E2E customer registration ${uniqueId}`,
    message: `Test-owned notification ${uniqueId}`,
  };

  try {
    const phoneSuffix = randomInt(0, 1_000_000_000).toString().padStart(9, '0');
    const customerEmail = `e2e-notifications-${uniqueId}@autovolt.test`;
    const customerName = `E2E Notification Customer ${uniqueId.slice(0, 8)}`;
    fixture.message = `${customerName} registered as a customer.`;
    const registrationResponse = await api.post(`${apiBaseUrl}/auth/register`, {
      data: {
        name: customerName,
        email: customerEmail,
        phone: `6${phoneSuffix}`,
        password: randomBytes(24).toString('base64url'),
        role: 'CUSTOMER',
      },
    });
    expect(registrationResponse.status(), 'The isolated customer should register successfully and create an Admin notification.').toBe(201);
    const registration = await registrationResponse.json() as CreatedUserResponse;
    fixture.customerId = registration.data.user.id;

    const notification = await prisma.notification.findFirst({
      where: { entityId: fixture.customerId, recipientRole: 'ADMIN', type: 'NEW_CUSTOMER_REGISTRATION' },
      select: { id: true, recipientRole: true, type: true, title: true, message: true, entityId: true, readAt: true },
    });
    expect(notification, 'Customer registration should persist its Admin notification in PostgreSQL.').not.toBeNull();
    fixture.notificationId = notification!.id;
    fixture.title = notification!.title;
    fixture.message = notification!.message;
    return fixture;
  } catch (error: unknown) {
    await cleanupNotificationFixture(fixture);
    throw error;
  }
}

async function cleanupNotificationFixture(fixture: NotificationFixture) {
  try {
    if (fixture.notificationId) {
      await prisma.notification.deleteMany({ where: { id: fixture.notificationId } });
    }
    if (fixture.customerId) {
      // Registration creates exactly one related Admin notification; scope fallback cleanup to this test-owned customer.
      await prisma.notification.deleteMany({
        where: { entityId: fixture.customerId, recipientRole: 'ADMIN', type: 'NEW_CUSTOMER_REGISTRATION' },
      });
      await prisma.user.deleteMany({ where: { id: fixture.customerId } });
    }
  } finally {
    await fixture.api.dispose();
  }
}

async function getStoredNotification(notificationId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { readAt: true },
  });
  expect(notification, `Expected test-owned notification ${notificationId} to remain in PostgreSQL.`).not.toBeNull();
  return notification!;
}

async function openNotificationsPage(page: Page) {
  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/notifications' &&
      response.request().method() === 'GET' &&
      url.searchParams.get('limit') === '30';
  });
  await page.goto('/admin/notifications');
  const response = await responsePromise;
  expect(response.ok(), 'The Admin Notifications API should load successfully.').toBeTruthy();
  return await response.json() as AdminNotificationFeed;
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('admin can open Notifications and view a uniquely generated Admin notification', async ({ adminPage, playwright }) => {
  const fixture = await createNotificationFixture(playwright);

  try {
    const feed = await openNotificationsPage(adminPage);
    const section = adminPage.getByTestId('admin-notifications');
    await expect(section).toBeVisible();
    await expect(section.getByTestId(`admin-notifications-item-${fixture.notificationId}`)).toContainText(fixture.title);
    await expect(section.getByTestId(`admin-notifications-item-${fixture.notificationId}`)).toContainText(fixture.message);
    expect(feed.data.some((item) => item.id === fixture.notificationId)).toBeTruthy();
    expect(await getStoredNotification(fixture.notificationId)).toMatchObject({ readAt: null });
  } finally {
    await cleanupNotificationFixture(fixture);
  }
});

test('admin can mark an individual test-owned notification as read', async ({ adminPage, playwright }) => {
  const fixture = await createNotificationFixture(playwright);

  try {
    await openNotificationsPage(adminPage);
    const item = adminPage.getByTestId(`admin-notifications-item-${fixture.notificationId}`);
    await expect(item).toContainText('Mark read');
    await item.click();
    await expect(item).toContainText('Read');
    expect((await getStoredNotification(fixture.notificationId)).readAt).toBeInstanceOf(Date);
  } finally {
    await cleanupNotificationFixture(fixture);
  }
});

test('admin notification bell shows the test-owned notification and correct unread count', async ({ adminPage, playwright }) => {
  const fixture = await createNotificationFixture(playwright);

  try {
    const bell = adminPage.getByTestId('admin-notifications-bell');
    const feedPromise = adminPage.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === '/api/notifications' &&
        response.request().method() === 'GET' &&
        url.searchParams.get('limit') === '6';
    });
    await bell.click();
    const feedResponse = await feedPromise;
    expect(feedResponse.ok(), 'The notification bell should load its Admin notification feed successfully.').toBeTruthy();
    const feed = await feedResponse.json() as AdminNotificationFeed;
    expect(feed.data.some((item) => item.id === fixture.notificationId)).toBeTruthy();

    await expect(bell).toHaveAttribute('aria-label', `Notifications, ${feed.unreadCount} unread`);
    await expect(adminPage.getByTestId('admin-notifications-unread-count')).toHaveText(feed.unreadCount > 99 ? '99+' : String(feed.unreadCount));
    const dropdown = adminPage.getByTestId('admin-notifications-dropdown');
    await expect(dropdown.getByTestId(`admin-notifications-item-${fixture.notificationId}`)).toContainText(fixture.title);
    await expect(dropdown.getByTestId(`admin-notifications-item-${fixture.notificationId}`)).toContainText(fixture.message);
    expect(await getStoredNotification(fixture.notificationId)).toMatchObject({ readAt: null });
  } finally {
    await cleanupNotificationFixture(fixture);
  }
});
