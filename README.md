# 📚 Exam Helper - AI-Powered Exam Preparation Platform

> A comprehensive, intelligent exam preparation platform that leverages AI to extract study material, generate flashcards, create quick reference guides, and provide interactive learning tools.

**Quick Links:** [Architecture](#-system-architecture) • [Setup](#-getting-started) • [API](#-api-endpoints) • [Tech Stack](#-key-technologies) • [Troubleshooting](#-common-issues--solutions) • [Contributing](#-contributing)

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
- 📅 **Exam Timetable Management** with PDF/image upload and OCR extraction using Google Gemini
- 🎨 **Beautiful UI** with modern design and dark/light themes

---

## 🏗️ System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React 18)                      │
│ ┌─────────────┬──────────────┬──────────────┬──────────────┐   │
│ │  Dashboard  │ Quick Ref    │ Flashcards   │   Chatbot    │   │
│ │ Timetable   │ Exam Mode    │              │              │   │
│ └─────────────┴──────────────┴──────────────┴──────────────┘   │
│                         AppContext                              │
│                      (Global State)                             │
└─────────────────────────────────────────────────────────────────┘
                         HTTP/REST API
                    (JSON request/response)
┌─────────────────────────────────────────────────────────────────┐
│                  Backend (Express.js / Node)                    │
│ ┌──────────────┬──────────────┬──────────────────────────────┐  │
│ │   Routes     │  Middleware  │  Services                    │  │
│ │              │              │                              │  │
│ │ - upload     │ - validation │ - groqService (Llama AI)    │  │
│ │ - ai         │ - errorHand. │ - replicateService (Gemini) │  │
│ │ - flashcards │              │ - imageExtractor (OCR)      │  │
│ │ - timetable  │              │ - pdfExtractor              │  │
│ │              │              │ - knowledgeStore            │  │
│ └──────────────┴──────────────┴──────────────────────────────┘  │
│                    Rate Limiting (100/15min)                    │
└─────────────────────────────────────────────────────────────────┘
     ↓                                ↓                ↓
  ┌────────────┐          ┌──────────────────┐  ┌──────────────┐
  │ MongoDB    │          │ Groq API         │  │ Google       │
  │ (Data)     │          │ (LLM: Llama)     │  │ Gemini API   │
  │            │          │ - Extract text   │  │ (OCR images) │
  │ Collections│          │ - Generate cards │  │              │
  │ - Session  │          │ - Chat responses │  │ gemini-2.5   │
  │ - Document │          │                  │  │ -flash       │
  │ - QRef     │          │ 9000 tokens/min  │  │              │
  │ - Examples │          │ (free tier)      │  │ Free tier    │
  │ - Flashcard│          │                  │  │ available    │
  │ - Timetable│          │                  │  │              │
  └────────────┘          └──────────────────┘  └──────────────┘
```

### Data Model Relationships

```
Session (1) ──→ (Many) Documents
   ├──────────→ (1) QuickReference
   ├──────────→ (1) SolvedExamples
   ├──────────→ (Many) Flashcards
   └──────────→ (1) ExamTimetable

Data Flow:
PDF uploaded → Extracted as Document → Combined in Knowledge Store
         ↓                                      ↓
    Stored in DB              Sent to AI APIs (Groq, Gemini)
         ↓                            ↓
    Retrieved by frontend      Responses parsed & saved
```

### Technology Stack Summary

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18 | UI rendering |
| | Context API | State management |
| | CSS3 | Styling (Grid, Flexbox) |
| **Backend** | Express.js | REST API |
| | Node.js | Runtime |
| | Middleware | Validation, error handling |
| **Database** | MongoDB | NoSQL persistence |
| | Mongoose | ODM & schemas |
| **AI/ML** | Groq (Llama) | Text extraction & generation |
| | Google Gemini | Image OCR |
| | Tesseract.js | Client-side OCR |
| **File Processing** | multer | Upload handling |
| | pdf-parse | PDF extraction |
| | sharp | Image manipulation |
| **Utilities** | winston | Logging |
| | uuid | ID generation |
| | express-validator | Input validation |
| | express-rate-limit | DDoS protection |

---

## 📁 Project Structure

```
exam-helper/
├── backend/                          # Express.js API Server
│   ├── src/
│   │   ├── index.js                 # Server entry point
│   │   ├── middleware/
│   │   │   ├── validation.js        # Request validation (express-validator)
│   │   │   └── errorHandler.js      # Global error handling
│   │   ├── models/                  # MongoDB schemas
│   │   │   ├── Session.js           # User session (TTL: 30 days)
│   │   │   ├── Document.js          # Uploaded PDF documents
│   │   │   ├── QuickReference.js    # Extracted formulas, definitions, concepts
│   │   │   ├── SolvedExamples.js    # Extracted solved problems with steps
│   │   │   ├── Flashcard.js         # Generated flashcards
│   │   │   └── ExamTimetable.js     # Exam schedule and practicals
│   │   ├── routes/                  # API endpoints
│   │   │   ├── upload.js            # PDF upload, extraction, management
│   │   │   ├── ai.js                # AI chat, exam mode prep
│   │   │   ├── flashcards.js        # Flashcard generation and management
│   │   │   └── timetable.js         # Timetable upload, parsing, management
│   │   ├── services/                # Business logic
│   │   │   ├── groqService.js       # Groq LLM integration (content extraction)
│   │   │   ├── replicateService.js  # Google Gemini AI (image/OCR)
│   │   │   ├── imageExtractor.js    # Tesseract.js OCR for images
│   │   │   ├── pdfExtractor.js      # PDF text extraction (multi-strategy)
│   │   │   ├── knowledgeStore.js    # Document management & knowledge base
│   │   │   ├── database.js          # MongoDB connection
│   │   │   └── logger.js            # Winston logging utilities
│   │   └── eng.traineddata          # Tesseract language data for OCR
│   ├── logs/                        # Application logs
│   ├── .env                         # Environment variables
│   ├── .env.example                 # Example env template
│   └── package.json
│
├── frontend/                         # React.js Web UI
│   ├── src/
│   │   ├── App.js                   # Main app component with routing
│   │   ├── index.js                 # React entry point
│   │   ├── components/              # React components
│   │   │   ├── Dashboard/           # PDF upload, session management
│   │   │   ├── QuickReference/      # Formula/concept/definition viewer
│   │   │   ├── Flashcards/          # Flashcard learning interface
│   │   │   ├── Chatbot/             # AI chat with study material
│   │   │   ├── ExamMode/            # Practice exam mode (timer, scoring)
│   │   │   ├── ExamTimetable/       # Timetable upload, display, management
│   │   │   ├── Sidebar/             # Navigation, theme switcher
│   │   │   └── ErrorBoundary/       # Error handling
│   │   ├── context/
│   │   │   └── AppContext.js        # Global state management (useApp hook)
│   │   ├── styles/
│   │   │   └── global.css           # Global styles, CSS variables
│   │   ├── App.css                  # App layout styling
│   │   └── ...component.css         # Component-specific styles
│   ├── public/
│   │   └── index.html               # HTML template
│   └── package.json
│
└── README.md                        # This file
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+ and npm (or yarn)
- **MongoDB** v5+ (local or MongoDB Atlas cloud)
- **Groq API Key** (free at https://console.groq.com)
- **Google Generative AI Key** (free at https://aistudio.google.com/apikey)
- Optional: **Postman** or **curl** for API testing

### Backend Setup

```bash
# 1. Navigate to backend directory
cd backend

# 2. Install dependencies
npm install

# 3. Create .env file with your API keys
# Copy from .env.example or create new:
cat > .env << EOF
PORT=3001
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/exam-helper
GROQ_API_KEY=your_groq_api_key_here
GOOGLE_API_KEY=your_google_api_key_here
CORS_ORIGIN=http://localhost:3000
EOF

# 4. Start development server with auto-reload
npm run dev

# OR start production server
npm start
```

**Backend API will be available at:** `http://localhost:3001`  
**Health check:** `curl http://localhost:3001/api/health`

### Frontend Setup

```bash
# 1. Navigate to frontend directory (in a new terminal)
cd frontend

# 2. Install dependencies
npm install

# 3. Start React development server
npm start

# Frontend runs on http://localhost:3000 (auto-opens in browser)

# 4. Build for production
npm run build
```

**Frontend will be available at:** `http://localhost:3000`

### MongoDB Setup

**Option A: Local MongoDB**
```bash
# Start MongoDB locally
mongod

# Verify connection
mongo
> db.version()
```

**Option B: MongoDB Atlas (Cloud)**
1. Create account at https://www.mongodb.com/cloud/atlas
2. Create free cluster
3. Get connection string
4. Update MONGODB_URI in .env:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster-name.mongodb.net/exam-helper
   ```

### Quick Test

```bash
# 1. Create a session
curl -X POST http://localhost:3001/api/upload \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"test-123","subject":"Physics"}'

# 2. Health check
curl http://localhost:3001/api/health

# 3. Open frontend
# Visit http://localhost:3000 in browser
```

---

## 🔌 API Endpoints

### Upload Management
- `POST /api/upload` - Upload PDF files
- `GET /api/upload/{sessionId}` - Get uploaded documents
- `POST /api/upload/{sessionId}/extract-reference` - Extract formulas & definitions (Phase 1)
- `POST /api/upload/{sessionId}/extract-examples` - Extract solved examples (Phase 2)
- `GET /api/upload/{sessionId}/solved-examples` - Retrieve solved examples
- `GET /api/upload/{sessionId}/pdf-list` - List uploaded PDFs
- `DELETE /api/upload/{sessionId}` - Delete session and all related data

### AI Chat
- `POST /api/ai/chat` - Chat with AI about uploaded material
- `POST /api/ai/exam-mode/{sessionId}` - Get must-know essentials (24-hour exam prep)

### Flashcards
- `POST /api/flashcards/{sessionId}/generate` - Generate flashcards from material
- `GET /api/flashcards/{sessionId}` - Get generated flashcards
- `PUT /api/flashcards/{sessionId}/{cardId}` - Update flashcard
- `PUT /api/flashcards/{sessionId}/{cardId}/status` - Update review status
- `DELETE /api/flashcards/{sessionId}/{cardId}` - Delete flashcard
- `DELETE /api/flashcards/{sessionId}` - Delete all flashcards for session

### Exam Timetable Management
- `POST /api/timetable/upload/{sessionId}` - Upload timetable (PDF/Image with OCR)
- `GET /api/timetable/{sessionId}` - Get parsed timetable
- `PUT /api/timetable/{sessionId}` - Update timetable
- `DELETE /api/timetable/{sessionId}` - Delete timetable
- `GET /api/timetable/{sessionId}/exams` - Get exam schedule
- `GET /api/timetable/{sessionId}/practicals` - Get practical schedule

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

### ExamTimetable
```javascript
{
  sessionId: String,              // Reference to Session
  batch: String,                  // e.g., "2024-2025"
  class: String,                  // e.g., "B.Tech"
  division: String,               // e.g., "A", "B"
  department: String,             // e.g., "Computer Science"
  semester: String,               // e.g., "5th Semester"
  examSession: String,            // e.g., "Winter 2024", "Summer 2025"
  exams: [{
    subjectCode: String,
    subjectName: String,
    examDate: Date,               // YYYY-MM-DD format
    examTime: String,             // HH:MM format
    examType: String              // "Theory", "Practical", "Viva"
  }],
  practicals: [{
    subjectName: String,
    practicalDate: Date,
    startTime: String,            // HH:MM format
    endTime: String,              // HH:MM format
    batchGroup: String
  }],
  createdAt: Date,
  updatedAt: Date
}
```

---

## 🤖 AI Integration

### Groq LLM (Study Material Processing)

The system uses Groq's high-speed LLM API for content extraction with a two-phase process:

#### Phase 1: Quick Reference Extraction
- **Model:** llama-3.3-70b-versatile
- **Context:** First 25KB of combined documents
- **Extracts:** Formulas, definitions, concepts, dates with worked examples
- **Real-life Examples:** Generated by AI (not from material)

#### Phase 2: Solved Examples Extraction
- **Model:** llama-3.3-70b-versatile
- **Context:** First 25KB of combined documents
- **Extracts:** ALL solved problems with step-by-step solutions
- **Emphasis:** Complete extraction of every example, no skipping

#### Flashcard Generation
- **Model:** llama-3.1-8b-instant (smaller, faster)
- **Output:** JSON array of flashcards with difficulty levels
- **Format:** Question-answer pairs with categories and hints

#### Exam Chat
- **Model:** llama-3.3-70b-versatile
- **Context:** Last 15KB of combined documents (for relevance)
- **Special Features:** 
  - 🔥 Marks high-yield content
  - ⚡ Identifies skippable content
  - Bullet points for clarity

### Google Gemini AI (Image & OCR Processing)

For timetable extraction from images and PDFs:

#### Image Extraction
- **Model:** gemini-2.5-flash
- **Capability:** OCR for timetables, schedules, and handwritten content
- **Output:** Structured JSON with exam and practical details
- **Use Cases:** 
  - PDF timetables (via Tesseract.js fallback)
  - JPG/PNG schedule images
  - Handwritten timetable photos

### Temperature & Sampling
- **Temperature:** 0.3 (consistent, reliable formatting)
- **Top P:** 0.95 (diverse but structured responses)
- **Retry Logic:** 2 automatic retries on failure with exponential backoff
- **Temperature:** 0.3 (consistent, reliable formatting)
- **Top P:** 0.95 (diverse but structured responses)
- **Retry Logic:** 2 automatic retries on failure with exponential backoff

---

## 💾 Data Flow Architecture

### Study Material Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. PDF Upload                                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  User selects PDF(s) → Browser validates → FormData encoded    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 2. Backend PDF Processing                                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Multer validates → pdf-parse extracts text                    │
│  ├─ Strategy 1: Try v2 format                                 │
│  ├─ Strategy 2: Default options                               │
│  └─ Strategy 3: Try v1 format (fallback)                      │
│                                                                 │
│  Text cleaning: Remove headers, footers, extra whitespace      │
│                                                                 │
│  Save to MongoDB:                                              │
│  └─ Document collection (name, text, pages, size)             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 3. Create Knowledge Base                                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Combine all documents → Truncate to 25KB (token efficiency)   │
│  Store in memory cache (knowledgeStore)                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 4. AI Extraction (Two Phases)                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Phase 1: Quick Reference (Groq)                               │
│  ├─ Extract: Formulas, Definitions, Concepts, Dates           │
│  ├─ Model: llama-3.3-70b-versatile                            │
│  ├─ Max Tokens: 9000                                           │
│  └─ Save to QuickReference collection                          │
│                                                                 │
│  Phase 2: Solved Examples (Groq)                               │
│  ├─ Extract: All solved problems with steps                    │
│  ├─ Model: llama-3.3-70b-versatile                            │
│  ├─ Max Tokens: 9000                                           │
│  └─ Save to SolvedExamples collection                          │
│                                                                 │
│  Retry Logic: 2 automatic retries with exponential backoff     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 5. Additional Generation (On-Demand)                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Flashcards:                                                   │
│  ├─ Model: llama-3.1-8b-instant (smaller, faster)             │
│  ├─ Output: JSON with front/back/category/difficulty         │
│  └─ Save to Flashcard collection                              │
│                                                                 │
│  AI Chat:                                                      │
│  ├─ Model: llama-3.3-70b-versatile                            │
│  ├─ Context: Last 15KB of documents                            │
│  └─ Real-time streaming responses                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 6. Frontend Display                                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  React fetches from API → AppContext stores state              │
│  Components render from context                                │
│  User interacts → Updates trigger refreshes                    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Timetable Extraction Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. Timetable File Upload (PDF or Image)                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Multer validates (PDF, JPG, PNG) → File in memory             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 2. File Type Detection & Text Extraction                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  if PDF: pdf-parse extracts text                               │
│  if Image (JPG/PNG):                                           │
│    ├─ Try Tesseract.js (OCR)                                   │
│    ├─ Fallback: Send to Google Gemini API                      │
│    └─ Extract structured data                                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 3. AI Parsing (Google Gemini 2.5 Flash)                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Model: gemini-2.5-flash                                       │
│  Task: Extract exam schedule in structured JSON               │
│                                                                 │
│  Output Structure:                                             │
│  {                                                             │
│    "exams": [{                                                 │
│      "subjectCode": "CS101",                                   │
│      "subjectName": "Data Structures",                         │
│      "examDate": "2025-02-28",                                │
│      "examTime": "09:30",                                      │
│      "examType": "Theory"                                      │
│    }],                                                         │
│    "practicals": [{                                            │
│      "subjectName": "Database Lab",                            │
│      "practicalDate": "2025-03-05",                            │
│      "startTime": "14:00",                                     │
│      "endTime": "16:00",                                       │
│      "batchGroup": "Group A"                                   │
│    }]                                                          │
│  }                                                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ 4. Timetable Storage & Display                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Save to ExamTimetable collection with metadata:               │
│  ├─ sessionId, batch, class, division                          │
│  ├─ department, semester, examSession                          │
│  └─ exams[], practicals[]                                      │
│                                                                 │
│  Frontend displays:                                            │
│  ├─ Calendar view of exam dates                                │
│  ├─ Organized by subject                                       │
│  ├─ Countdown timers for upcoming exams                        │
│  └─ Practical schedule with batch groups                       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Security & Validation

### Input Validation
- **File Type Verification**
  - PDF: multipart/form-data
  - Images: JPG, PNG (for timetable OCR)
  - Max 50MB per file, 20 files per session
  
- **Session ID Validation**
  - UUID format validation
  - SQL injection prevention
  - XSS protection via express-validator

- **Content Validation**
  - Minimum text length checks (100+ characters)
  - PDF text extraction validation
  - AI response schema validation

### Error Handling
- **Global Error Middleware** - Centralized error catching
- **Try-Catch Blocks** - All async operations protected
- **Detailed Logging** - Winston logs all errors with context
- **User-Friendly Messages** - Errors translated to readable format

### Rate Limiting
- **100 requests per 15 minutes** per IP address
- **Protects against**: Brute force, API abuse, DoS attacks
- **Configurable**: Via environment variables

### Database Security
- **Mongoose Schema Validation** - Prevents invalid data
- **TTL Index** - Auto-delete sessions after 30 days
- **Indexed Queries** - Efficient and secure access
- **No Sensitive Data** - No passwords or API keys in DB

---

## 🎨 Frontend Features

### Dashboard
- 📤 **PDF Upload** - Multi-file upload interface
- 🗂️ **Session Management** - Create/switch study sessions
- 📊 **Statistics** - Document count, formulas, examples
- 🕒 **Recent Activity** - Track recent extractions

### Quick Reference (3-Tab Interface)
- **Reference Tab:**
  - 📐 Formulas with worked examples
  - 📖 Definitions and concepts
  - 📅 Important dates
  - 📌 Pin favorites for quick access
  - 🔍 Search and filter by category
  
- **Notes Tab:**
  - 📝 Student notes interface
  - Manual note-taking
  - Organize by topic

- **Examples Tab:**
  - ✏️ Step-by-step solved problems
  - 📚 Book-style navigation
  - 🔗 Related formulas and concepts
  - Difficulty rating

### Flashcards
- 🎴 **Learning Mode** - Flip cards to reveal answers
- 📊 **Review Tracking** - Track study progress
- ⭐ **Difficulty Levels** - easy, medium, hard
- 🏷️ **Categories** - Filter by concept type
- ✅ **Status Tracking** - unreviewed, needs-review, got-it

### AI Chatbot
- 💬 **Context-Aware Chat** - Answers based on uploaded material
- 🔥 **High-Yield Marking** - Identifies important concepts
- ⚡ **Skippable Content** - Marks non-essential info
- 📜 **Chat History** - Conversation persistence
- ⚙️ **Subject-Specific** - Tailored responses

### Exam Mode
- ⏱️ **Timer-Based Testing** - Track exam duration
- ❓ **Question Generation** - From extracted content
- 📈 **Scoring System** - Performance analytics
- ✔️ **Answer Validation** - Immediate feedback
- 📊 **Results Dashboard** - Detailed performance breakdown

### Exam Timetable Management
- 📤 **Upload Timetable** - PDF or image format
- 🖼️ **OCR Processing** - Automatic text extraction
- 📅 **Schedule Display** - Organized exam calendar
- 🔔 **Exam Alerts** - Upcoming exams
- 📋 **Practical Schedule** - Separate practical listings
- ✏️ **Edit & Manage** - Update batch, class, division info
- 💾 **Export Options** - Save schedule info

### Sidebar Navigation
- 🗂️ **Tab Navigation** - Switch between features
- 🎨 **Theme Switcher** - Dark/Light modes
- 🎓 **Session Switcher** - Multiple study sessions
- ⚙️ **Settings** - Preferences and configuration
- 📱 **Responsive Design** - Works on desktop and tablet

---

## 🛠️ Key Technologies

### Backend Stack
- **Express.js** - Web framework and routing
- **MongoDB** - NoSQL database with Mongoose ODM
- **Groq SDK** - High-speed LLM API integration (content extraction)
- **Google Generative AI (Gemini)** - OCR and image processing
- **pdf-parse** - PDF text extraction with fallback strategies
- **Tesseract.js** - OCR for extracting text from images
- **multer** - File upload handling (multipart/form-data)
- **express-validator** - Input validation and sanitization
- **express-rate-limit** - Rate limiting (100 req/15 min)
- **winston** - Structured logging
- **uuid** - Unique ID generation
- **sharp** - Image processing and manipulation
- **dotenv** - Environment variable management

### Frontend Stack
- **React 18** - UI framework with Hooks
- **Context API** - Global state management
- **CSS3** - Modern styling (Grid, Flexbox, animations)
- **UUID** - Client-side unique IDs

### Optional Services
- **CORS** - Cross-Origin Resource Sharing
- **MongoDB Atlas** - Cloud database (recommended for production)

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

### Project File Organization

```
Backend Structure:
├── routes/          - API endpoint handlers
├── models/          - MongoDB schemas
├── services/        - Business logic
├── middleware/      - Request processors
└── logs/           - Application logs

Frontend Structure:
├── components/     - React components (each with CSS)
├── context/        - Global state (AppContext)
├── styles/         - Global CSS variables
└── public/         - Static assets
```

### Adding a New Feature

#### Backend Example: Adding new API endpoint

```bash
# 1. Create route handler
backend/src/routes/newFeature.js
```
```javascript
export const newFeatureRouter = express.Router();

newFeatureRouter.post('/:sessionId', 
  validateSessionId, 
  handleValidationErrors, 
  async (req, res, next) => {
    // Your logic here
  }
);
```

```bash
# 2. Create model if needed
backend/src/models/NewModel.js
```

```bash
# 3. Create service logic
backend/src/services/newService.js
```

```bash
# 4. Register in backend/src/index.js
```
```javascript
import { newFeatureRouter } from './routes/newFeature.js';
app.use('/api/newfeature', newFeatureRouter);
```

#### Frontend Example: Adding new component

```bash
# 1. Create component
frontend/src/components/NewFeature/NewFeature.js

# 2. Create styling
frontend/src/components/NewFeature/NewFeature.css

# 3. Add to AppContext if state needed
frontend/src/context/AppContext.js
```

```javascript
// In AppContext.js
const [activeFeature, setActiveFeature] = useState(null);
```

```bash
# 4. Add navigation to Sidebar
frontend/src/components/Sidebar/Sidebar.js
```

### Development Commands

```bash
# Terminal 1: Backend
cd backend
npm run dev          # Runs with nodemon (auto-reload)

# Terminal 2: Frontend
cd frontend
npm start           # Runs React dev server with HMR

# Terminal 3: MongoDB (if local)
mongod              # Start MongoDB service

# Testing API endpoints:
# Use Postman, curl, or Thunder Client
curl -X POST http://localhost:3001/api/health
```

### Git Workflow

```bash
# Feature branch
git checkout -b feature/exam-timetable

# Make changes
git add .
git commit -m "Add timetable management features"

# Push and create PR
git push origin feature/exam-timetable
```

### Debugging Tips

```javascript
// Use logger in backend
logger.info('✅ Success message');
logger.warn('⚠️ Warning message');
logger.error('❌ Error message');

// Browser dev tools for frontend
// Press F12 → Console tab
console.log('Component state:', state);
```

---

## 🚨 Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| **PDFs not uploading** | File validation failing | Verify PDF is valid and < 50MB per file |
| **No text extracted from PDF** | PDF is image-based (scanned) | Try OCR or enable Tesseract.js |
| **AI extraction returns empty** | No text in knowledge base | Ensure PDF contains extractable text |
| **Groq API error 401** | Invalid or missing API key | Check GROQ_API_KEY in .env |
| **Groq rate limit hit** | Too many requests/min | Free tier: 9000 tokens/min, wait before retrying |
| **Timetable OCR not working** | Google API key missing | Set GOOGLE_API_KEY in .env |
| **Timetable extraction fails** | Image quality too low | Use clearer image or PDF |
| **MongoDB connection error** | Database not running | Start MongoDB: `mongod` |
| **CORS errors** | Frontend-backend URL mismatch | Verify CORS_ORIGIN matches frontend URL |
| **Out of memory** | Large PDFs or many documents | Split large PDFs into smaller files |
| **Flashcards not generating** | Context too short | Upload documents with sufficient content |
| **Chatbot responses poor** | Insufficient context | Upload more relevant material |
| **Session expires** | Default TTL is 30 days | Session auto-deletes after 30 days |
| **Image extraction slow** | Large image file | Resize image to < 5MB before upload |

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

## 🔮 Future Enhancements & Roadmap

### Phase 2 (In Progress)
- [x] Exam timetable management with OCR
- [x] Image-based schedule extraction
- [ ] Notification system for exam dates
- [ ] Calendar integration (Google Calendar, Outlook)
- [ ] Email reminders for upcoming exams

### Phase 3 (Planned)
- [ ] Multi-language support (Hindi, Spanish, etc.)
- [ ] Export to PDF/Word formats
- [ ] Advanced analytics dashboard
- [ ] Study group collaboration
- [ ] Voice notes and transcription
- [ ] Spaced repetition algorithm
- [ ] Integration with LMS (Google Classroom, Moodle)

### Phase 4 (Future)
- [ ] Mobile app (React Native)
- [ ] Progressive Web App (PWA)
- [ ] Real-time collaboration
- [ ] Video note-taking
- [ ] AI-powered study plan generation
- [ ] Integration with major study platforms
- [ ] Peer learning marketplace

---

## 📝 Environment Variables

```env
# Server Configuration
PORT=3001
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/exam-helper
# Or use MongoDB Atlas: mongodb+srv://user:password@cluster.mongodb.net/exam-helper

# Frontend Origin (CORS)
CORS_ORIGIN=http://localhost:3000

# Groq AI API (Study Material Processing)
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile

# Google Gemini API (Image/OCR Processing for Timetables)
GOOGLE_API_KEY=your_google_generative_ai_key_here

# Optional: Replicate API (Alternative image service)
# REPLICATE_API_KEY=your_replicate_key_here
```

### Getting API Keys

1. **Groq API Key**: https://console.groq.com
   - Sign up for free account
   - Create API key in Settings
   - Generous free tier: 9000 tokens/min

2. **Google Generative AI Key**: https://aistudio.google.com/apikey
   - Free tier available
   - Required for image/OCR timetable extraction
   - Model: gemini-2.5-flash

---

## � Session Management & Data Lifecycle

### Session Structure
- **Sessions** are auto-generated with UUID
- **TTL (Time To Live):** 30 days from creation
- **Auto-Delete:** MongoDB TTL index automatically removes expired sessions
- **Isolation:** Each session is completely isolated (different sessionIds = separate data)

### Data Storage Per Session

```
Session ID: abc-123-def-456

├─ Documents (PDFs)
│  ├─ Document 1: Physics Textbook (100 pages, 5MB)
│  ├─ Document 2: Lecture Notes (50 pages, 2MB)
│  └─ Document 3: Sample Problems (30 pages, 1MB)
│
├─ Quick Reference
│  ├─ 50+ Formulas with examples
│  ├─ 30+ Definitions
│  ├─ 20+ Important Concepts
│  └─ 15+ Key Dates
│
├─ Solved Examples
│  ├─ 45+ Step-by-step solutions
│  ├─ Related formulas & concepts
│  └─ Difficulty ratings (easy/medium/hard)
│
├─ Flashcards
│  ├─ 200+ Auto-generated cards
│  ├─ Categories (formula/concept/definition/fact)
│  └─ Review status tracking
│
└─ Exam Timetable
   ├─ Batch: 2024-2025
   ├─ Class: B.Tech
   ├─ 15+ Exam schedules
   ├─ 8+ Practical schedules
   └─ Upcoming reminders
```

### Performance Metrics

```
Operation         | Typical Time | Max Time
================|==============|==========
PDF Upload       | 2-5 seconds  | 30 seconds
Text Extraction  | 0.5 seconds  | 2 seconds
AI Extraction    | 10-30 sec    | 60 seconds
Flashcard Gen    | 5-15 seconds | 45 seconds
Chat Response    | 2-5 seconds  | 15 seconds
Timetable OCR    | 3-10 seconds | 20 seconds
```

### Storage Estimates

```
Per Session Typical Usage:
- Documents: 10-50 MB (3-5 PDFs)
- Extracted Data: 1-5 MB
- Flashcards: 0.5-2 MB
================
Total per session: ~15 MB average

MongoDB Database:
- 1,000 sessions × 15 MB = ~15 GB
- Includes metadata, indexes, logs
```

---

## �📚 Learning Resources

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

**Core Features:**
- ✅ **AI-powered content extraction** from PDFs using Groq Llama
- ✅ **Automatic formula & definition extraction** with worked examples
- ✅ **Solved examples** with step-by-step solutions
- ✅ **Interactive flashcard learning** with spaced repetition tracking
- ✅ **AI chatbot** context-aware Q&A about study material
- ✅ **Practice exam mode** with timer and scoring
- ✅ **Exam timetable management** with OCR (Google Gemini)
- ✅ **Beautiful modern UI** with responsive design
- ✅ **Session-based organization** for multiple studies
- ✅ **Dark/Light theme support** with system preference detection
- ✅ **30-day session expiry** with automatic cleanup
- ✅ **Rate limiting & security** with validation middleware
- ✅ **Comprehensive logging** for debugging and monitoring

**Why Exam Helper?**
- 🚀 **Fast** - AI extracts content in seconds
- 🎯 **Focused** - Identifies high-yield content automatically
- 📚 **Comprehensive** - Handles formulas, definitions, concepts, examples, and schedules
- 🤖 **Intelligent** - AI adapts to your study material
- 📱 **User-Friendly** - Intuitive interface for all skill levels
- 💡 **Free to Use** - Leverages free-tier AI APIs (Groq, Google)

**Perfect For:**
- 🎓 Students preparing for exams
- 📖 Self-study and independent learning
- 🏫 Study groups and collaborative learning
- 👨‍🏫 Educators creating study material guides
- 🔬 Anyone wanting to learn efficiently

---

**Happy Studying! 📚✨**

