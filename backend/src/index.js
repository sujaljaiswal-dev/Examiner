import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { uploadRouter } from './routes/upload.js';
import { aiRouter } from './routes/ai.js';
import { flashcardsRouter } from './routes/flashcards.js';
import { timetableRouter } from './routes/timetable.js';
import { errorHandler } from './middleware/errorHandler.js';
import { connectDB } from './services/database.js';
import logger from './services/logger.js';

const app = express();
const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';

// Trust proxy for accurate IP detection in rate limiting
app.set('trust proxy', 1);

// Middleware
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
});

app.use('/api/', limiter);

// Request logging
app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path}`);
    next();
});

// Routes
app.use('/api/upload', uploadRouter);
app.use('/api/ai', aiRouter);
app.use('/api/flashcards', flashcardsRouter);
app.use('/api/timetable', timetableRouter);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Error handler (must be last)
app.use(errorHandler);

// Database and server startup
async function start() {
    try {
        await connectDB();
        app.listen(PORT, () => {
            logger.info(`🚀 Exam Helper backend running on port ${PORT}`);
            logger.info(`📊 CORS origin: ${CORS_ORIGIN}`);
            logger.info(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
        });
    } catch (err) {
        logger.error('Failed to start server:', err.message);
        process.exit(1);
    }
}

start();
