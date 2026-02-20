import express from 'express';
import { getKnowledge } from '../services/knowledgeStore.js';
import { extractStructured } from '../services/groqService.js';
import { Flashcard } from '../models/Flashcard.js';
import { validateFlashcardGenerate, handleValidationErrors, validateSessionId } from '../middleware/validation.js';
import logger from '../services/logger.js';

export const flashcardsRouter = express.Router();

// Generate flashcards from uploaded material
flashcardsRouter.post(
    '/generate/:sessionId',
    validateSessionId,
    handleValidationErrors,
    validateFlashcardGenerate,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const kb = await getKnowledge(req.params.sessionId);
            if (!kb) {
                return res.status(404).json({ error: 'No knowledge base found' });
            }

            const { count = 20 } = req.body;

            const prompt = `Generate ${count} high-quality exam flashcards from the study material.
Focus on:
- Key concepts and definitions
- Important formulas and when to use them
- Cause-and-effect relationships
- Named theorems, laws, principles
- Frequently tested facts

Return as JSON array:
[
  {
    "front": "Question or term here",
    "back": "Answer or definition here",
    "category": "concept|formula|definition|date|fact",
    "difficulty": "easy|medium|hard",
    "hint": "optional hint"
  }
]`;

            const raw = await extractStructured(prompt, kb.combinedText, 'FLASHCARD');
            let cards;
            try {
                cards = JSON.parse(raw);
                if (!Array.isArray(cards)) cards = [];
            } catch {
                cards = [];
                logger.warn('Failed to parse generated flashcards as JSON');
            }

            // Save flashcards to database
            const savedCards = await Flashcard.insertMany(
                cards.map(c => ({
                    sessionId: req.params.sessionId,
                    front: c.front || 'Question',
                    back: c.back || 'Answer',
                    category: c.category || 'concept',
                    difficulty: c.difficulty || 'medium',
                    hint: c.hint,
                    status: 'unreviewed',
                }))
            );

            logger.info(`Generated ${savedCards.length} flashcards for session ${req.params.sessionId}`);

            res.json({
                flashcards: savedCards.map(c => ({
                    id: c._id,
                    front: c.front,
                    back: c.back,
                    category: c.category,
                    difficulty: c.difficulty,
                    hint: c.hint,
                    status: c.status,
                })),
                total: savedCards.length
            });
        } catch (err) {
            next(err);
        }
    }
);

// Get flashcards for a session
flashcardsRouter.get('/:sessionId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const flashcards = await Flashcard.find({ sessionId: req.params.sessionId }).lean();
        res.json({ flashcards, total: flashcards.length });
    } catch (err) {
        next(err);
    }
});

// Update flashcard status
flashcardsRouter.patch('/:sessionId/:cardId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const { status } = req.body;
        const validStatuses = ['unreviewed', 'needs-review', 'got-it'];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const card = await Flashcard.findByIdAndUpdate(
            req.params.cardId,
            { status, updatedAt: new Date() },
            { new: true }
        );

        if (!card) {
            return res.status(404).json({ error: 'Flashcard not found' });
        }

        logger.info(`Flashcard ${req.params.cardId} status updated to ${status}`);
        res.json(card);
    } catch (err) {
        next(err);
    }
});

// Delete flashcard
flashcardsRouter.delete('/:sessionId/:cardId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const card = await Flashcard.findByIdAndDelete(req.params.cardId);

        if (!card) {
            return res.status(404).json({ error: 'Flashcard not found' });
        }

        logger.info(`Flashcard ${req.params.cardId} deleted`);
        res.json({ success: true });
    } catch (err) {
        next(err);
    }
});
