import { Session } from '../models/Session.js';
import { Document } from '../models/Document.js';
import logger from './logger.js';

/**
 * Get or create a session with combined text from all documents
 */
export async function getKnowledge(sessionId) {
    try {
        logger.info(`📂 getKnowledge called for session: ${sessionId}`);

        const session = await Session.findOne({ sessionId }).lean();
        if (!session) {
            logger.warn(`⚠️ Session not found: ${sessionId}`);
            return null;
        }

        logger.info(`✅ Session found: ${sessionId}`);

        const documents = await Document.find({ sessionId }).lean();
        logger.info(`📄 Found ${documents.length} documents for session ${sessionId}`);

        if (documents.length > 0) {
            logger.info(`📋 Document breakdown:`);
            documents.forEach((d, idx) => {
                logger.info(`   ${idx + 1}. ${d.name}: ${d.text?.length || 0} chars, ${d.pages || 0} pages`);
            });
        } else {
            logger.warn(`⚠️ No documents found in session - upload may have failed`);
        }

        const combinedText = documents
            .map(d => `--- Document: ${d.name} ---\n\n${d.text}`)
            .join('\n\n');

        logger.info(`🔗 Combined text: ${combinedText.length} characters from ${documents.length} documents`);

        if (combinedText.length === 0) {
            logger.warn(`⚠️ Combined text is empty - no content to extract!`);
        }

        return {
            sessionId,
            subject: session.subject,
            documents: documents.map(d => ({ _id: d._id, name: d.name, pages: d.pages, fileSize: d.fileSize, text: d.text })),
            combinedText,
            documentCount: documents.length,
        };
    } catch (err) {
        logger.error('❌ Error fetching knowledge:', err.message);
        logger.error(`Stack: ${err.stack}`);
        return null;
    }
}

/**
 * Add new document to session
 */
export async function appendKnowledge(sessionId, newDoc) {
    try {
        // Ensure session exists
        let session = await Session.findOne({ sessionId });
        if (!session) {
            session = await Session.create({
                sessionId,
                subject: newDoc.subject || 'General',
            });
        }

        // Create document
        const doc = await Document.create({
            sessionId,
            name: newDoc.name,
            text: newDoc.text,
            pages: newDoc.pages || 0,
            subject: newDoc.subject || 'General',
            fileSize: newDoc.fileSize || 0,
        });

        // Add document to session
        session.documents.push(doc._id);
        await session.save();

        logger.info(`Document added: ${newDoc.name} to session ${sessionId}`);
        return doc;
    } catch (err) {
        logger.error('Error appending knowledge:', err.message);
        throw err;
    }
}

/**
 * Clear all knowledge for a session
 */
export async function clearKnowledge(sessionId) {
    try {
        await Session.deleteOne({ sessionId });
        await Document.deleteMany({ sessionId });
        logger.info(`Knowledge cleared for session ${sessionId}`);
    } catch (err) {
        logger.error('Error clearing knowledge:', err.message);
        throw err;
    }
}
