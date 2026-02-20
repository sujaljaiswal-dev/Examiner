import Tesseract from 'tesseract.js';
import sharp from 'sharp';
import logger from './logger.js';

/**
 * Extract text from image files (JPG, PNG) using Tesseract OCR
 */
export async function extractImageText(buffer, fileName) {
    try {
        if (!buffer || buffer.length === 0) {
            throw new Error('Image buffer is empty');
        }

        logger.info(`🖼️ Starting image text extraction for ${fileName}, buffer size: ${buffer.length} bytes`);

        // Optimize image before OCR (enhance contrast and resolution)
        let optimizedBuffer;
        try {
            optimizedBuffer = await sharp(buffer)
                .grayscale()
                .normalize()
                .toBuffer();
            logger.info(`✅ Image optimized for OCR processing`);
        } catch (sharpErr) {
            logger.warn(`⚠️ Image optimization skipped: ${sharpErr.message}, using original`);
            optimizedBuffer = buffer;
        }

        // Use Tesseract for OCR
        logger.info(`🔍 Running Tesseract OCR recognition...`);

        const result = await Tesseract.recognize(
            optimizedBuffer,
            'eng',
            {
                logger: (m) => {
                    if (m.status === 'recognizing text') {
                        logger.debug(`OCR Progress: ${Math.round(m.progress * 100)}%`);
                    }
                }
            }
        );

        const extractedText = result.data.text;

        if (!extractedText || extractedText.trim().length === 0) {
            throw new Error('No text found in image - may be too blurry or contain no readable text');
        }

        logger.info(`✅ Image extraction completed for ${fileName}: ${extractedText.length} characters extracted`);

        return {
            text: extractedText,
            confidence: result.data.confidence,
            fileName: fileName,
        };
    } catch (error) {
        logger.error(`❌ Image extraction error for ${fileName}:`, error.message);
        throw error;
    }
}

/**
 * Validate extracted image text
 */
export function validateExtractedImageText(text) {
    if (!text || typeof text !== 'string') {
        return false;
    }

    const trimmed = text.trim();
    // Require at least 100 characters to be considered valid
    return trimmed.length >= 100;
}
