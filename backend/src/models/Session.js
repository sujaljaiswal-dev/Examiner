import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    subject: {
        type: String,
        default: 'General',
    },
    documents: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Document',
    }],
    flashcards: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Flashcard',
    }],
    quickReference: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'QuickReference',
    },
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 2592000, // Auto-delete after 30 days
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

sessionSchema.pre('save', function (next) {
    this.updatedAt = Date.now();
    next();
});

export const Session = mongoose.model('Session', sessionSchema);
