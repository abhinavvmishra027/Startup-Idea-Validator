import { Router, type Request, type Response } from 'express';
import { getGeminiClient } from '../config/gemini.ts';
import { getFirebaseProjectId } from '../middleware/authMiddleware.ts';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiClient()),
    firebaseConfigured: Boolean(getFirebaseProjectId()),
  });
});

export default router;
