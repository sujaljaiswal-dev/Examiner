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
        givenInformation: String,
        solution: String,  // Legacy field
        stepByStepSolution: [{
            step: Number,
            description: String,
            operation: String,
            calculation: String,
            result: mongoose.Schema.Types.Mixed  // Can be string or number
        }],
        dataTable: String,
        finalAnswer: String,
        explanation: String,
        keyPoints: [String],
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
