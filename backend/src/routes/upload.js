import express from 'express';
import multer from 'multer';
import { appendKnowledge, getKnowledge, clearKnowledge } from '../services/knowledgeStore.js';
import { extractStructured } from '../services/groqService.js';
import { extractPDFText, validateExtractedText } from '../services/pdfExtractor.js';
import { validateUpload, handleValidationErrors, validateSessionId } from '../middleware/validation.js';
import { Document } from '../models/Document.js';
import { QuickReference } from '../models/QuickReference.js';
import { SolvedExamples } from '../models/SolvedExamples.js';
import logger from '../services/logger.js';

// Helper function to convert space-separated tables to pipe-delimited format
function convertSpaceTablesToPipes(text) {
    if (!text || typeof text !== 'string') return text;

    const lines = text.split('\n');
    const processed = [];
    let inTableSection = false;
    let lastWasTable = false;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        // Skip empty lines and already-piped lines
        if (!line) {
            processed.push(line);
            continue;
        }

        if (line.includes('|')) {
            processed.push(line);
            inTableSection = true;
            lastWasTable = true;
            continue;
        }

        // Split by any whitespace
        const parts = line.split(/\s+/);

        // Detect if this is a table row:
        // Must have 2-8 columns
        // Must be mostly numbers or math symbols
        let isTableRow = false;

        if (parts.length >= 2 && parts.length <= 8) {
            // Count numeric-looking parts
            const numericParts = parts.filter(p => {
                // Numbers, decimals, negatives, fractions, math operators, Greek letters, subscripts
                return /^[\d.∑xy∑\-\+\*/()^=≈≤≥<>]+$/.test(p) || !isNaN(parseFloat(p));
            }).length;

            // If 70% or more parts are numeric, it's likely table data
            if (numericParts / parts.length >= 0.7) {
                isTableRow = true;
            }
        }

        if (isTableRow) {
            // Convert spaces to pipes
            line = parts.join(' | ');
            inTableSection = true;
            lastWasTable = true;
        } else {
            // If line starts with a letter and we were in a table, we're exiting
            if (lastWasTable && /^[A-Za-z]/.test(line)) {
                inTableSection = false;
            }
            lastWasTable = false;
        }

        processed.push(line);
    }

    return processed.join('\n');
}

export const uploadRouter = express.Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype !== 'application/pdf') {
            cb(new Error('Only PDF files are allowed'));
        } else {
            cb(null, true);
        }
    },
});

// Upload PDFs
uploadRouter.post(
    '/',
    upload.array('pdfs', 20),
    validateUpload,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { sessionId, subject } = req.body;

            logger.info(`Upload endpoint called - sessionId: ${sessionId}, subject: ${subject}, files: ${req.files?.length || 0}`);

            if (!req.files || req.files.length === 0) {
                return res.status(400).json({ error: 'No PDF files provided' });
            }

            if (!sessionId) {
                logger.error('No sessionId provided in upload');
                return res.status(400).json({ error: 'sessionId is required' });
            }

            const processed = [];
            for (const file of req.files) {
                try {
                    logger.info(`Processing PDF: ${file.originalname}, buffer size: ${file.buffer.length} bytes`);

                    // Use advanced PDF extraction with fallback strategies
                    const pdfData = await extractPDFText(file.buffer, file.originalname);

                    // Validate extracted text
                    if (!validateExtractedText(pdfData.text)) {
                        throw new Error('Extracted text validation failed - insufficient or invalid content');
                    }

                    logger.info(`PDF parsed: ${file.originalname}, text length: ${pdfData.text.length}, pages: ${pdfData.pages}`);

                    // Store document with validated text
                    const doc = await appendKnowledge(sessionId, {
                        name: file.originalname,
                        text: pdfData.text,
                        subject: subject || 'General',
                        pages: pdfData.pages,
                        fileSize: file.size,
                    });

                    processed.push({
                        _id: doc._id,
                        name: file.originalname,
                        pages: pdfData.pages,
                        textLength: pdfData.text.length,
                        status: 'success'
                    });
                    logger.info(`PDF processed and stored: ${file.originalname}`);
                } catch (err) {
                    logger.error(`Error processing PDF ${file.originalname}:`, err.message);
                    processed.push({
                        name: file.originalname,
                        error: err.message,
                        status: 'failed'
                    });
                }
            }

            const kb = await getKnowledge(sessionId);
            logger.info(`Retrieved knowledge base: ${kb?.documentCount || 0} documents, combined text length: ${kb?.combinedText?.length || 0}`);

            // Check for failures
            const failures = processed.filter(p => p.status === 'failed' || p.error);
            const successes = processed.filter(p => p.status === 'success');

            if (failures.length > 0 && successes.length === 0) {
                logger.error(`All PDF uploads failed. Errors: ${failures.map(f => `${f.name}: ${f.error}`).join('; ')}`);
                return res.status(400).json({
                    success: false,
                    error: `Failed to extract text from PDFs. ${failures.map(f => f.error).join(', ')}`,
                    files: processed
                });
            }

            res.json({
                success: true,
                files: processed,
                totalDocs: kb?.documentCount || 0,
                successCount: successes.length,
                failureCount: failures.length,
                warnings: failures.length > 0 ? failures.map(f => `${f.name}: ${f.error}`) : null,
                quickRef: null
            });
        } catch (err) {
            next(err);
        }
    }
);

// Get knowledge base info
uploadRouter.get('/:sessionId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const kb = await getKnowledge(req.params.sessionId);
        if (!kb) {
            return res.json({ documents: [], subject: 'General' });
        }
        res.json({
            documents: kb.documents,
            subject: kb.subject,
            documentCount: kb.documentCount,
        });
    } catch (err) {
        next(err);
    }
});

// Clear knowledge base
// Delete a specific PDF/document
uploadRouter.delete('/:sessionId/:docId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const { sessionId, docId } = req.params;
        logger.info(`Delete document requested - sessionId: ${sessionId}, docId: ${docId}`);

        // Find the document to get its name for cache removal
        const doc = await Document.findById(docId);
        if (!doc) {
            logger.warn(`Document not found: ${docId}`);
            return res.status(404).json({ error: 'Document not found' });
        }

        const docName = doc.name;

        // Delete the document
        await Document.findByIdAndDelete(docId);
        logger.info(`Document deleted: ${docName} (${docId})`);

        // Remove from QuickReference cache if it exists
        await QuickReference.findOneAndUpdate(
            { sessionId },
            { $pull: { pdfData: { pdfName: docName } } }
        );
        logger.info(`Removed ${docName} from QuickReference cache for session ${sessionId}`);

        res.json({ success: true, message: `Document ${docName} deleted` });
    } catch (err) {
        logger.error(`Delete document error: ${err.message}`);
        next(err);
    }
});

// Delete all documents (clear knowledge base)
uploadRouter.delete('/:sessionId', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        await clearKnowledge(req.params.sessionId);
        logger.info(`Knowledge cleared for session ${req.params.sessionId}`);
        res.json({ success: true });
    } catch (err) {
        next(err);
    }
});

// Extract quick reference (manual trigger, following flashcard pattern)
uploadRouter.post('/:sessionId/extract-reference', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const sessionId = req.params.sessionId;

        // CHECK CACHE: Return existing extraction if available (either full cache or partial)
        logger.info(`🔍 Checking cache for extraction - session: ${sessionId}`);
        const cachedQuickRef = await QuickReference.findOne({ sessionId }).lean();
        const cachedExamples = await SolvedExamples.findOne({ sessionId }).lean();

        // Return cache if EITHER has data (not both required)
        const hasQuickRefCache = cachedQuickRef && (cachedQuickRef.formulas?.length > 0 || cachedQuickRef.definitions?.length > 0 || cachedQuickRef.dates?.length > 0 || cachedQuickRef.concepts?.length > 0);
        const hasExamplesCache = cachedExamples && cachedExamples.solvedExamples?.length > 0;

        if (hasQuickRefCache || hasExamplesCache) {
            logger.info(`✅ CACHE HIT: Returning cached extraction for session ${sessionId}`);
            logger.info(`   - QuickReference: ${cachedQuickRef?.formulas?.length || 0} formulas, ${cachedQuickRef?.definitions?.length || 0} definitions, ${cachedQuickRef?.dates?.length || 0} dates, ${cachedQuickRef?.concepts?.length || 0} concepts`);
            
            // Log sample formula to verify workedExample is present
            if (cachedQuickRef?.formulas && cachedQuickRef.formulas.length > 0) {
                const firstFormula = cachedQuickRef.formulas[0];
                logger.info(`   - Formula sample: ${firstFormula.title}, has workedExample: ${!!firstFormula.workedExample}`);
                if (firstFormula.workedExample) {
                    logger.info(`     → workedExample keys: ${Object.keys(firstFormula.workedExample).join(', ')}`);
                }
            }
            
            logger.info(`   - SolvedExamples: ${cachedExamples?.solvedExamples?.length || 0} examples`);
            
            // Log sample example to verify stepByStepSolution is present
            if (cachedExamples?.solvedExamples && cachedExamples.solvedExamples.length > 0) {
                const firstExample = cachedExamples.solvedExamples[0];
                logger.info(`   - Example sample: ${firstExample.title}, has stepByStepSolution: ${!!firstExample.stepByStepSolution}`);
                if (firstExample.stepByStepSolution) {
                    logger.info(`     → ${firstExample.stepByStepSolution.length} steps`);
                }
            }
            
            return res.json({
                formulas: cachedQuickRef?.formulas || [],
                definitions: cachedQuickRef?.definitions || [],
                dates: cachedQuickRef?.dates || [],
                concepts: cachedQuickRef?.concepts || [],
                solvedExamples: cachedExamples?.solvedExamples || [],
                source: 'cache'
            });
        }

        logger.info(`⏳ CACHE MISS: Proceeding with AI extraction for session ${sessionId}`);

        const kb = await getKnowledge(sessionId);
        if (!kb) {
            logger.warn(`No knowledge base found for session ${sessionId}`);
            return res.status(404).json({ error: 'No knowledge base found' });
        }

        if (!kb.combinedText || kb.combinedText.trim().length === 0) {
            logger.warn(`Empty combined text for session ${sessionId}`);
            return res.status(400).json({ error: 'No text content to extract from' });
        }

        logger.info(`Extracting quick reference and solved examples for session ${sessionId}, text length: ${kb.combinedText.length}`);

        // PHASE 1: Extract formulas, definitions, concepts, dates (focus on QuickReference)
        const quickRefPrompt = `Extract ALL formulas, ALL definitions, ALL key concepts, and ALL important dates from material. 

For EVERY formula: Create a REAL-LIFE worked example (NOT from material, but realistic application). Include: title, content (the formula), variableExplanation, howItWorks, whenToUse, workedExample{problemStatement, givenData, solution with steps, finalAnswer, explanation}.

Return ONLY this valid JSON with NO markdown:
{
  "formulas": [{"title": "Formula Name", "content": "formula", "variableExplanation": "vars explained", "howItWorks": "explanation", "whenToUse": "when", "workedExample": {"problemStatement": "example problem", "givenData": "values", "solution": "step by step solution", "finalAnswer": "answer", "explanation": "why"}, "category": "formula"}],
  "definitions": [{"title": "term", "content": "definition", "category": "definition"}],
  "dates": [{"title": "event", "content": "date and description", "category": "date"}],
  "concepts": [{"title": "concept", "content": "explanation", "category": "concept"}]
}

Extract ALL items - do NOT skip or limit:`;

        logger.info(`PHASE 1: Extracting quick reference (formulas, definitions, etc.) with ${kb.combinedText.length} chars`);
        const quickRefRaw = await extractStructured(quickRefPrompt, kb.combinedText, 'QUICK_REFERENCE');
        logger.info(`PHASE 1: QuickRef response received: ${quickRefRaw.slice(0, 300)}...`);

        // PHASE 2: Extract solved examples separately (dedicated extraction for completeness)
        const examplesPrompt = `CRITICAL: Extract ABSOLUTELY EVERY single solved example, worked problem, exercise solution, and numerical example from the material. Do NOT skip any. Search through ALL sections: examples, problems, exercises, questions with solutions, case studies, applications.

For EVERY example found, extract: title, problemStatement (exact problem), givenInformation (all data), stepByStepSolution array where EACH step has {step number, description, operation type, calculation with ALL work shown, result}.

Return ONLY this valid JSON with NO markdown or extra text:
{
  "solvedExamples": [
    {"title": "Example Name", "problemStatement": "problem text", "givenInformation": "all values", "stepByStepSolution": [{"step": 1, "description": "step desc", "operation": "op", "calculation": "show calculation", "result": "numeric result"}], "finalAnswer": "answer", "explanation": "why", "keyPoints": ["point"], "relatedFormulas": ["formula"], "difficulty": "medium"}
  ]
}

Extract ALL examples - do NOT limit, do NOT skip any:`;

        logger.info(`PHASE 2: Extracting solved examples with ${kb.combinedText.length} chars`);
        const examplesRaw = await extractStructured(examplesPrompt, kb.combinedText, 'EXAMPLES_ONLY');
        logger.info(`PHASE 2: Examples response received: ${examplesRaw.slice(0, 300)}...`);

        let data = { formulas: [], definitions: [], dates: [], concepts: [], solvedExamples: [] };
        try {
            // Parse Phase 1: QuickReference data
            let cleanedQuickRef = quickRefRaw;
            if (cleanedQuickRef.includes('```')) {
                cleanedQuickRef = cleanedQuickRef.replace(/```(json)?\n?/g, '').trim();
                logger.info(`PHASE 1: Stripped markdown code blocks`);
            }

            // Extract JSON from response if wrapped in text
            let jsonStr = cleanedQuickRef;
            const jsonStartIdx = cleanedQuickRef.indexOf('{');
            const jsonEndIdx = cleanedQuickRef.lastIndexOf('}');
            if (jsonStartIdx !== -1 && jsonEndIdx !== -1) {
                jsonStr = cleanedQuickRef.substring(jsonStartIdx, jsonEndIdx + 1);
            }

            let parsedQuickRef = JSON.parse(jsonStr);

            // If parsed is an array, it's probably wrong format - wrap it
            if (Array.isArray(parsedQuickRef)) {
                logger.warn('PHASE 1: Groq returned an array instead of object, wrapping...');
                parsedQuickRef = { items: parsedQuickRef };
            }

            // Ensure all fields exist and are arrays
            // First, log the raw parsed data before filtering
            logger.info(`PHASE 1 raw parsed: ${parsedQuickRef.formulas?.length || 0} formulas (before filtering)`);
            if (parsedQuickRef.formulas && parsedQuickRef.formulas.length > 0) {
                const firstRaw = parsedQuickRef.formulas[0];
                logger.info(`   - First formula has: title=${!!firstRaw.title}, content=${!!firstRaw.content}, workedExample=${!!firstRaw.workedExample}`);
                if (firstRaw.workedExample) {
                    logger.info(`     → workedExample keys: ${Object.keys(firstRaw.workedExample).join(', ')}`);
                }
            }
            
            data = {
                formulas: Array.isArray(parsedQuickRef.formulas) ? parsedQuickRef.formulas.filter(f => {
                    const hasRequired = f.title && f.content && f.workedExample;
                    if (!hasRequired && f.title) {
                        logger.warn(`Filtering out formula "${f.title}": title=${!!f.title}, content=${!!f.content}, workedExample=${!!f.workedExample}`);
                    }
                    return hasRequired;
                }) : [],
                definitions: Array.isArray(parsedQuickRef.definitions) ? parsedQuickRef.definitions.filter(f => f.title && f.content) : [],
                dates: Array.isArray(parsedQuickRef.dates) ? parsedQuickRef.dates.filter(f => f.title && f.content) : [],
                concepts: Array.isArray(parsedQuickRef.concepts) ? parsedQuickRef.concepts.filter(f => f.title && f.content) : [],
                solvedExamples: []
            };

            logger.info(`PHASE 1 parsed: ${data.formulas.length} formulas, ${data.definitions.length} definitions, ${data.dates.length} dates, ${data.concepts.length} concepts`);

            // Parse Phase 2: Solved Examples
            let cleanedExamples = examplesRaw;
            if (cleanedExamples.includes('```')) {
                cleanedExamples = cleanedExamples.replace(/```(json)?\n?/g, '').trim();
                logger.info(`PHASE 2: Stripped markdown code blocks`);
            }

            // Extract JSON from response if wrapped in text
            let exampleJsonStr = cleanedExamples;
            const exJsonStartIdx = cleanedExamples.indexOf('{');
            const exJsonEndIdx = cleanedExamples.lastIndexOf('}');
            if (exJsonStartIdx !== -1 && exJsonEndIdx !== -1) {
                exampleJsonStr = cleanedExamples.substring(exJsonStartIdx, exJsonEndIdx + 1);
            }

            let parsedExamples = JSON.parse(exampleJsonStr);

            // If parsed is an array, it's probably wrong format - wrap it
            if (Array.isArray(parsedExamples)) {
                logger.warn('PHASE 2: Groq returned an array instead of object, wrapping...');
                parsedExamples = { solvedExamples: parsedExamples };
            }

            // Special handling for solvedExamples with recovery logic
            if (Array.isArray(parsedExamples.solvedExamples)) {
                data.solvedExamples = parsedExamples.solvedExamples
                    .map((ex, idx) => {
                        // Validate and recover incomplete examples
                        if (!ex.problemStatement) {
                            logger.warn(`Example ${idx}: Missing problemStatement`);
                            return null;
                        }

                        // Handle both old format (solution string) and new format (stepByStepSolution array)
                        let steps = [];

                        if (Array.isArray(ex.stepByStepSolution) && ex.stepByStepSolution.length > 0) {
                            // New format: already has steps
                            steps = ex.stepByStepSolution;
                        } else if (typeof ex.solution === 'string' && ex.solution.trim().length > 0) {
                            // Old format: convert solution string to steps
                            logger.warn(`Example ${idx}: Converting solution string to steps`);
                            // Split by step markers and create steps array
                            const stepMatches = ex.solution.match(/Step\s*\d+:?[^\n]*/gi) || [];
                            steps = stepMatches.length > 0
                                ? stepMatches.map((stepText, i) => ({
                                    step: i + 1,
                                    description: stepText.replace(/Step\s*\d+:?\s*/i, ''),
                                    operation: 'calculation',
                                    calculation: stepText,
                                    result: 'intermediate'
                                }))
                                : [];
                        }

                        // Require at least problemStatement and finalAnswer, or some solution format
                        if (steps.length === 0 && !ex.finalAnswer) {
                            logger.warn(`Example ${idx}: No steps or finalAnswer, skipping`);
                            return null;
                        }

                        // Return recovered/validated example
                        return {
                            title: ex.title || 'Problem',
                            problemStatement: ex.problemStatement,
                            givenInformation: ex.givenInformation || '',
                            stepByStepSolution: steps.length > 0 ? steps : [
                                {
                                    step: 1,
                                    description: 'Solution',
                                    operation: 'solve',
                                    calculation: ex.solution || '',
                                    result: ex.finalAnswer || ''
                                }
                            ],
                            dataTable: ex.dataTable || null,
                            finalAnswer: ex.finalAnswer || 'See steps above',
                            explanation: ex.explanation || '',
                            keyPoints: Array.isArray(ex.keyPoints) ? ex.keyPoints : [],
                            relatedFormulas: Array.isArray(ex.relatedFormulas) ? ex.relatedFormulas : [],
                            relatedConcepts: Array.isArray(ex.relatedConcepts) ? ex.relatedConcepts : [],
                            difficulty: ex.difficulty || 'medium'
                        };
                    })
                    .filter(ex => ex !== null);

                logger.info(`Filtered solvedExamples: ${parsedExamples.solvedExamples.length} total, ${data.solvedExamples.length} valid`);
            }

            // Post-process to convert any space-separated tables to pipe-delimited format
            // Convert tables in formulas' workedExample
            data.formulas = data.formulas.map(formula => {
                if (formula.workedExample && formula.workedExample.solution) {
                    formula.workedExample.solution = convertSpaceTablesToPipes(formula.workedExample.solution);
                }
                return formula;
            });

            // Convert tables in solved examples
            data.solvedExamples = data.solvedExamples.map(ex => {
                if (ex.stepByStepSolution && Array.isArray(ex.stepByStepSolution)) {
                    ex.stepByStepSolution = ex.stepByStepSolution.map(step => {
                        const originalCalc = step.calculation;
                        const newCalc = step.calculation ? convertSpaceTablesToPipes(step.calculation) : step.calculation;
                        if (originalCalc !== newCalc) {
                            logger.info(`Table conversion in step: ${originalCalc?.substring(0, 50)} → ${newCalc?.substring(0, 50)}`);
                        }
                        return {
                            ...step,
                            calculation: newCalc
                        };
                    });
                }
                if (ex.dataTable) {
                    ex.dataTable = convertSpaceTablesToPipes(ex.dataTable);
                }
                return ex;
            });

            const total = data.formulas.length + data.definitions.length + data.dates.length + data.concepts.length;
            logger.info(`Extraction completed: QuickRef=${total}, Examples=${data.solvedExamples.length}`);

            if (total === 0 && data.solvedExamples.length === 0) {
                logger.warn('Extraction succeeded but returned no items');
            }
        } catch (parseErr) {
            logger.error(`JSON parse error: ${parseErr.message}`);
            logger.error(`Error details: ${parseErr.stack}`);
            // data already has empty arrays from initialization
        }

        // Save to MongoDB
        logger.info(`📝 About to save extracted data:`);
        logger.info(`   - Formulas: ${data.formulas.length}, first has workedExample: ${data.formulas[0]?.workedExample ? 'YES' : 'NO'}`);
        logger.info(`   - SolvedExamples: ${data.solvedExamples.length}, first has steps: ${data.solvedExamples[0]?.stepByStepSolution?.length || 0}`);
        
        const saved = await QuickReference.findOneAndUpdate(
            { sessionId: req.params.sessionId },
            {
                formulas: data.formulas,
                definitions: data.definitions,
                dates: data.dates,
                concepts: data.concepts,
                updatedAt: new Date()
            },
            { upsert: true, new: true }
        );

        logger.info(`✅ Quick reference saved to DB for session ${req.params.sessionId}`);
        logger.info(`   - Saved formulas: ${saved.formulas?.length || 0}, first has workedExample: ${saved.formulas?.[0]?.workedExample ? 'YES' : 'NO'}`);
        if (saved.formulas?.[0]?.workedExample) {
            logger.info(`     → workedExample keys: ${Object.keys(saved.formulas[0].workedExample).join(', ')}`);
        }

        // Save solved examples to database
        if (data.solvedExamples.length > 0) {
            const savedExamples = await SolvedExamples.findOneAndUpdate(
                { sessionId: req.params.sessionId },
                {
                    sessionId: req.params.sessionId,
                    solvedExamples: data.solvedExamples,
                    extractedAt: new Date(),
                },
                { upsert: true, new: true }
            );
            logger.info(`✅ Saved ${data.solvedExamples.length} examples to database`);
            logger.info(`   - First example has ${savedExamples.solvedExamples?.[0]?.stepByStepSolution?.length || 0} steps`);
            if (savedExamples.solvedExamples?.[0]) {
                const firstEx = savedExamples.solvedExamples[0];
                logger.info(`   - Example keys in DB: ${Object.keys(firstEx).join(', ')}`);
                logger.info(`   - Has stepByStepSolution: ${!!firstEx.stepByStepSolution}`);
                logger.info(`   - Has givenInformation: ${!!firstEx.givenInformation}`);
                logger.info(`   - Has explanation: ${!!firstEx.explanation}`);
            }
        }

        res.json({
            formulas: data.formulas,
            definitions: data.definitions,
            dates: data.dates,
            concepts: data.concepts,
            solvedExamples: data.solvedExamples,
            source: 'ai'
        });
    } catch (err) {
        logger.error(`Extract reference error: ${err.message}`);
        logger.error(`Stack: ${err.stack}`);
        next(err);
    }
});
// Extract solved examples from PDFs
uploadRouter.post('/:sessionId/extract-examples', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const sessionId = req.params.sessionId;

        // CHECK CACHE: Return existing examples if available
        logger.info(`🔍 Checking cache for solved examples - session: ${sessionId}`);
        const cachedExamples = await SolvedExamples.findOne({ sessionId }).lean();

        if (cachedExamples && cachedExamples.solvedExamples && cachedExamples.solvedExamples.length > 0) {
            logger.info(`✅ CACHE HIT: Returning cached solved examples for session ${sessionId} (${cachedExamples.solvedExamples.length} examples)`);
            
            // Log sample example to verify stepByStepSolution is present
            if (cachedExamples.solvedExamples.length > 0) {
                const firstExample = cachedExamples.solvedExamples[0];
                logger.info(`   - Example sample: ${firstExample.title}, has stepByStepSolution: ${!!firstExample.stepByStepSolution}`);
                if (firstExample.stepByStepSolution) {
                    logger.info(`     → ${firstExample.stepByStepSolution.length} steps`);
                }
            }
            
            return res.json({
                solvedExamples: cachedExamples.solvedExamples,
                source: 'cache'
            });
        }

        logger.info(`⏳ CACHE MISS: Proceeding with AI extraction for session ${sessionId}`);

        const kb = await getKnowledge(sessionId);
        if (!kb) {
            logger.warn(`No knowledge base found for session ${sessionId}`);
            return res.status(404).json({ error: 'No knowledge base found' });
        }

        if (!kb.combinedText || kb.combinedText.trim().length === 0) {
            logger.warn(`Empty combined text for session ${sessionId}`);
            return res.status(400).json({ error: 'No text content to extract from' });
        }

        logger.info(`Extracting solved examples for session ${sessionId}`);

        const prompt = `Extract ALL solved examples and worked problems from this material.

CRITICAL: Extract EVERY example - do NOT skip or limit.

STRUCTURE FOR EACH EXAMPLE:
- title, problemStatement, givenInformation
- stepByStepSolution: array with {step, description, operation, calculation, result}
- dataTable (if applicable), finalAnswer, explanation
- keyPoints, relatedFormulas, relatedConcepts, difficulty

Return ONLY this JSON (no markdown):
{
  "solvedExamples": [
    {
      "title": "problem name",
      "problemStatement": "exact problem",
      "givenInformation": "given values",
      "stepByStepSolution": [
        {"step": 1, "description": "what step 1 does", "operation": "operation type", "calculation": "show all work", "result": "step 1 result"},
        {"step": 2, "description": "what step 2 does", "operation": "operation type", "calculation": "show all work", "result": "step 2 result"}
      ],
      "dataTable": null,
      "finalAnswer": "the answer",
      "explanation": "why",
      "keyPoints": ["point"],
      "relatedFormulas": ["formulas"],
      "relatedConcepts": ["concepts"],
      "difficulty": "easy"
    }
  ]
}

Extract ALL examples NOW:`;

        logger.info(`Calling Groq for examples extraction with ${kb.combinedText.length} chars`);
        const raw = await extractStructured(prompt, kb.combinedText, 'QUICK_REFERENCE');
        logger.info(`Examples response received: ${raw.slice(0, 300)}...`);

        let data = { solvedExamples: [] };
        try {
            let cleanedRaw = raw;
            if (cleanedRaw.includes('```')) {
                cleanedRaw = cleanedRaw.replace(/```(json)?\n?/g, '').trim();
            }

            let parsed = JSON.parse(cleanedRaw);

            if (Array.isArray(parsed)) {
                parsed = { solvedExamples: parsed };
            }

            data = {
                solvedExamples: Array.isArray(parsed.solvedExamples)
                    ? parsed.solvedExamples.filter(ex => ex.problemStatement && ex.stepByStepSolution && Array.isArray(ex.stepByStepSolution) && ex.stepByStepSolution.length > 0)
                    : []
            };

            const total = data.solvedExamples.length;
            logger.info(`Solved examples extracted: Total=${total}`);

            // Save to database
            await SolvedExamples.findOneAndUpdate(
                { sessionId: req.params.sessionId },
                {
                    sessionId: req.params.sessionId,
                    solvedExamples: data.solvedExamples,
                    extractedAt: new Date(),
                },
                { upsert: true, new: true }
            );

            if (total === 0) {
                logger.warn('No solved examples found in material');
            }
        } catch (parseErr) {
            logger.error(`JSON parse error for examples: ${parseErr.message}`);
            logger.error(`Raw response (first 1000 chars): ${raw.slice(0, 1000)}`);
        }

        res.json({
            ...data,
            source: 'ai'
        });
    } catch (err) {
        logger.error(`Extract examples error: ${err.message}`);
        next(err);
    }
});

// Get saved solved examples (don't re-extract)
uploadRouter.get('/:sessionId/solved-examples', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const examples = await SolvedExamples.findOne({ sessionId: req.params.sessionId });

        if (!examples) {
            return res.json({ solvedExamples: [] });
        }

        logger.info(`Retrieved saved examples for session ${req.params.sessionId}: ${examples.solvedExamples.length} examples`);
        res.json(examples);
    } catch (err) {
        logger.error(`Get examples error: ${err.message}`);
        next(err);
    }
});

// Get list of available PDFs with extraction status
uploadRouter.get('/:sessionId/pdf-list', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const sessionId = req.params.sessionId;
        logger.info(`PDF list requested for session: ${sessionId}`);

        const kb = await getKnowledge(sessionId);
        logger.info(`getKnowledge returned: kb=${kb ? 'exists' : 'null'}, documentCount=${kb?.documentCount || 0}`);

        if (!kb) {
            logger.warn(`No knowledge base found for session ${sessionId}`);
            return res.json({ pdfs: [] });
        }

        logger.info(`Knowledge base documents: ${JSON.stringify(kb.documents?.map(d => d.name) || [])}`);

        const quickRef = await QuickReference.findOne({ sessionId });
        logger.info(`QuickReference found: ${quickRef ? 'yes' : 'no'}`);

        const pdfs = (kb.documents || []).map(doc => ({
            name: doc.name,
            pages: doc.pages,
            fileSize: doc.fileSize,
            extracted: quickRef?.pdfData?.some(p => p.pdfName === doc.name) || false,
            extractedAt: quickRef?.pdfData?.find(p => p.pdfName === doc.name)?.extractedAt,
        }));

        logger.info(`Retrieved PDF list for session ${sessionId}: ${pdfs.length} PDFs - ${JSON.stringify(pdfs.map(p => p.name))}`);
        res.json({ pdfs });
    } catch (err) {
        logger.error(`Get PDF list error: ${err.message}`);
        logger.error(`Stack: ${err.stack}`);
        next(err);
    }
});

// Extract quick reference from a specific PDF
uploadRouter.post('/:sessionId/extract-reference-pdf', validateSessionId, handleValidationErrors, async (req, res, next) => {
    try {
        const { pdfName } = req.body;

        if (!pdfName) {
            return res.status(400).json({ error: 'pdfName is required' });
        }

        // First check if data is already cached in database
        const existingQuickRef = await QuickReference.findOne({ sessionId: req.params.sessionId });
        if (existingQuickRef && existingQuickRef.pdfData) {
            const cachedPdf = existingQuickRef.pdfData.find(p => p.pdfName === pdfName);
            if (cachedPdf) {
                logger.info(`Retrieved cached data for ${pdfName} from database for session ${req.params.sessionId}`);
                return res.json({
                    source: 'cache',
                    formulas: cachedPdf.formulas || [],
                    definitions: cachedPdf.definitions || [],
                    dates: cachedPdf.dates || [],
                    concepts: cachedPdf.concepts || [],
                    pdfName: pdfName,
                });
            }
        }

        // Get the specific PDF text
        const doc = await getKnowledge(req.params.sessionId);
        if (!doc) {
            logger.warn(`No knowledge base found for session ${req.params.sessionId}`);
            return res.status(404).json({ error: 'No knowledge base found' });
        }

        const pdfDoc = doc.documents?.find(d => d.name === pdfName);
        if (!pdfDoc) {
            return res.status(404).json({ error: `PDF '${pdfName}' not found` });
        }

        const pdfText = pdfDoc.text;
        if (!pdfText || pdfText.trim().length === 0) {
            logger.warn(`Empty text for PDF ${pdfName}`);
            return res.status(400).json({ error: `No text content in ${pdfName}` });
        }

        logger.info(`Extracting quick reference from specific PDF: ${pdfName}, text length: ${pdfText.length}`);

        // COMBINED PROMPT: Extract both QuickReference AND Examples for THIS PDF in ONE call
        const prompt = `EXTRACT COMPLETELY AND COMPREHENSIVELY from this study material PDF. DO NOT SKIP OR LIMIT.

CRITICAL REQUIREMENTS FOR FORMULAS:
- Extract EVERY formula or equation in this PDF
- FOR EACH FORMULA, include a REAL-LIFE BASED worked example showing practical application
- Real-life examples should be PRACTICAL, RELATABLE, and based on REAL WORLD SCENARIOS
- Do NOT extract examples from the PDF material - CREATE realistic examples based on real-world usage
- Examples should demonstrate practical applications: business, science, engineering, daily life, etc.
- EVERY formula MUST have a workedExample - this is non-negotiable

EXTRACTION TARGETS:
1. FORMULAS: Extract EVERY formula or equation in this PDF
   - If there are formulas, extract all of them (not just 2-3)
   - Include all variants
   - MUST include worked example for EACH formula

2. DEFINITIONS: Extract all key terms and definitions

3. CONCEPTS: Extract all major concepts

4. DATES: Extract all important dates and events

5. SOLVED EXAMPLES: Extract EVERY worked problem and solved example
   - Include all steps, calculations, and tables
   - Format clearly for understanding

FOR EACH FORMULA:
- Exact formula/equation from the material
- Detailed explanation of components
- When and why to use it
- REQUIRED: Complete REAL-LIFE BASED worked example demonstrating practical application
  - Use realistic scenarios: business calculations, physics problems, engineering design, daily life situations
  - Do NOT copy examples from the material
  - Create practical, relatable examples

FOR EACH SOLVED EXAMPLE:
- MUST have: title, problemStatement, stepByStepSolution (as array), finalAnswer
- stepByStepSolution MUST be an array where EACH step has: step number, description, operation, calculation, result
- If solution is continuous text, break it into numbered steps with clear intermediate results
- Given information: all provided values or conditions
- Step-by-step solution with ALL calculations shown
- Tables formatted with pipe separators (|)
- Final answer and explanation
- Extract EVERY example - do NOT skip or compress

Example of correct stepByStepSolution in JSON:
[
  {"step": 1, "description": "Find the first component", "operation": "multiplication", "calculation": "mass × gravity = 10 × 9.8 = 98", "result": "98 N"},
  {"step": 2, "description": "Add the second force", "operation": "addition", "calculation": "98 + 20 = 118", "result": "118 N"}
]

Return ONLY valid JSON with this structure:
{
  "formulas": [
    {
      "title": "formula name",
      "content": "the actual formula/equation as written in material",
      "variableExplanation": "explanation of each symbol and variable",
      "howItWorks": "detailed explanation of how this formula works",
      "whenToUse": "specific situations where this formula applies",
      "workedExample": {
        "problemStatement": "A REALISTIC REAL-LIFE problem demonstrating this formula (e.g., calculating loan interest, building design, speed calculations, chemistry reactions, etc.)",
        "givenData": "REALISTIC values/data that would be used in this real-world scenario with units",
        "solution": "Step 1: Description of what you're calculating\\nCalculation: show all mathematical work\\nResult: what this step produces\\n\\nStep 2: Description\\nCalculation: ...\\nResult: ...\\n\\n(Include all steps and tables formatted with | separators)",
        "finalAnswer": "The final answer clearly stated with proper units and context explaining what it means",
        "explanation": "Why this answer is correct and how the formula applies in this real-world context"
      },
      "category": "formula"
    }
  ],
  "definitions": [
    {"title": "term", "content": "definition from material", "category": "definition"}
  ],
  "dates": [
    {"title": "event/concept", "content": "date and description", "category": "date"}
  ],
  "concepts": [
    {"title": "concept name", "content": "explanation from material", "category": "concept"}
  ],
  "solvedExamples": [
    {
      "title": "Problem title or name",
      "problemStatement": "The exact problem statement from the material",
      "givenInformation": "All given values, conditions, and data",
      "stepByStepSolution": [
        {
          "step": 1,
          "description": "Clear description of what you're doing in this step",
          "operation": "What operation or calculation is being performed",
          "calculation": "Show the actual mathematical work:\\nCalculation: formula or operation\\nValue1 | Value2 | Value3\\nResult1 | Result2 | Result3\\n\\nIf data table exists, format with | separators",
          "result": "The result of this step"
        }
      ],
      "dataTable": "If there's a data table in the problem: Header1 | Header2 | Header3\\nValue1 | Value2 | Value3\\nValue1 | Value2 | Value3",
      "finalAnswer": "The final answer clearly and completely stated",
      "explanation": "Why this answer is correct and key insights",
      "keyPoints": ["Important point 1", "Important point 2"],
      "relatedFormulas": ["Formula used"],
      "relatedConcepts": ["Concept applied"],
      "difficulty": "easy|medium|hard",
      "pageReference": ""
    }
  ]
}

Extract ALL items NOW - get every formula, definition, date, concept, and solved example. Return the complete JSON:`;

        logger.info(`Calling Groq for combined extraction (QuickRef + Examples) for ${pdfName}`);
        const raw = await extractStructured(prompt, pdfText, 'QUICK_REFERENCE');
        logger.info(`Groq response received for ${pdfName}: ${raw.slice(0, 300)}...`);

        let data = { formulas: [], definitions: [], dates: [], concepts: [], solvedExamples: [] };
        try {
            let cleanedRaw = raw;
            if (cleanedRaw.includes('```')) {
                cleanedRaw = cleanedRaw.replace(/```(json)?\n?/g, '').trim();
                logger.info(`Stripped markdown code blocks`);
            }

            let parsed = JSON.parse(cleanedRaw);

            if (Array.isArray(parsed)) {
                logger.warn('Groq returned an array instead of object, wrapping...');
                parsed = { items: parsed };
            }

            data = {
                formulas: Array.isArray(parsed.formulas) ? parsed.formulas.filter(f => f.title && f.content && f.workedExample) : [],
                definitions: Array.isArray(parsed.definitions) ? parsed.definitions.filter(f => f.title && f.content) : [],
                dates: Array.isArray(parsed.dates) ? parsed.dates.filter(f => f.title && f.content) : [],
                concepts: Array.isArray(parsed.concepts) ? parsed.concepts.filter(f => f.title && f.content) : [],
                solvedExamples: []
            };

            // Special handling for solvedExamples with recovery logic (same as main extraction)
            if (Array.isArray(parsed.solvedExamples)) {
                data.solvedExamples = parsed.solvedExamples
                    .map((ex, idx) => {
                        // Validate and recover incomplete examples
                        if (!ex.problemStatement) {
                            logger.warn(`PDF ${pdfName} Example ${idx}: Missing problemStatement`);
                            return null;
                        }

                        // Handle both old format (solution string) and new format (stepByStepSolution array)
                        let steps = [];

                        if (Array.isArray(ex.stepByStepSolution) && ex.stepByStepSolution.length > 0) {
                            // New format: already has steps
                            steps = ex.stepByStepSolution;
                        } else if (typeof ex.solution === 'string' && ex.solution.trim().length > 0) {
                            // Old format: convert solution string to steps
                            logger.warn(`PDF ${pdfName} Example ${idx}: Converting solution string to steps`);
                            // Split by step markers and create steps array
                            const stepMatches = ex.solution.match(/Step\s*\d+:?[^\n]*/gi) || [];
                            steps = stepMatches.length > 0
                                ? stepMatches.map((stepText, i) => ({
                                    step: i + 1,
                                    description: stepText.replace(/Step\s*\d+:?\s*/i, ''),
                                    operation: 'calculation',
                                    calculation: stepText,
                                    result: 'intermediate'
                                }))
                                : [];
                        }

                        // Require at least problemStatement and finalAnswer, or some solution format
                        if (steps.length === 0 && !ex.finalAnswer) {
                            logger.warn(`PDF ${pdfName} Example ${idx}: No steps or finalAnswer, skipping`);
                            return null;
                        }

                        // Return recovered/validated example
                        return {
                            title: ex.title || 'Problem',
                            problemStatement: ex.problemStatement,
                            givenInformation: ex.givenInformation || '',
                            stepByStepSolution: steps.length > 0 ? steps : [
                                {
                                    step: 1,
                                    description: 'Solution',
                                    operation: 'solve',
                                    calculation: ex.solution || '',
                                    result: ex.finalAnswer || ''
                                }
                            ],
                            dataTable: ex.dataTable || null,
                            finalAnswer: ex.finalAnswer || 'See steps above',
                            explanation: ex.explanation || '',
                            keyPoints: Array.isArray(ex.keyPoints) ? ex.keyPoints : [],
                            relatedFormulas: Array.isArray(ex.relatedFormulas) ? ex.relatedFormulas : [],
                            relatedConcepts: Array.isArray(ex.relatedConcepts) ? ex.relatedConcepts : [],
                            difficulty: ex.difficulty || 'medium'
                        };
                    })
                    .filter(ex => ex !== null);

                logger.info(`PDF ${pdfName} - Filtered solvedExamples: ${parsed.solvedExamples.length} total, ${data.solvedExamples.length} valid`);
            }

            // Post-process to convert any space-separated tables to pipe-delimited format
            // Convert tables in formulas' workedExample
            data.formulas = data.formulas.map(formula => {
                if (formula.workedExample && formula.workedExample.solution) {
                    formula.workedExample.solution = convertSpaceTablesToPipes(formula.workedExample.solution);
                }
                return formula;
            });

            // Convert tables in solved examples
            data.solvedExamples = data.solvedExamples.map(ex => {
                if (ex.stepByStepSolution && Array.isArray(ex.stepByStepSolution)) {
                    ex.stepByStepSolution = ex.stepByStepSolution.map(step => {
                        const originalCalc = step.calculation;
                        const newCalc = step.calculation ? convertSpaceTablesToPipes(step.calculation) : step.calculation;
                        if (originalCalc !== newCalc) {
                            logger.info(`Table conversion in step: ${originalCalc?.substring(0, 50)} → ${newCalc?.substring(0, 50)}`);
                        }
                        return {
                            ...step,
                            calculation: newCalc
                        };
                    });
                }
                if (ex.dataTable) {
                    ex.dataTable = convertSpaceTablesToPipes(ex.dataTable);
                }
                return ex;
            });

            const total = data.formulas.length + data.definitions.length + data.dates.length + data.concepts.length;
            logger.info(`Extraction completed for ${pdfName}: QuickRef=${total}, Examples=${data.solvedExamples.length}`);

            if (total === 0 && data.solvedExamples.length === 0) {
                logger.warn('Extraction succeeded but returned no items');
            }
        } catch (parseErr) {
            logger.error(`JSON parse error for ${pdfName}: ${parseErr.message}`);
            logger.error(`Raw response (first 1000 chars): ${raw.slice(0, 1000)}`);
        }

        // Save BOTH QuickReference and Examples to database from the COMBINED extraction call
        try {
            // Save QuickReference
            await QuickReference.findOneAndUpdate(
                { sessionId: req.params.sessionId },
                {
                    sessionId: req.params.sessionId,
                    formulas: data.formulas,
                    definitions: data.definitions,
                    dates: data.dates,
                    concepts: data.concepts,
                    extractedAt: new Date(),
                },
                { upsert: true, new: true }
            );
            logger.info(`Saved QuickRef to database for session ${req.params.sessionId}: formulas=${data.formulas.length}, definitions=${data.definitions.length}, dates=${data.dates.length}, concepts=${data.concepts.length}`);

            // Save SolvedExamples if present
            if (data.solvedExamples.length > 0) {
                await SolvedExamples.findOneAndUpdate(
                    { sessionId: req.params.sessionId },
                    {
                        sessionId: req.params.sessionId,
                        solvedExamples: data.solvedExamples,
                        extractedAt: new Date(),
                    },
                    { upsert: true, new: true }
                );
                logger.info(`Saved ${data.solvedExamples.length} examples to database for session ${req.params.sessionId}`);
            }
        } catch (saveErr) {
            logger.error(`Error saving to database: ${saveErr.message}`);
        }

        res.json({
            source: 'ai',
            formulas: data.formulas,
            definitions: data.definitions,
            dates: data.dates,
            concepts: data.concepts,
            solvedExamples: data.solvedExamples,
            pdfName: pdfName,
        });
    } catch (err) {
        logger.error(`Extract reference from specific PDF error: ${err.message}`);
        logger.error(`Stack: ${err.stack}`);
        next(err);
    }
});