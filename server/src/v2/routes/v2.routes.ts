import { Router } from 'express';
import { authMiddleware, type AuthRequest } from '../../middleware/auth.middleware.js';
import { AppError, asyncHandler } from '../../middleware/errorHandler.js';
import { prisma } from '../../lib/prisma.js';
import { analyzeRequestSchema } from '../validators.js';
import { assertSafeExternalUrl } from '../services/security.service.js';
import {
  createUserApplication,
  getUserApplicationById,
  listUserApplications,
  updateUserApplicationStatus,
} from '../services/application.service.js';
import {
  createUserTask,
  listUserTasks,
  updateUserTask,
} from '../services/task.service.js';
import {
  deleteUserDocument,
  getUserProfile,
  listUserDocuments,
  registerUserDocument,
  upsertUserProfile,
} from '../services/profileDocument.service.js';
import {
  getUserSettingsSnapshot,
  upsertUserReminderPreferences,
} from '../services/settings.service.js';

const router = Router();

// All V2 private routes require valid JWT authentication
router.use(authMiddleware);

// Applications
router.get(
  '/applications',
  asyncHandler(async (req: AuthRequest, res) => {
    const applications = await listUserApplications(prisma, req.user!.userId);
    res.json({ applications });
  })
);

router.get(
  '/applications/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const application = await getUserApplicationById(prisma, req.user!.userId, req.params.id);
    res.json({ application });
  })
);

router.post(
  '/applications',
  asyncHandler(async (req: AuthRequest, res) => {
    const application = await createUserApplication(prisma, req.user!.userId, req.body);
    res.status(201).json({ application });
  })
);

router.patch(
  '/applications/:id/status',
  asyncHandler(async (req: AuthRequest, res) => {
    const application = await updateUserApplicationStatus(
      prisma,
      req.user!.userId,
      req.params.id,
      req.body
    );
    res.json({ application });
  })
);

// Tasks
router.get(
  '/tasks',
  asyncHandler(async (req: AuthRequest, res) => {
    const tasks = await listUserTasks(prisma, req.user!.userId);
    res.json({ tasks });
  })
);

router.post(
  '/tasks',
  asyncHandler(async (req: AuthRequest, res) => {
    const task = await createUserTask(prisma, req.user!.userId, req.body);
    res.status(201).json({ task });
  })
);

router.patch(
  '/tasks/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const task = await updateUserTask(prisma, req.user!.userId, req.params.id, req.body);
    res.json({ task });
  })
);

// Academic Profile & Private Documents
router.get(
  '/profile',
  asyncHandler(async (req: AuthRequest, res) => {
    const profile = await getUserProfile(prisma, req.user!.userId);
    res.json({ profile });
  })
);

router.put(
  '/profile',
  asyncHandler(async (req: AuthRequest, res) => {
    const profile = await upsertUserProfile(prisma, req.user!.userId, req.body);
    res.json({ profile });
  })
);

router.get(
  '/documents',
  asyncHandler(async (req: AuthRequest, res) => {
    const documents = await listUserDocuments(prisma, req.user!.userId);
    res.json({ documents });
  })
);

router.post(
  '/documents',
  asyncHandler(async (req: AuthRequest, res) => {
    const document = await registerUserDocument(prisma, req.user!.userId, req.body);
    res.status(201).json({ document });
  })
);

router.delete(
  '/documents/:id',
  asyncHandler(async (req: AuthRequest, res) => {
    const result = await deleteUserDocument(prisma, req.user!.userId, req.params.id);
    res.json(result);
  })
);

// Settings & Notifications
router.get(
  '/settings',
  asyncHandler(async (req: AuthRequest, res) => {
    const snapshot = await getUserSettingsSnapshot(prisma, req.user!.userId);
    res.json(snapshot);
  })
);

router.put(
  '/settings/reminders',
  asyncHandler(async (req: AuthRequest, res) => {
    const reminders = await upsertUserReminderPreferences(prisma, req.user!.userId, req.body);
    res.json({ reminders });
  })
);

router.post(
  '/notifications/telegram/test',
  asyncHandler(async (_req: AuthRequest, res) => {
    res.status(501).json({
      delivered: false,
      error: 'Telegram adapter is disabled until bot credentials are provisioned on the server.',
    });
  })
);

// V2 Official-Source Analyzer Contract (validated; does not fabricate verification)
router.post(
  '/analyze',
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = analyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid analysis request');
    }
    if (parsed.data.url?.trim()) {
      assertSafeExternalUrl(parsed.data.url.trim());
    }
    res.status(501).json({
      error:
        'Live V2 official-source verification worker is pending staging provisioning. No verification was simulated.',
    });
  })
);

export default router;
