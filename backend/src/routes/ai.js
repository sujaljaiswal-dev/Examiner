import express from 'express';
import { getKnowledge } from '../services/knowledgeStore.js';
import { chatWithGroq, extractStructured } from '../services/groqService.js';
import { validateAIChat, handleValidationErrors, validateSessionId } from '../middleware/validation.js';
import logger from '../services/logger.js';

export const aiRouter = express.Router();

// Chat endpoint
aiRouter.post('/chat', validateAIChat, handleValidationErrors, async (req, res, next) => {
    try {
        const { sessionId, messages, subject } = req.body;
        const kb = await getKnowledge(sessionId);

        const context = kb
            ? kb.combinedText.slice(0, 15000)
            : 'No documents uploaded yet.';

        const systemPrompt = `You are an expert exam study assistant for ${subject || 'general studies'}.
You have access to the student's uploaded study material. 

CONTEXT FROM UPLOADED MATERIAL:
${context}

Your job:
- Answer questions accurately based on the material
- Highlight what is HIGH YIELD / important for exams (use 🔥 emoji)
- Mark what can be SKIPPED with (⚡ can skip)
- Be concise, use bullet points for clarity
- If something isn't in the material, say so clearly`;

        const reply = await chatWithGroq(messages, systemPrompt);
        logger.info(`Chat completed for session ${sessionId}`);
        res.json({ reply });
    } catch (err) {
        next(err);
    }
});

// Last 24 hours - extract must-know essentials (uses quick reference model)
aiRouter.post('/exam-mode/:sessionId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const kb = await getKnowledge(req.params.sessionId);
        if (!kb) {
            return res.status(404).json({ error: 'No knowledge base found' });
        }

        const prompt = `You are preparing a student for an exam in the NEXT 24 HOURS.
Extract ONLY the absolute must-know content. Be ruthless — only the highest priority items.

Return as JSON:
{
  "mustKnow": [
    {"topic": "", "content": "", "priority": "critical", "whyImportant": ""}
  ],
  "keyFormulas": [""],
  "likelyExamTopics": [""],
  "quickFacts": [""]
}

Limit to max 15 mustKnow items, 10 keyFormulas, 8 likelyExamTopics, 15 quickFacts.`;

        const raw = await extractStructured(prompt, kb.combinedText, 'QUICK_REFERENCE');
        let data;
        try {
            data = JSON.parse(raw);
        } catch {
            data = { mustKnow: [], keyFormulas: [], likelyExamTopics: [], quickFacts: [] };
            logger.warn('Failed to parse exam mode data as JSON');
        }
        logger.info(`Exam mode activated for session ${req.params.sessionId}`);
        res.json(data);
    } catch (err) {
        next(err);
    }
});
