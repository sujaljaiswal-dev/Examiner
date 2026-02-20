import mongoose from 'mongoose';
import logger from './logger.js';

export async function connectDB() {
    try {
        const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/exam-helper';

        await mongoose.connect(mongoURI);

        logger.info(`✅ MongoDB connected: ${mongoURI}`);
        return mongoose.connection;
    } catch (err) {
        logger.error('❌ MongoDB connection failed:', err.message);
        process.exit(1);
    }
}

export async function disconnectDB() {
    try {
        await mongoose.disconnect();
        logger.info('✅ MongoDB disconnected');
    } catch (err) {
        logger.error('❌ MongoDB disconnection failed:', err.message);
        process.exit(1);
    }
}
