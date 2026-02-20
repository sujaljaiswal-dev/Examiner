import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        index: true,
    },
    name: {
        type: String,
        required: true,
    },
    text: {
        type: String,
        required: true,
    },
    pages: {
        type: Number,
        default: 0,
    },
    subject: {
        type: String,
        default: 'General',
    },
    fileSize: {
        type: Number,
        default: 0,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

documentSchema.index({ sessionId: 1, createdAt: -1 });

export const Document = mongoose.model('Document', documentSchema);
