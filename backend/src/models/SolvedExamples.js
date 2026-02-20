import mongoose from 'mongoose';

const solvedExamplesSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    solvedExamples: [{
        title: String,
        problemStatement: String,
        solution: String,
        finalAnswer: String,
        relatedFormulas: [String],
        relatedConcepts: [String],
        difficulty: {
            type: String,
            enum: ['easy', 'medium', 'hard'],
            default: 'medium'
        },
        pageReference: String,
    }],
    extractedAt: {
        type: Date,
        default: Date.now,
    },
}, { timestamps: true });

export const SolvedExamples = mongoose.model('SolvedExamples', solvedExamplesSchema);
