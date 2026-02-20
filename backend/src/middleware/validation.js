import { body, param, validationResult } from 'express-validator';

export const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array()
        });
    }
    next();
};

export const validateSessionId = param('sessionId')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('sessionId is required');

export const validateUpload = [
    body('sessionId').isString().trim().notEmpty().withMessage('sessionId required'),
    body('subject').optional().isString().trim().isLength({ max: 100 }).withMessage('subject too long'),
];

export const validateAIChat = [
    body('sessionId').isString().trim().notEmpty().withMessage('sessionId required'),
    body('messages').isArray().withMessage('messages must be an array'),
    body('subject').optional().isString().trim().isLength({ max: 100 }).withMessage('subject too long'),
];

export const validateFlashcardGenerate = [
    body('count').optional().isInt({ min: 1, max: 100 }).withMessage('count must be between 1-100'),
];
