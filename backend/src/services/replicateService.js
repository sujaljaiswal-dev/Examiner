import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from './logger.js';

const genAI = process.env.GOOGLE_API_KEY
    ? new GoogleGenerativeAI(process.env.GOOGLE_API_KEY)
    : null;

/**
 * Extract timetable information from image using Google Gemini AI
 * @param {string} imageBase64 - Base64 encoded image
 * @param {object} formData - Form metadata (batch, class, division, department, semester, examSession)
 */
export async function extractTimetableImage(imageBase64, formData = {}) {
    try {
        if (!genAI) {
            throw new Error('GOOGLE_API_KEY not configured');
        }

        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

        const { batch = 'Unknown', className = 'Unknown', division = 'A', department = '', semester = '', examSession = '' } = formData;

        const prompt = `You are a document parsing expert. Examine this timetable image and extract ALL exam and practical information precisely.

CONTEXT:
- Batch: ${batch}
- Class: ${className}
- Division: ${division}
${department ? `- Department: ${department}` : ''}
${semester ? `- Semester: ${semester}` : ''}
${examSession ? `- Exam Session: ${examSession}` : ''}

Extract all exam and practical entries from this timetable for the above class/batch:
1. All exam entries with: subject code, subject name, date (YYYY-MM-DD), time (HH:MM format), exam type
2. All practical entries with: subject name, date (YYYY-MM-DD), start time (HH:MM), end time (HH:MM), batch group

Return ONLY valid JSON, no markdown:
{
  "exams": [
    {"subjectCode": "CODE or null", "subjectName": "Name", "examDate": "YYYY-MM-DD", "examTime": "HH:MM", "examType": "Theory|Practical|Viva"}
  ],
  "practicals": [
    {"subjectName": "Name", "practicalDate": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", "batchGroup": "null or group"}
  ]
}`;

        const response = await model.generateContent([
            {
                inlineData: {
                    data: imageBase64,
                    mimeType: 'image/jpeg',
                },
            },
            prompt,
        ]);

        const result = await response.response.text();
        return result;
    } catch (error) {
        logger.error('Image extraction error:', error.message);
        throw error;
    }
}
