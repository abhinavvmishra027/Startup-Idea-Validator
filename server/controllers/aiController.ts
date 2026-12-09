import type { Request, Response } from 'express';
import { formatAiError, getGeminiClient } from '../config/gemini.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import {
  analyzeStartupIdea,
  generateCompetitorFramework,
  generateInterviewQuestionsAI,
  generateProblemCanvas,
  identifyAssumptionsAndExperiments,
  identifyTargetCustomers,
  runLegacyValidateMode,
  synthesizeValidationReport,
  type StructuredIdeaInput,
} from '../services/aiValidationService.ts';
import {
  analyzeCustomerInterviews,
  checkInsightsRateLimit,
  type AnalyzeInterviewsRequest,
} from '../services/interviewInsightsService.ts';

function ensureAiClient(res: Response) {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Gemini AI is not configured yet. Add GEMINI_API_KEY in Settings > Secrets to enable live AI suggestions.',
    });
    return null;
  }
  return ai;
}

function hasIdeaContent(idea?: StructuredIdeaInput): boolean {
  if (!idea) return false;
  const title = (idea.name || idea.title || '').trim();
  const problem = (idea.problemDescription || idea.problemStatement || '').trim();
  return Boolean(title && problem);
}

export async function handleAnalyzeIdea(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { idea, focus } = req.body as { idea?: StructuredIdeaInput; focus?: string };
  if (!hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Please provide an idea name and problem description first.' });
    return;
  }

  try {
    const data = await analyzeStartupIdea(ai, idea!, focus);
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleProblemCanvas(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { rawIdea, idea } = req.body as { rawIdea?: string; idea?: StructuredIdeaInput };
  if (!rawIdea?.trim() && !hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Provide either a raw idea description or a saved startup idea.' });
    return;
  }

  try {
    const data = await generateProblemCanvas(ai, { rawIdea, idea });
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleTargetCustomers(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { idea } = req.body as { idea?: StructuredIdeaInput };
  if (!hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Please select a startup idea with a problem description first.' });
    return;
  }

  try {
    const data = await identifyTargetCustomers(ai, idea!);
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleAssumptionsExperiments(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { idea } = req.body as { idea?: StructuredIdeaInput };
  if (!hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Please select a startup idea first.' });
    return;
  }

  try {
    const data = await identifyAssumptionsAndExperiments(ai, idea!);
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleCompetitors(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { idea, existingNames } = req.body as {
    idea?: StructuredIdeaInput;
    existingNames?: string[];
  };
  if (!hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Please select a startup idea first.' });
    return;
  }

  try {
    const data = await generateCompetitorFramework(
      ai,
      idea!,
      Array.isArray(existingNames) ? existingNames : []
    );
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleInterviewQuestions(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { idea } = req.body as { idea?: StructuredIdeaInput };
  if (!hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Please select a startup idea first.' });
    return;
  }

  try {
    const data = await generateInterviewQuestionsAI(ai, idea!);
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleValidationReport(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const body = req.body as Partial<Parameters<typeof synthesizeValidationReport>[1]>;

  if (!hasIdeaContent(body.idea)) {
    res.status(400).json({ error: 'Please select a startup idea first.' });
    return;
  }

  try {
    const data = await synthesizeValidationReport(ai, {
      idea: body.idea!,
      canvas: body.canvas ?? null,
      analysis: body.analysis ?? null,
      competitors: Array.isArray(body.competitors) ? body.competitors : [],
      competitorsCount: Number(body.competitorsCount) || 0,
      questions: Array.isArray(body.questions) ? body.questions : [],
      completedInterviews: Array.isArray(body.completedInterviews) ? body.completedInterviews : [],
      plannedInterviewsCount: Number(body.plannedInterviewsCount) || 0,
      validations: Array.isArray(body.validations) ? body.validations : [],
      interviewInsights: body.interviewInsights ?? null,
    });
    res.json({ data });
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message, retryable: formatted.retryable });
  }
}

export async function handleInterviewInsights(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userKey = req.authUser?.uid || req.ip || 'anonymous';
  if (!checkInsightsRateLimit(userKey)) {
    res.status(429).json({
      error: 'Too many interview analysis requests in a short window. Please wait a minute and retry.',
    });
    return;
  }

  const body = req.body as Partial<AnalyzeInterviewsRequest>;
  if (
    !body ||
    !Array.isArray(body.ideas) ||
    !Array.isArray(body.questions) ||
    !Array.isArray(body.interviews) ||
    !Array.isArray(body.validations) ||
    !body.filters ||
    typeof body.filters.ideaId !== 'string'
  ) {
    res.status(400).json({
      error: 'Invalid interview insights payload. Include ideas, questions, interviews, validations, and filters.',
    });
    return;
  }

  try {
    const ai = getGeminiClient();
    const data = await analyzeCustomerInterviews(
      ai,
      {
        ideas: body.ideas,
        questions: body.questions,
        interviews: body.interviews,
        validations: body.validations,
        filters: body.filters,
      },
      userKey
    );
    res.json({ data });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('GEMINI_API_KEY')) {
      res.status(503).json({ error: msg });
      return;
    }
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}

export async function handleLegacyValidate(req: Request, res: Response): Promise<void> {
  const ai = ensureAiClient(res);
  if (!ai) return;

  const { mode, rawIdea, idea, focus } = req.body as {
    mode?: 'canvas' | 'analyze' | 'assumptions' | 'interviews' | 'experiments';
    rawIdea?: string;
    idea?: StructuredIdeaInput;
    focus?: string;
  };

  if (!mode) {
    res.status(400).json({ error: 'Missing required validation mode.' });
    return;
  }

  if (mode === 'canvas' && !rawIdea?.trim() && !hasIdeaContent(idea)) {
    res.status(400).json({ error: 'Please describe your raw startup idea first.' });
    return;
  }

  if (mode !== 'canvas' && !hasIdeaContent(idea)) {
    res
      .status(400)
      .json({ error: 'Please select or save a startup idea with a title and problem statement first.' });
    return;
  }

  try {
    const result = await runLegacyValidateMode(ai, { mode, rawIdea, idea, focus });
    res.json(result);
  } catch (error) {
    const formatted = formatAiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
}
