# 📚 Exam Helper - AI-Powered Exam Preparation Platform

> A comprehensive, intelligent exam preparation platform that leverages AI to extract study material, generate flashcards, create quick reference guides, and provide interactive learning tools.

---

## 🎯 Overview

**Exam Helper** is a full-stack web application designed to help students prepare for exams efficiently by:

- 📄 **Uploading PDFs** of study material (lecture notes, textbooks, etc.)
- 🤖 **AI-Powered Extraction** using Groq's LLM to extract formulas, definitions, concepts, and solved examples
- 📝 **Quick Reference** generation with formulas, definitions, dates, and concepts
- ✏️ **Solved Examples** extraction showing step-by-step solutions from study material
- 🎴 **Flashcard Generation** for active recall learning
- 💬 **AI Chatbot** to answer questions about uploaded material
- 🧪 **Exam Mode** for practice testing
- 🎨 **Beautiful UI** with modern design and dark/light themes

---

## 🏗️ Architecture

### System Design

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React 18)                      │
│ ┌─────────────┬──────────────┬──────────────┬──────────────┐   │
│ │  Dashboard  │ Quick Ref    │ Flashcards   │   Chatbot    │   │
│ │             │ Exam Mode    │              │              │   │
│ └─────────────┴──────────────┴──────────────┴──────────────┘   │
│                         AppContext                              │
└─────────────────────────────────────────────────────────────────┘
                              ↕
                         HTTP/REST API
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                  Backend (Express.js / Node)                    │
│ ┌──────────────┬──────────────┬──────────────────────────────┐  │
│ │   Routes     │  Middleware  │  Services                    │  │
│ │ - upload.js  │ - validation │ - groqService (AI)          │  │
│ │ - ai.js      │ - errorHandler
│ - pdfExtractor          │  │
│ │ - flashcards │          │ - knowledgeStore            │  │
│ └──────────────┴──────────────┴──────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
         ↕                                    ↕
   ┌──────────────┐                 ┌──────────────────┐
   │  MongoDB     │                 │  Groq LLM API    │
   │  (Data)      │                 │  (AI Processing) │
   └──────────────┘                 └──────────────────┘
```

---

## 📁 Project Structure

```
exam-helper/
├── backend/                          # Express.js API Server
│   ├── src/
│   │   ├── index.js                 # Server entry point
│   │   ├── middleware/
│   │   │   ├── validation.js        # Request validation
│   │   │   └── errorHandler.js      # Global error handling
│   │   ├── models/                  # MongoDB schemas
│   │   │   ├── Session.js           # User session
│   │   │   ├── Document.js          # Uploaded PDF documents
│   │   │   ├── QuickReference.js    # Extracted formulas, definitions
│   │   │   ├── SolvedExamples.js    # Extracted solved problems
│   │   │   ├── Flashcard.js         # Generated flashcards
│   │   ├── routes/                  # API endpoints
│   │   │   ├── upload.js            # PDF upload & extraction
│   │   │   ├── ai.js                # AI chat endpoint
│   │   │   └── flashcards.js        # Flashcard operations
│   │   ├── services/                # Business logic
│   │   │   ├── groqService.js       # Groq LLM integration
│   │   │   ├── pdfExtractor.js      # PDF text extraction
│   │   │   ├── knowledgeStore.js    # Document management
│   │   │   ├── database.js          # MongoDB connection
│   │   │   └── logger.js            # Logging utilities
│   ├── .env                         # Environment variables
│   ├── .env.example                 # Example env template
│   └── package.json
│
├── frontend/                         # React.js Web UI
│   ├── src/
│   │   ├── App.js                   # Main app component
│   │   ├── index.js                 # React entry point
│   │   ├── components/              # React components
│   │   │   ├── Dashboard/           # Main dashboard
│   │   │   ├── QuickReference/      # Formula/definition viewer
│   │   │   ├── Flashcards/          # Flashcard learning tool
│   │   │   ├── Chatbot/             # AI chat interface
│   │   │   ├── ExamMode/            # Practice exam mode
│   │   │   ├── Sidebar/             # Navigation sidebar
│   │   │   └── ErrorBoundary/       # Error handling
│   │   ├── context/
│   │   │   └── AppContext.js        # Global state management
│   │   ├── styles/
│   │   │   └── global.css           # Global styles
│   │   └── ...component.css files
│   ├── public/
│   │   └── index.html               # HTML template
│   └── package.json
│
└── README.md                        # This file
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+ and npm
- **MongoDB** (local or Atlas)
- **Groq API Key** (free at https://console.groq.com)

### Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file with required variables
cat > .env << EOF
PORT=3001
MONGODB_URI=mongodb://localhost:27017/exam-helper
GROQ_API_KEY=your_groq_api_key_here
CORS_ORIGIN=http://localhost:3000
NODE_ENV=development
GROQ_MODEL=meta-llama/llama-4-scout-17b-16e-instruct
EOF

# Start development server
npm run dev
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start React development server (runs on port 3000)
npm start

# Build for production
npm run build
```

**Backend API will be available at:** `http://localhost:3001`  
**Frontend will be available at:** `http://localhost:3000`

---

## 🔌 API Endpoints

### Upload Management
- `POST /api/upload` - Upload PDF files
- `GET /api/upload/{sessionId}` - Get uploaded documents
- `POST /api/upload/{sessionId}/extract-reference` - Extract formulas & definitions
- `GET /api/upload/{sessionId}/solved-examples` - Retrieve solved examples
- `GET /api/upload/{sessionId}/pdf-list` - List uploaded PDFs
- `DELETE /api/upload/{sessionId}` - Delete session

### AI Chat
- `POST /api/ai/chat` - Chat with AI about uploaded material
- `POST /api/ai/ask` - Ask specific question

### Flashcards
- `POST /api/flashcards/{sessionId}/generate` - Generate flashcards from material
- `GET /api/flashcards/{sessionId}` - Get generated flashcards
- `PUT /api/flashcards/{sessionId}/{cardId}` - Update flashcard
- `DELETE /api/flashcards/{sessionId}/{cardId}` - Delete flashcard

### Health
- `GET /api/health` - Server health check

---

## 🗄️ Database Models

### Session
```javascript
{
  sessionId: String,              // Unique session ID (UUID)
  subject: String,                // Subject/topic
  documents: [ObjectId],          // References to Document collection
  createdAt: Date,
  expiresAt: Date                 // Auto-delete after 30 days (TTL)
}
```

### Document
```javascript
{
  sessionId: String,              // Reference to Session
  name: String,                   // PDF filename
  text: String,                   // Extracted text (1000+ chars)
  pages: Number,                  // Page count
  subject: String,                // Subject name
  fileSize: Number,               // File size in bytes
  createdAt: Date
}
```

### QuickReference
```javascript
{
  sessionId: String,
  formulas: [{
    title: String,
    content: String,              // The actual formula
    variableExplanation: String,
    howItWorks: String,
    whenToUse: String,
    workedExample: {
      problemStatement: String,
      givenData: String,
      solution: String,
      finalAnswer: String,
      explanation: String
    },
    category: String
  }],
  definitions: [{title, content, category}],
  dates: [{title, content, category}],
  concepts: [{title, content, category}],
  updatedAt: Date
}
```

### SolvedExamples
```javascript
{
  sessionId: String,
  solvedExamples: [{
    title: String,
    problemStatement: String,
    givenInformation: String,
    stepByStepSolution: [{
      step: Number,
      description: String,
      operation: String,
      calculation: String,
      result: String
    }],
    finalAnswer: String,
    explanation: String,
    keyPoints: [String],
    relatedFormulas: [String],
    relatedConcepts: [String],
    difficulty: String             // "easy", "medium", "hard"
  }],
  extractedAt: Date
}
```

### Flashcard
```javascript
{
  sessionId: String,
  front: String,                  // Question
  back: String,                   // Answer
  category: String,
  difficulty: String,
  createdAt: Date,
  lastReviewed: Date,
  reviewCount: Number
}
```

---

## 🤖 AI Integration (Groq LLM)

### Two-Phase Extraction

The system uses a two-phase AI extraction process to ensure completeness:

#### Phase 1: Quick Reference Extraction (9000 tokens)
- **Model:** llama-3.3-70b-versatile
- **Context:** First 25KB of combined documents
- **Extracts:** Formulas, definitions, concepts, dates
- **Real-life Examples:** Generated for each formula (not from material)

#### Phase 2: Solved Examples Extraction (9000 tokens)
- **Model:** llama-3.3-70b-versatile
- **Context:** First 25KB of combined documents
- **Extracts:** ALL solved problems with step-by-step solutions
- **Emphasis:** Complete extraction of every example, no skipping

### Temperature & Sampling
- **Temperature:** 0.3 (consistent, reliable formatting)
- **Top P:** 0.95 (diverse but structured responses)
- **Retry Logic:** 2 automatic retries on failure with exponential backoff

---

## 💾 Data Flow

### PDF Upload → AI Extraction → Storage

```
1. User uploads PDF(s)
   ↓
2. Backend validates PDF (multer)
   ↓
3. Extract text using pdf-parse with fallback strategies
   ↓
4. Clean and validate extracted text
   ↓
5. Store in MongoDB (Session + Document)
   ↓
6. Create knowledge base (combine all documents)
   ↓
7. Call Groq AI (Phase 1 & 2)
   ├─ Phase 1: Extract formulas, definitions, concepts, dates
   └─ Phase 2: Extract ALL solved examples
   ↓
8. Parse and validate AI responses
   ↓
9. Save to MongoDB (QuickReference + SolvedExamples)
   ↓
10. Return to frontend for display
```

---

## ⚡ Extraction Caching & Optimization

### Smart Caching Strategy

The system implements intelligent caching to minimize API calls to Groq and improve performance:

#### Cache Flow
```
User clicks "Extract"
   ↓
Check if extraction already exists in MongoDB
   ├─ If YES (Cache Hit) → Return cached data (FAST ✅)
   │   - Sends response with source: 'cache'
   │   - No Groq API call (saves $$ and time)
   │   - Instant response to user
   │
   └─ If NO (Cache Miss) → Call Groq AI (SLOW but necessary)
       - Send material to Groq for extraction
       - Parse and validate AI response
       - Save to MongoDB (QuickReference, SolvedExamples)
       - Send response with source: 'ai'
       - Next call will hit cache
```

#### What Gets Cached

1. **QuickReference Cache** (`POST /api/upload/{sessionId}/extract-reference`)
   - Formulas with worked examples
   - Definitions and terminology
   - Important dates and events
   - Key concepts
   - Caches across ALL PDFs in session

2. **SolvedExamples Cache** (`POST /api/upload/{sessionId}/extract-examples`)
   - Worked problems and solutions
   - Step-by-step breakdowns
   - Related formulas and concepts
   - Caches for entire session

3. **Per-PDF Cache** (`POST /api/upload/{sessionId}/extract-reference-pdf`)
   - Individual PDF extraction results
   - Stored in `QuickReference.pdfData[]`
   - Quick retrieval without re-processing

#### Performance Impact

| Operation | First Call | Subsequent Calls |
|-----------|-----------|-----------------|
| Extract All | 8-12 seconds | < 100ms |
| Extract Examples | 6-10 seconds | < 50ms |
| Extract Per-PDF | 3-5 seconds | < 50ms |
| API Calls | ✅ 2 calls | ❌ 0 calls |
| Cost | Full cost | Free |

#### Cache Invalidation

Caches are **NOT automatically cleared**. If you:
- Re-upload the same PDF with different content
- Update the material
- Want fresh extraction

You need to:
1. **Delete the document** from the Dashboard (✕ button)
2. **Delete the session** (Settings → Clear Session)
3. **Re-upload and extract** (creates fresh cache)

#### How Frontend Shows Cache Status

```javascript
// Console logs show source
✅ CACHE HIT: Returning cached extraction
  - Data loaded from cache (faster - no API call needed!)

🤖 CACHE MISS: Proceeding with AI extraction
  - Data extracted from AI
```

Response includes source indicator:
```json
{
  "formulas": [...],
  "definitions": [...],
  "source": "cache"  // or "ai"
}
```

---

## 🔐 Security & Validation

### Input Validation
- PDF file type verification (multipart/form-data)
- File size limits (max 50MB per file, 20 files max)
- Session ID validation (UUID format)
- Text content validation (minimum length)

### Error Handling
- Global error handler middleware
- Try-catch in all async operations
- Detailed logging for debugging
- User-friendly error messages

### Rate Limiting
- 100 requests per 15 minutes per IP
- Protects against abuse
- Configurable via environment variables

---

## 🎨 Frontend Components

### Dashboard
- PDF upload interface
- Session management
- Quick statistics (docs, formulas, examples)
- Recent activity

### QuickReference
- Three-tab interface (Reference, Notes, Examples)
- Formula display with worked examples
- Solved examples viewer with book-style navigation
- Search and filter capabilities
- Pinned items for quick access

### Flashcards
- Generate flashcards from extracted content
- Interactive learning mode
- Track review history
- Difficulty-based filtering

### Chatbot
- Chat with AI about uploaded material
- Context-aware responses using documents
- History tracking

### ExamMode
- Practice questions from extracted content
- Timer-based testing
- Score tracking
- Performance analytics

### Sidebar
- Navigation between features
- Session switcher
- Theme selector (light/dark)
- Settings

---

## 🛠️ Key Technologies

### Backend
- **Express.js** - Web framework
- **MongoDB** - Database
- **Groq SDK** - LLM API integration
- **pdf-parse** - PDF text extraction
- **multer** - File upload handling
- **express-validator** - Input validation
- **winston** - Logging
- **mongoose** - ODM

### Frontend
- **React 18** - UI framework
- **Context API** - State management
- **CSS3** - Styling (modern features)
- **UUID** - Unique IDs

---

## 📊 Logging & Diagnostics

### Backend Logging Levels
- **INFO** - Important events (uploads, extractions)
- **WARN** - Warnings (fallbacks, retries)
- **ERROR** - Errors (failures, crashes)
- **DEBUG** - Detailed debugging info

### Key Log Indicators
```
✅ Success operations
❌ Failures and errors
⚠️ Warnings and edge cases
📄 Document operations
🔄 Extraction phases
🤖 AI API calls
📊 Data metrics
```

---

## 🔄 Development Workflow

### Adding a New Feature

1. **Backend:**
   ```bash
   # Create new route
   backend/src/routes/newFeature.js
   
   # Create models if needed
   backend/src/models/NewModel.js
   
   # Add service logic
   backend/src/services/newService.js
   
   # Register in index.js
   ```

2. **Frontend:**
   ```bash
   # Create component
   frontend/src/components/NewFeature/NewFeature.js
   
   # Add styling
   frontend/src/components/NewFeature/NewFeature.css
   
   # Update AppContext if needed for state
   
   # Add to Sidebar navigation
   ```

### Testing
```bash
# Backend
cd backend && npm run dev

# Frontend
cd frontend && npm start

# Test API endpoints using curl or Postman
```

---

## 🚨 Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| PDFs not uploading | File validation failing | Check PDF is valid, < 50MB |
| AI extraction empty | No text extracted from PDF | PDF may be image-based, try OCR |
| Groq API error | Invalid API key or rate limit | Check .env GROQ_API_KEY, wait before retrying |
| MongoDB connection error | Database not running | Start MongoDB: `mongod` |
| CORS errors | Frontend-backend mismatch | Verify CORS_ORIGIN in .env matches frontend URL |
| Out of memory | Large PDFs or many documents | Split PDFs into smaller files |

---

## 📈 Performance Optimization

### Backend Optimization
- Context truncation to 25KB (balance coverage vs token budget)
- Retry logic with exponential backoff
- Database indexing on sessionId
- Rate limiting to prevent abuse
- Efficient text cleaning and parsing

### Frontend Optimization
- React.memo for component memoization
- Context API for state management
- CSS Grid/Flexbox for layouts
- Lazy loading of components
- Theme provider for dynamic styling

---

## 🔮 Future Enhancements

- [ ] OCR support for image-based PDFs
- [ ] Multi-language support
- [ ] Export to PDF/Word formats
- [ ] Collaborative study sessions
- [ ] Mobile app (React Native)
- [ ] Advanced analytics dashboard
- [ ] Integration with popular study platforms
- [ ] Voice notes and transcription
- [ ] Spaced repetition algorithm for flashcards
- [ ] Study groups and peer learning

---

## 📝 Environment Variables

```env
# Server
PORT=3001
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/exam-helper

# Frontend
CORS_ORIGIN=http://localhost:3000

# Groq AI
GROQ_API_KEY=your_api_key_here
GROQ_MODEL=meta-llama/llama-4-scout-17b-16e-instruct
```

---

## 📚 Learning Resources

- [Express.js Documentation](https://expressjs.com/)
- [React Documentation](https://react.dev)
- [MongoDB Documentation](https://docs.mongodb.com/)
- [Groq API Documentation](https://console.groq.com/docs)
- [PDF-Parse Documentation](https://www.npmjs.com/package/pdf-parse)

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is open source and available under the MIT License.

---

## 📞 Support

For issues, questions, or suggestions:
1. Check the [Common Issues](#-common-issues--solutions) section
2. Review the [Architecture](#-architecture) section
3. Check backend logs with `npm run dev`
4. File a GitHub issue with detailed information

---

## 🎓 About

**Exam Helper** was built to make exam preparation smarter, faster, and more effective using modern AI and web technologies.

**Features Summary:**
- ✅ AI-powered content extraction from PDFs
- ✅ Automatic formula and definition extraction
- ✅ Solved examples with step-by-step solutions
- ✅ Interactive flashcard learning
- ✅ AI chatbot for Q&A
- ✅ Practice exam mode
- ✅ Beautiful modern UI
- ✅ Session-based organization
- ✅ Dark/Light theme support
- ✅ 30-day session expiry with auto-cleanup

---

**Happy Studying! 📚✨**

