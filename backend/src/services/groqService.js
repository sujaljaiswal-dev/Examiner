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
    let retryCount = 0;
    const maxRetries = 2;

    while (retryCount <= maxRetries) {
        try {
            if (!context || typeof context !== 'string' || context.trim().length === 0) {
                throw new Error('No context provided for extraction. Please ensure PDFs are uploaded and contain extractable text.');
            }

            const model = MODELS[useCase.toUpperCase()] || MODELS.DEFAULT;
            const contextLength = context.length;
            const maxContextLength = 25000;  // Increased to capture more examples
            const truncatedContext = context.slice(0, maxContextLength);

            logger.info(`════════════════════════════════════════════════════════════`);
            logger.info(`🔄 Calling Groq for extraction (attempt ${retryCount + 1}/${maxRetries + 1})`);
            logger.info(`📊 Context: ${contextLength}/${maxContextLength} chars (${Math.round(contextLength / 1024)}KB)`);
            logger.info(`🤖 Model: ${model}`);
            logger.info(`📋 Use Case: ${useCase}`);
            logger.info(`────────────────────────────────────────────────────────────`);

            const userMessage = `Context from study material:\n${truncatedContext}\n\n${prompt}`;

            logger.debug(`User message length: ${userMessage.length} characters`);
            logger.debug(`Prompt excerpt: ${prompt.slice(0, 150)}...`);
            logger.debug(`Context excerpt: ${truncatedContext.slice(0, 200)}...`);

            // Token limits for different extraction phases
            let maxTokens = 9000;
            let systemPrompt = 'You are an expert. Respond with ONLY valid JSON, no markdown, no explanation.';

            if (useCase === 'QUICK_REFERENCE') {
                // Phase 1: QuickReference extraction (formulas, definitions, concepts, dates)
                maxTokens = 9000;
                systemPrompt = 'You are an expert extracting formulas, definitions, concepts, dates. Return ONLY compact valid JSON.Extract each and every formula and  Create real-life examples for every formula. Be concise but complete. Extract ALL items.';
            } else if (useCase === 'EXAMPLES_ONLY') {
                // Phase 2: Solved examples extraction (separate dedicated call)
                maxTokens = 9000;
                systemPrompt = 'You are an expert extracting solved examples. Return ONLY valid JSON with no markdown. Extract ALL solved examples from the pdf. Include complete stepByStepSolution for each example - all calculation steps must be included and nothing should be skipped or compressed.';
            } else if (useCase === 'TIMETABLE') {
                // Timetable extraction from text/images
                maxTokens = 8000;
                systemPrompt = 'You are an expert at parsing exam timetables. Extract ALL exam dates and practical dates from the provided text/image. Return ONLY valid JSON with no markdown, no explanations, no code blocks. The JSON must be parseable immediately.';
            }

            logger.info(`⏱️ Max tokens: ${maxTokens}`);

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
                temperature: 0.3,  // Lower temperature for consistency
                max_tokens: maxTokens,
                top_p: 0.95,  // Ensure diverse but consistent responses
            });

            const content = response.choices[0].message.content;

            if (!content || content.trim().length === 0) {
                throw new Error('Groq API returned empty response.');
            }

            // Validate that response contains complete JSON
            const jsonStart = content.indexOf('{');
            const jsonEnd = content.lastIndexOf('}');

            if (jsonStart === -1 || jsonEnd === -1 || jsonStart >= jsonEnd) {
                throw new Error('Response does not contain valid JSON structure.');
            }

            logger.info(`✅ Groq extraction successful (attempt ${retryCount + 1})`);
            logger.info(`📦 Response length: ${content.length} chars`);
            logger.info(`════════════════════════════════════════════════════════════`);
            return content;

        } catch (err) {
            retryCount++;
            logger.warn(`⚠️ Groq extraction attempt ${retryCount}/${maxRetries + 1} failed: ${err.message}`);

            if (retryCount > maxRetries) {
                logger.error(`❌ Groq API extraction failed after ${maxRetries + 1} attempts`);
                logger.error(`Final error: ${err.message}`);
                throw new Error(`Extraction failed after ${maxRetries + 1} attempts: ${err.message}`);
            }

            // Wait before retrying
            const waitTime = 1000 * retryCount;
            logger.warn(`⏳ Waiting ${waitTime}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
        }
    }
}
