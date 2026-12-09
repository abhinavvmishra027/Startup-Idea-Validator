import { Router } from 'express';
import {
  handleAnalyzeIdea,
  handleAssumptionsExperiments,
  handleCompetitors,
  handleInterviewInsights,
  handleInterviewQuestions,
  handleLegacyValidate,
  handleProblemCanvas,
  handleTargetCustomers,
  handleValidationReport,
} from '../controllers/aiController.ts';
import { optionalVerifyFirebaseToken } from '../middleware/authMiddleware.ts';

const router = Router();

router.use(optionalVerifyFirebaseToken);

router.post('/analyze-idea', handleAnalyzeIdea);
router.post('/problem-canvas', handleProblemCanvas);
router.post('/target-customers', handleTargetCustomers);
router.post('/assumptions-experiments', handleAssumptionsExperiments);
router.post('/competitors', handleCompetitors);
router.post('/interview-questions', handleInterviewQuestions);
router.post('/interview-insights', handleInterviewInsights);
router.post('/validation-report', handleValidationReport);
router.post('/validate', handleLegacyValidate);

export default router;
