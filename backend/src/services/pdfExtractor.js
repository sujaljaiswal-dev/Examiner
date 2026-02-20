import pdfParse from 'pdf-parse';
import logger from './logger.js';

/**
 * Advanced PDF extraction with multiple fallback strategies
 */
export async function extractPDFText(buffer, fileName) {
    try {
        if (!buffer || buffer.length === 0) {
            throw new Error('PDF buffer is empty');
        }

        logger.info(`Starting PDF extraction for ${fileName}, buffer size: ${buffer.length} bytes`);

        let extractedData = null;

        // Strategy 1: Try with version 2 (default)
        try {
            extractedData = await pdfParse(buffer, { version: 'v2' });
            logger.info(`PDF extracted successfully with v2 for ${fileName}`);
        } catch (v2Error) {
            logger.warn(`V2 extraction failed for ${fileName}: ${v2Error.message}`);

            // Strategy 2: Try without options
            try {
                extractedData = await pdfParse(buffer);
                logger.info(`PDF extracted successfully with default options for ${fileName}`);
            } catch (defaultError) {
                logger.warn(`Default extraction failed for ${fileName}: ${defaultError.message}`);

                // Strategy 3: Try with v1
                try {
                    extractedData = await pdfParse(buffer, { version: 'v1' });
                    logger.info(`PDF extracted successfully with v1 for ${fileName}`);
                } catch (v1Error) {
                    throw new Error(`All extraction strategies failed. Last error: ${v1Error.message}`);
                }
            }
        }

        // Validate extraction result
        if (!extractedData) {
            throw new Error('PDF parsing returned null');
        }

        if (!extractedData.text || typeof extractedData.text !== 'string') {
            throw new Error('Extracted text is not a valid string');
        }

        // Clean the extracted text
        const cleanedText = cleanPDFText(extractedData.text);

        if (cleanedText.length === 0) {
            throw new Error('PDF contains no extractable text (may be image-based or encrypted)');
        }

        logger.info(`PDF extraction completed for ${fileName}: ${cleanedText.length} characters, ${extractedData.numpages} pages`);

        return {
            text: cleanedText,
            pages: extractedData.numpages || 0,
            info: extractedData.info || {},
            metadata: extractedData.metadata || {},
        };
    } catch (error) {
        logger.error(`PDF extraction error for ${fileName}:`, error.message);
        throw error;
    }
}

/**
 * Clean extracted PDF text
 */
function cleanPDFText(text) {
    if (!text || typeof text !== 'string') return '';

    let cleaned = text
        // Remove form feeds and control characters
        .replace(/\f/g, '\n')
        .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '')
        // Normalize multiple spaces to single space
        .replace(/[ \t]+/g, ' ')
        // Normalize multiple newlines to double newline (preserve paragraph breaks)
        .replace(/\n\s*\n\s*\n+/g, '\n\n')
        // Split and clean lines
        .split('\n')
        .map(line => line.trim())
        .filter((line, index, array) => {
            // Remove empty lines but keep structure - allow one empty line between content
            if (!line) return true; // Keep empty lines initially
            return true;
        })
        .join('\n')
        // Final cleanup: remove excessive empty lines
        .split('\n')
        .reduce((acc, line) => {
            // Keep the line unless it's empty and the last line was also empty
            if (!line && acc.length > 0 && !acc[acc.length - 1]) {
                return acc;
            }
            acc.push(line);
            return acc;
        }, [])
        .join('\n')
        .trim();

    return cleaned;
}

/**
 * Validate if extracted text is likely to contain useful information
 */
export function validateExtractedText(text) {
    if (!text || typeof text !== 'string') return false;

    const cleaned = text.trim();

    // Text must have minimum length
    if (cleaned.length < 50) return false;

    // Text must have some alphanumeric content
    if (!/[a-zA-Z0-9]/.test(cleaned)) return false;

    // Check if text has reasonable line structure
    const lines = cleaned.split('\n').length;
    if (lines < 2) return false;

    return true;
}

/**
 * Get PDF metadata
 */
export function getPDFMetadata(extractedData) {
    return {
        pages: extractedData.pages || 0,
        info: extractedData.info || {},
        metadata: extractedData.metadata || {},
        textLength: extractedData.text?.length || 0,
    };
}
