import Groq from 'groq-sdk';
import logger from './logger.js';

// Validate API key on startup
if (!process.env.GROQ_API_KEY) {
    logger.error('❌ GROQ_API_KEY environment variable is not set');
    process.exit(1);
}

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Model configuration for different use cases
const MODELS = {
    DEFAULT: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    QUICK_REFERENCE: 'llama-3.3-70b-versatile',
    EXAMPLES_ONLY: 'llama-3.3-70b-versatile',
    FLASHCARD: 'llama-3.1-8b-instant',
};

export async function chatWithGroq(messages, systemPrompt) {
    try {
        const model = MODELS.DEFAULT;
        logger.info(`Using model: ${model} for chat`);

        const response = await groq.chat.completions.create({
            model: model,
            messages: [
                { role: 'system', content: systemPrompt },
                ...messages,
            ],
            temperature: 0.7,
            max_tokens: 9000,
        });
        return response.choices[0].message.content;
    } catch (err) {
        logger.error('Groq API error:', err.message);
        throw new Error(`Groq API error: ${err.message}`);
    }
}

export async function extractStructured(prompt, context, useCase = 'default') {
    try {
        if (!context || typeof context !== 'string' || context.trim().length === 0) {
            throw new Error('No context provided for extraction. Please ensure PDFs are uploaded and contain extractable text.');
        }

        const model = MODELS[useCase.toUpperCase()] || MODELS.DEFAULT;
        const contextLength = context.length;
        const maxContextLength = 20000;  // Reduced from 40000 to leave more room for output
        const truncatedContext = context.slice(0, maxContextLength);

        logger.info(`Calling Groq for extraction with context length: ${contextLength}/${maxContextLength}, model: ${model}, useCase: ${useCase}`);

        const userMessage = `Context from study material:\n${truncatedContext}\n\n${prompt}`;

        logger.debug(`User message length: ${userMessage.length} characters`);

        // Token limits for different extraction phases
        let maxTokens = 7000;
        let systemPrompt = 'You are an expert. Respond with ONLY valid JSON, no markdown, no explanation.';

        if (useCase === 'QUICK_REFERENCE') {
            // Phase 1: QuickReference extraction (formulas, definitions, concepts, dates)
            maxTokens = 7000;
            systemPrompt = 'You are an expert. Extract formulas, definitions, concepts, dates. Respond with ONLY valid JSON, no markdown. Create real-life worked examples for every formula.';
        } else if (useCase === 'EXAMPLES_ONLY') {
            // Phase 2: Solved examples extraction (separate dedicated call with higher limit)
            maxTokens = 7000;
            systemPrompt = 'You are an expert. Extract EVERY solved example. Respond with ONLY valid JSON, no markdown. Include complete stepByStepSolution for each - show ALL steps, do NOT skip or compress.';
        }

        logger.info(`Using max_tokens: ${maxTokens} for useCase: ${useCase}`);

        const response = await groq.chat.completions.create({
            model: model,
            messages: [
                {
                    role: 'system',
                    content: systemPrompt,
                },
                {
                    role: 'user',
                    content: userMessage,
                },
            ],
            temperature: 0.5,
            max_tokens: maxTokens,
        });

        const content = response.choices[0].message.content;

        if (!content || content.trim().length === 0) {
            throw new Error('Groq API returned empty response. The model may have encountered an issue processing the content.');
        }

        logger.info(`Groq extraction successful, response length: ${content.length}, model: ${model}`);
        return content;
    } catch (err) {
        logger.error(`Groq API extraction error: ${err.message}`);
        logger.error(`Error details:`, err);
        throw new Error(`Extraction failed: ${err.message}`);
    }
}
