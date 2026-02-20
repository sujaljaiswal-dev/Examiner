import express from 'express';
import multer from 'multer';
import { ExamTimetable } from '../models/ExamTimetable.js';
import { extractPDFText, validateExtractedText } from '../services/pdfExtractor.js';
import { extractImageText, validateExtractedImageText } from '../services/imageExtractor.js';
import { extractStructured } from '../services/groqService.js';
import { extractTimetableImage } from '../services/replicateService.js';
import { validateSessionId, handleValidationErrors } from '../middleware/validation.js';
import logger from '../services/logger.js';
import { body, validationResult } from 'express-validator';

export const timetableRouter = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['application/pdf', 'text/plain', 'image/jpeg', 'image/jpg', 'image/png'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only PDF, text, JPG, and PNG files are allowed'));
        }
    },
});

// Validation middleware for timetable upload
const validateTimetableUpload = [
    body('sessionId').isString().trim().notEmpty().withMessage('sessionId required'),
    body('batch').isString().trim().notEmpty().withMessage('batch is required'),
    body('class').isString().trim().notEmpty().withMessage('class is required'),
    body('division').optional().isString().trim().isLength({ max: 50 }),
    body('department').optional().isString().trim().isLength({ max: 100 }),
    body('semester').optional().isString().trim().isLength({ max: 50 }),
    body('examSession').optional().isString().trim().isLength({ max: 100 }),
];

// Upload and parse timetable
timetableRouter.post(
    '/upload/:sessionId',
    upload.single('timetable'),
    validateTimetableUpload,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { sessionId, batch, class: className, division = 'A', department, semester, examSession } = req.body;

            if (!req.file) {
                return res.status(400).json({ error: 'No timetable file provided' });
            }

            logger.info(`📅 Timetable upload - sessionId: ${sessionId}, batch: ${batch}, class: ${className}, file: ${req.file.originalname}`);

            // Extract text from file based on mime type
            let extractedText = '';
            if (req.file.mimetype === 'application/pdf') {
                const pdfData = await extractPDFText(req.file.buffer, req.file.originalname);
                extractedText = pdfData.text;
            } else if (['image/jpeg', 'image/jpg', 'image/png'].includes(req.file.mimetype)) {
                logger.info(`🖼️ Detected image file - starting OCR extraction...`);
                const imageData = await extractImageText(req.file.buffer, req.file.originalname);
                extractedText = imageData.text;
                logger.info(`✅ Image OCR completed with ${Math.round(imageData.confidence)}% confidence`);

                if (!validateExtractedImageText(extractedText)) {
                    throw new Error('Image OCR extraction failed - text confidence too low or insufficient content extracted');
                }
            } else {
                extractedText = req.file.buffer.toString('utf-8');
            }

            if (!extractedText || extractedText.trim().length === 0) {
                throw new Error('File contains no extractable text');
            }

            logger.info(`📄 Extracted text length: ${extractedText.length} characters`);

            let raw;
            const isImage = ['image/jpeg', 'image/jpg', 'image/png'].includes(req.file.mimetype);

            if (isImage) {
                // Use Google Gemini for image extraction
                logger.info(`🤖 Using Google Gemini AI for timetable image extraction...`);
                const imageBase64 = req.file.buffer.toString('base64');
                raw = await extractTimetableImage(imageBase64, {
                    batch,
                    className,
                    division,
                    department,
                    semester,
                    examSession,
                });
            } else {
                // Use Groq for text extraction
                logger.info(`🤖 Using Groq for timetable text extraction...`);
                const parsePrompt = `Parse this exam timetable and extract all exam and practical dates. 
Batch: ${batch}
Class: ${className}
Division: ${division}
${department ? `Department: ${department}` : ''}
${semester ? `Semester: ${semester}` : ''}
${examSession ? `Exam Session: ${examSession}` : ''}

Return ONLY valid JSON with this structure:
{
  "exams": [
    {
      "subjectCode": "CODE or null",
      "subjectName": "Subject Name",
      "examDate": "YYYY-MM-DD",
      "examTime": "HH:MM AM/PM - HH:MM AM/PM",
      "duration": "2 hours",
      "examType": "Theory|Practical|Viva|Project|Continuous Assessment",
      "room": "Room number or null",
      "building": "Building name or null",
      "notes": "Any additional notes or null"
    }
  ],
  "practicals": [
    {
      "subjectName": "Subject Name",
      "practicalDate": "YYYY-MM-DD",
      "startTime": "HH:MM AM/PM",
      "endTime": "HH:MM AM/PM",
      "batchGroup": "Batch group or null",
      "location": "Lab/Room location or null",
      "notes": "Any additional notes or null"
    }
  ]
}

Extract ALL dates from the timetable. Be thorough and complete.`;

                raw = await extractStructured(parsePrompt, extractedText, 'TIMETABLE', {
                    batch,
                    className,
                    division,
                    department,
                    semester,
                    examSession,
                });
            }

            let parsedData;
            try {
                // Clean the response - remove markdown code blocks if present
                let cleanedRaw = raw.trim();
                if (cleanedRaw.startsWith('```json')) {
                    cleanedRaw = cleanedRaw.slice(7); // Remove ```json
                }
                if (cleanedRaw.startsWith('```')) {
                    cleanedRaw = cleanedRaw.slice(3); // Remove ```
                }
                if (cleanedRaw.endsWith('```')) {
                    cleanedRaw = cleanedRaw.slice(0, -3); // Remove trailing ```
                }
                cleanedRaw = cleanedRaw.trim();

                parsedData = JSON.parse(cleanedRaw);
            } catch (parseErr) {
                logger.error(`Failed to parse ${aiModel} response as JSON:`, raw.slice(0, 500));
                return res.status(400).json({
                    error: 'AI could not parse timetable - ensure file is clear and well-formatted',
                    hint: 'Try uploading a clearer timetable or text file'
                });
            }

            // Validate and create timetable record
            const timetable = await ExamTimetable.create({
                sessionId,
                batch,
                class: className,
                division: division || 'A',
                department: department || null,
                semester: semester || null,
                examSession: examSession || null,
                exams: (parsedData.exams || []).map(exam => ({
                    ...exam,
                    examDate: new Date(exam.examDate),
                })),
                practicals: (parsedData.practicals || []).map(practical => ({
                    ...practical,
                    practicalDate: new Date(practical.practicalDate),
                })),
                rawText: extractedText,
                parsedAt: new Date(),
            });

            logger.info(`✅ Timetable parsed and saved: ${timetable.exams.length} exams, ${timetable.practicals.length} practicals`);

            res.json({
                success: true,
                message: `Timetable parsed successfully`,
                data: {
                    _id: timetable._id,
                    batch: timetable.batch,
                    class: timetable.class,
                    division: timetable.division,
                    totalExams: timetable.exams.length,
                    totalPracticals: timetable.practicals.length,
                    exams: timetable.exams,
                    practicals: timetable.practicals,
                },
            });
        } catch (err) {
            logger.error('Timetable upload error:', err.message);
            next(err);
        }
    }
);

// Get all timetables for session
timetableRouter.get(
    '/:sessionId',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const timetables = await ExamTimetable.find({ sessionId: req.params.sessionId })
                .sort({ createdAt: -1 })
                .lean();

            if (!timetables || timetables.length === 0) {
                return res.json({ timetables: [], message: 'No timetables uploaded yet' });
            }

            logger.info(`📅 Retrieved ${timetables.length} timetable(s) for session ${req.params.sessionId}`);

            res.json({
                timetables: timetables.map(timetable => ({
                    _id: timetable._id,
                    batch: timetable.batch,
                    class: timetable.class,
                    division: timetable.division,
                    department: timetable.department,
                    semester: timetable.semester,
                    examSession: timetable.examSession,
                    exams: timetable.exams,
                    practicals: timetable.practicals,
                    totalExams: timetable.exams?.length || 0,
                    totalPracticals: timetable.practicals?.length || 0,
                    parsedAt: timetable.parsedAt,
                    createdAt: timetable.createdAt,
                })),
            });
        } catch (err) {
            next(err);
        }
    }
);

// Get sorted and filtered exams
timetableRouter.get(
    '/:sessionId/exams/sorted',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { examType, subjectName } = req.query;
            const timetable = await ExamTimetable.findOne({ sessionId: req.params.sessionId }).lean();

            if (!timetable) {
                return res.json({ exams: [] });
            }

            let exams = [...timetable.exams].sort((a, b) => new Date(a.examDate) - new Date(b.examDate));

            if (examType) {
                exams = exams.filter(e => e.examType === examType);
            }

            if (subjectName) {
                exams = exams.filter(e => e.subjectName.toLowerCase().includes(subjectName.toLowerCase()));
            }

            res.json({ exams });
        } catch (err) {
            next(err);
        }
    }
);

// Get sorted practicals
timetableRouter.get(
    '/:sessionId/practicals/sorted',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { subjectName } = req.query;
            const timetable = await ExamTimetable.findOne({ sessionId: req.params.sessionId }).lean();

            if (!timetable) {
                return res.json({ practicals: [] });
            }

            let practicals = [...timetable.practicals].sort((a, b) => new Date(a.practicalDate) - new Date(b.practicalDate));

            if (subjectName) {
                practicals = practicals.filter(p => p.subjectName.toLowerCase().includes(subjectName.toLowerCase()));
            }

            res.json({ practicals });
        } catch (err) {
            next(err);
        }
    }
);

// Get combined schedule (exams + practicals) sorted by date
timetableRouter.get(
    '/:sessionId/schedule/combined',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const timetable = await ExamTimetable.findOne({ sessionId: req.params.sessionId }).lean();

            if (!timetable) {
                return res.json({ schedule: [] });
            }

            const combined = [
                ...timetable.exams.map(e => ({
                    type: 'exam',
                    date: new Date(e.examDate),
                    ...e,
                })),
                ...timetable.practicals.map(p => ({
                    type: 'practical',
                    date: new Date(p.practicalDate),
                    ...p,
                })),
            ].sort((a, b) => a.date - b.date);

            res.json({ schedule: combined });
        } catch (err) {
            next(err);
        }
    }
);

// Delete specific timetable by ID
timetableRouter.delete(
    '/:sessionId/:timetableId',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { sessionId, timetableId } = req.params;

            const result = await ExamTimetable.findByIdAndDelete(timetableId);

            if (!result) {
                return res.status(404).json({ error: 'Timetable not found' });
            }

            // Verify it belongs to this session
            if (result.sessionId !== sessionId) {
                return res.status(403).json({ error: 'Unauthorized' });
            }

            logger.info(`🗑️ Timetable deleted: ${timetableId} from session ${sessionId}`);
            
            // Get remaining timetables
            const remainingTimetables = await ExamTimetable.find({ sessionId }).sort({ createdAt: -1 }).lean();
            
            res.json({ 
                success: true, 
                message: 'Timetable deleted',
                timetables: remainingTimetables.map(t => ({
                    _id: t._id,
                    batch: t.batch,
                    class: t.class,
                    division: t.division,
                    department: t.department,
                    semester: t.semester,
                    examSession: t.examSession,
                    exams: t.exams,
                    practicals: t.practicals,
                    totalExams: t.exams?.length || 0,
                    totalPracticals: t.practicals?.length || 0,
                    createdAt: t.createdAt,
                }))
            });
        } catch (err) {
            next(err);
        }
    }
);

// Delete all timetables for session
timetableRouter.delete(
    '/:sessionId',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const result = await ExamTimetable.deleteMany({ sessionId: req.params.sessionId });

            logger.info(`🗑️ All timetables deleted for session ${req.params.sessionId}`);
            res.json({ success: true, message: `Deleted ${result.deletedCount} timetable(s)` });
        } catch (err) {
            next(err);
        }
    }
);

// Update timetable
timetableRouter.patch(
    '/:sessionId',
    validateSessionId,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { batch, class: className, division, department, semester, examSession } = req.body;

            const updateData = {};
            if (batch) updateData.batch = batch;
            if (className) updateData.class = className;
            if (division) updateData.division = division;
            if (department) updateData.department = department;
            if (semester) updateData.semester = semester;
            if (examSession) updateData.examSession = examSession;

            const timetable = await ExamTimetable.findOneAndUpdate(
                { sessionId: req.params.sessionId },
                { ...updateData, updatedAt: new Date() },
                { new: true }
            );

            if (!timetable) {
                return res.status(404).json({ error: 'Timetable not found' });
            }

            logger.info(`✏️ Timetable updated for session ${req.params.sessionId}`);
            res.json({ success: true, timetable });
        } catch (err) {
            next(err);
        }
    }
);
