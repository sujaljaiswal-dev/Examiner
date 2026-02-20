import mongoose from 'mongoose';

const quickReferenceSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        index: true,
    },
    // Global data (from all PDFs)
    formulas: [{
        title: String,
        content: String,
        category: { type: String, default: 'formula' },
        variableExplanation: String,
        howItWorks: String,
        whenToUse: String,
        workedExample: {
            problemStatement: String,
            givenData: String,
            solution: String,  // Can be step-by-step text
            finalAnswer: String,
            explanation: String
        },
        realWorldExample: mongoose.Schema.Types.Mixed,
        pdfName: String, // Track which PDF this came from
    }],
    definitions: [{
        title: String,
        content: String,
        category: { type: String, default: 'definition' },
        pdfName: String,
    }],
    dates: [{
        title: String,
        content: String,
        category: { type: String, default: 'date' },
        pdfName: String,
    }],
    theorems: [{
        title: String,
        content: String,
        category: { type: String, default: 'theorem' },
        pdfName: String,
    }],
    concepts: [{
        title: String,
        content: String,
        category: { type: String, default: 'concept' },
        pdfName: String,
    }],
    // Per-PDF cache
    pdfData: [{
        pdfName: {
            type: String,
            required: true,
        },
        extractedAt: {
            type: Date,
            default: Date.now,
        },
        formulas: [mongoose.Schema.Types.Mixed],
        definitions: [mongoose.Schema.Types.Mixed],
        dates: [mongoose.Schema.Types.Mixed],
        concepts: [mongoose.Schema.Types.Mixed],
    }],
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

// Compound index for sessionId
quickReferenceSchema.index({ sessionId: 1 });

export const QuickReference = mongoose.model('QuickReference', quickReferenceSchema);
