import mongoose from 'mongoose';

const examTimetableSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        index: true,
    },
    batch: {
        type: String,
        required: true,
    },
    class: {
        type: String,
        required: true,
    },
    division: {
        type: String,
        default: 'A',
    },
    department: String,
    semester: String,
    examSession: String,  // e.g., "Winter 2024", "Summer 2024"
    exams: [{
        subjectCode: String,
        subjectName: {
            type: String,
            required: true,
        },
        examDate: {
            type: Date,
            required: true,
        },
        examTime: String,  // e.g., "10:00 AM - 12:00 PM"
        duration: String,  // e.g., "2 hours"
        examType: {
            type: String,
            enum: ['Theory', 'Practical', 'Viva', 'Project', 'Continuous Assessment'],
            default: 'Theory'
        },
        room: String,
        building: String,
        notes: String,
    }],
    practicals: [{
        subjectName: {
            type: String,
            required: true,
        },
        practicalDate: {
            type: Date,
            required: true,
        },
        startTime: String,
        endTime: String,
        batchGroup: String,
        location: String,
        notes: String,
    }],
    rawText: String,  // Store original uploaded text for reference
    parsedAt: {
        type: Date,
        default: Date.now,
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

examTimetableSchema.index({ sessionId: 1, createdAt: -1 });

export const ExamTimetable = mongoose.model('ExamTimetable', examTimetableSchema);
