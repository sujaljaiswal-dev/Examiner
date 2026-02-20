import mongoose from 'mongoose';

const flashcardSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        index: true,
    },
    front: {
        type: String,
        required: true,
    },
    back: {
        type: String,
        required: true,
    },
    category: {
        type: String,
        enum: ['concept', 'formula', 'definition', 'date', 'fact'],
        default: 'concept',
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium',
    },
    hint: String,
    status: {
        type: String,
        enum: ['unreviewed', 'needs-review', 'got-it'],
        default: 'unreviewed',
    },
    sourceDocument: {
        type: String,  // Track which PDF/document this came from
        default: null
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

flashcardSchema.index({ sessionId: 1, status: 1 });

export const Flashcard = mongoose.model('Flashcard', flashcardSchema);
