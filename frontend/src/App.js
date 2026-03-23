import React, { useState, useEffect, useCallback } from 'react';
import blinkLogo from './blink_logo-removebg-preview.png'; // Import your company logo

const API_BASE_URL = 'http://localhost:5000/api'; // Ensure this points to your backend

// Helper function to sanitize IDs for URL-friendlyness
const sanitizeId = (text) => {
    return text
        .replace(/&/g, '-and-')
        .replace(/\s+/g, '-')
        .replace(/[^a-zA-Z0-9-]/g, '')
        .replace(/--+/g, '-')
        .toLowerCase();
};

// Simple hash function for generating consistent IDs for unmatched questions
const simpleHash = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36); // Convert to base36 for a compact string
};

// Custom Message Box function (replaces alert/confirm)
const showCustomMessageBox = (message, type = 'alert', onConfirm = () => {}) => {
    const customMessageBox = document.createElement('div');
    customMessageBox.className = 'custom-message-box';
    customMessageBox.innerHTML = `
        <div class="message-content">
            <p>${message}</p>
            <div class="message-actions">
                <button class="message-ok-btn">OK</button>
                ${type === 'confirm' ? '<button class="message-cancel-btn">Cancel</button>' : ''}
            </div>
        </div>
    `;
    document.body.appendChild(customMessageBox);

    customMessageBox.querySelector('.message-ok-btn').onclick = () => {
        document.body.removeChild(customMessageBox);
        if (type === 'confirm') onConfirm(true);
    };

    if (type === 'confirm') {
        customMessageBox.querySelector('.message-cancel-btn').onclick = () => {
            document.body.removeChild(customMessageBox);
            onConfirm(false);
        };
    }
};


// API call utility function with improved error handling
// Now includes an optional 'token' parameter for authenticated requests
const apiCall = async (url, options = {}, token = null) => {
    try {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`; // Add Authorization header if token exists
        }

        const response = await fetch(url, {
            headers,
            ...options,
        });
        
        if (!response.ok) {
            const errorBody = await response.json().catch(() => ({ message: 'Unknown error' }));
            throw new Error(`HTTP error! status: ${response.status}, message: ${errorBody.message || response.statusText}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('API call failed:', error);
        throw error;
    }
};

// NEW: Login Component
const Login = ({ onLoginSuccess }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        if (!email || !password) {
            setError('Please enter both email and password.');
            setIsLoading(false);
            return;
        }

        try {
            // No token needed for login itself
            const response = await apiCall(`${API_BASE_URL}/login`, {
                method: 'POST',
                body: JSON.stringify({ email, password }),
            });
            
            // In a real app, the backend would return a JWT token here.
            // For this setup, we'll just use a simple flag or user object.
            // Assuming `response.user.email` is returned upon success.
            onLoginSuccess(response.user); // Pass user data to parent
        } catch (err) {
            console.error('Login error:', err);
            setError(err.message || 'Login failed. Please check your credentials.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <div className="login-header">
                    <h1>Welcome Back!</h1>
                    <p>Sign in to access your Interview Guide</p>
                </div>
                <form className="login-form" onSubmit={handleSubmit}>
                    {error && <p className="error-message">{error}</p>}
                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            type="email"
                            id="email"
                            className="login-input"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            aria-label="Email address"
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="password">Password</label>
                        <input
                            type="password"
                            id="password"
                            className="login-input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            aria-label="Password"
                        />
                    </div>
                    <button type="submit" className="login-button" disabled={isLoading}>
                        {isLoading ? 'Logging in...' : 'Login'}
                    </button>
                </form>
            </div>
        </div>
    );
};


// Header Component for the Interview Guide
// Now accepts loggedInUser and onLogout props
const Header = ({ onConfigureSheet, loggedInUser, onLogout }) => {
    // Get the initial from the loggedInUser's email
    const userInitial = loggedInUser?.email ? loggedInUser.email.charAt(0).toUpperCase() : '';

    // Looker Studio URL from environment variable
    // IMPORTANT: Ensure your build process makes REACT_APP_LOOKER_STUDIO_URL available in the browser.
    // For local development, if not using a build tool that handles .env, you might hardcode for testing:
    // const LOOKER_STUDIO_URL = "YOUR_LOOKER_STUDIO_URL_HERE";
    const LOOKER_STUDIO_URL = process.env.REACT_APP_LOOKER_STUDIO_URL; // Fallback URL

    const handleViewVisualization = () => {
        if (LOOKER_STUDIO_URL) {
            window.open(LOOKER_STUDIO_URL, '_blank');
        } else {
            showCustomMessageBox("Looker Studio URL is not configured.", 'alert');
        }
    };

    return (
        <div className="app-header">
            <div className="header-content">
                {/* Using the original imported logo */}
                <img src={blinkLogo} alt="Blink Logo" className="company-logo" />
                <div className="header-main">
                    <h1>Interview Guide</h1>
                    <p>Master key technical concepts for your next interview</p>
                    {/* Moved Configure Google Sheet button here */}
                     <div className="header-buttons-container">
                    <button onClick={onConfigureSheet} className="configure-sheet-btn">
                        Configure Google Sheet
                    </button>
                    {/* NEW: See Visualization Button */}
                    <button onClick={handleViewVisualization} className="view-visualization-btn">
                        See Visualization
                    </button>
                   </div>
                </div>

                {loggedInUser && (
                    <div className="header-user">
                        {/* Display initial instead of full email */}
                        <span className="user-initial">{userInitial}</span>
                        <button onClick={onLogout} className="logout-button">
                            Logout
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

// Initial fallback data (kept for offline mode) - includes new categories
const initialGuideData = {
    "Analytical": {
        "Easy": [
            {
                _id: "1",
                question: "Explain the concept of Big O notation. (Fallback)",
                answer: "Big O notation describes the upper bound of an algorithm's running time or space complexity.",
                explanation: "It represents the worst-case scenario and helps compare algorithm efficiency as input size grows."
            }
        ]
    },
    "Python": {
        "Medium": [
            {
                _id: "2",
                question: "What is a decorator in Python? (Fallback)",
                answer: "A decorator is a design pattern in Python that allows a user to add new functionality to an existing object without modifying its structure.",
                explanation: "Decorators are typically used for cross-cutting concerns like logging, timing, authentication, etc."
            }
        ]
    },
    "ML/DL/LLM": { // Updated to ML/DL/LLM
        "Hard": [
            {
                _id: "3",
                question: "Explain the difference between overfitting and underfitting in machine learning. (Fallback)",
                answer: "Overfitting occurs when a model learns the training data too well, capturing noise and specific details, leading to poor performance on new data. Underfitting occurs when a model is too simple to capture the underlying trend of the data, resulting in poor performance on both training and new data.",
                explanation: "Overfitting: high variance, low bias. Underfitting: high bias, low variance. Solutions involve adjusting model complexity, data size, regularization, etc."
            }
        ]
    },
    "Communication & Behavioral": { // Updated for fallback
        "Medium": [
            {
                _id: "4",
                question: "Describe a time you had to explain a complex technical concept to a non-technical audience or how you handled a challenging team conflict.",
                answer: "I once had to explain how a machine learning model works to marketing stakeholders. I used a simple analogy of a 'smart filter' to illustrate how it learned patterns from data, avoiding jargon and focusing on the business impact. For conflicts, I prioritize active listening and finding common ground.",
                explanation: "This demonstrates both strong communication and conflict resolution skills."
            }
        ]
    },
    "Resume Questions Score": { // New combined score field for fallback
        "Easy": [
            {
                _id: "5",
                question: "Tell me about a project on your resume that challenged you the most and how you overcame it.",
                answer: "On Project X, we faced a critical bug just before deployment. I took the initiative to coordinate a debugging session, actively identifying the root cause and implementing a fix within hours, ensuring on-time delivery. This showed my problem-solving and collaboration under pressure.",
                explanation: "Tests problem-solving, initiative, and ability to handle pressure."
            }
        ]
    }
};


// Navigation Bar Component to filter by category (for MongoDB questions)
const NavBar = ({ categories, activeCategoryId, onTabClick }) => (
    <nav className="navbar-container">
        <div className="navbar-buttons-wrapper">
            <button
                className={`nav-button ${activeCategoryId === 'all' ? 'active' : ''}`}
                onClick={() => onTabClick('all')}
            >
                All Categories
            </button>
            {categories.map(categoryName => {
                const categoryId = sanitizeId(categoryName);
                return (
                    <button
                        key={categoryId}
                        className={`nav-button ${activeCategoryId === categoryId ? 'active' : ''}`}
                        onClick={() => onTabClick(categoryId)}
                    >
                        {categoryName}
                    </button>
                );
            })}
        </div>
    </nav>
);

// Question Card Component to display individual questions
// Now includes tickbox and score input, enabled by isScoringEnabled prop
const QuestionCard = ({
    question,
    index,
    onEditQuestion,
    onDeleteQuestion,
    isScoringEnabled,
    individualQuestionScores,
    onTickChange,
    onIndividualScoreChange,
    averagedScores, // New prop to display category average
    questionCategory // Explicitly pass category for display
}) => {
    const [showAnswer, setShowAnswer] = useState(false);

    // Get current tick and score for this question from parent state
    const currentQuestionScoreState = individualQuestionScores[question._id] || { ticked: false, score: 0 };
    // Get the category average for this question's category
    const categoryAvg = averagedScores[questionCategory] !== undefined ? averagedScores[questionCategory] : 'N/A';

    // DEBUG: Log the question category and calculated average for this card
    useEffect(() => {
        // console.log(`Question Card - Question: "${question.question}", ID: ${question._id}, Category: "${questionCategory}", Avg Score for Category: ${averagedScores[questionCategory]}`);
    }, [question.question, question._id, questionCategory, averagedScores]);


    return (
        <div className="question-card">
            <div className="question-card-header">
                <h3>
                    {index + 1}. {question.question}
                </h3>
                {isScoringEnabled && (
                    <div className="question-score-controls">
                        <input
                            type="checkbox"
                            id={`q-tick-${question._id}`}
                            checked={currentQuestionScoreState.ticked}
                            onChange={(e) => onTickChange(question._id, e.target.checked, questionCategory)}
                            className="question-tick-checkbox"
                            aria-label={`Tick to score ${question.question}`}
                        />
                        <label htmlFor={`q-tick-${question._id}`} className="sr-only">Tick to score</label> {/* Accessible label */}
                        <input
                            type="number"
                            value={currentQuestionScoreState.score || ''}
                            onChange={(e) => onIndividualScoreChange(question._id, e.target.value, questionCategory)}
                            min="0"
                            max="10"
                            className="question-score-input"
                            disabled={!currentQuestionScoreState.ticked} // Disable if not ticked
                            aria-label={`Score for ${question.question}`}
                        />
                        <span className="category-avg-display">
                            Avg: {categoryAvg}
                        </span>
                    </div>
                )}
                <div className="question-card-actions">
                    <button
                        className="show-hide-btn"
                        onClick={() => setShowAnswer(!showAnswer)}
                    >
                        {showAnswer ? 'Hide Answer' : 'Show Answer'}
                    </button>
                    <button
                        className="edit-btn"
                        onClick={() => onEditQuestion(question)}
                    >
                        Edit
                    </button>
                    <button
                        className="delete-btn"
                        onClick={() => onDeleteQuestion(question._id)}
                    >
                        Delete
                    </button>
                </div>
            </div>
            
            {showAnswer && (
                <div className="answer-explanation-box">
                    {question.answer && (
                        <div className="mb-3">
                            <h4>Answer:</h4>
                            {/* Split the answer by newline characters and render each part */}
                            {question.answer.split('\n').map((line, i) => (
                                <p key={i}>{line}</p>
                            ))}
                        </div>
                    )}
                    {question.explanation && (
                        <div>
                            <h4>Explanation:</h4>
                            {/* Split the explanation by newline characters and render each part */}
                            {question.explanation.split('\n').map((line, i) => (
                                <p key={i}>{line}</p>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

// Question Form Component for adding/editing questions (Modal)
const QuestionForm = ({ onSubmit, onCancel, initialData = null }) => {
    const [formData, setFormData] = useState({
        question: '',
        answer: '',
        explanation: '',
        category: '',
        difficulty: '' // Changed initial difficulty to empty string for placeholder
    });

    useEffect(() => {
        if (initialData) {
            setFormData({
                question: initialData.question || '',
                answer: initialData.answer || '',
                explanation: initialData.explanation || '',
                category: initialData.category || '',
                difficulty: initialData.difficulty || '' // Set to empty string for placeholder
            });
        }
    }, [initialData]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!formData.question.trim() || !formData.category.trim() || !formData.difficulty.trim()) { // Added difficulty validation
            showCustomMessageBox('Question, Category, and Difficulty are required!');
            return;
        }
        onSubmit(formData);
    };

    const handleChange = (e) => {
        setFormData(prev => ({
            ...prev,
            [e.target.name]: e.target.value
        }));
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content animate-scaleIn">
                <h2>
                    {initialData ? 'Edit Question' : 'Add New Question'}
                </h2>
                
                <form className="form-sections-wrapper" onSubmit={handleSubmit}>
                    <div className="form-section">
                        <label htmlFor="question" className="form-label">
                            Question <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            id="question"
                            name="question"
                            value={formData.question}
                            onChange={handleChange}
                            className="form-textarea"
                            rows="4"
                            required
                        />
                    </div>

               <div className="form-section">
                        <label htmlFor="category" className="form-label">
                            Category <span className="text-red-500">*</span>
                        </label>    

                        <select
                            id="category"
                            name="category"
                            value={formData.category}
                            onChange={handleChange}
                            className="form-select"
                            required
                        >
                            <option value="" disabled hidden>Select Category</option> {/* Placeholder option */}
                            <option value="Analytical">Analytical</option>
                            <option value="Communication & Behavioral">Communication & Behavioral</option>
                            <option value="ML/DL/LLM">ML/DL/LLM</option>
                        </select>
                    </div>

                    <div className="form-section">
                        <label htmlFor="difficulty" className="form-label">
                            Difficulty <span className="text-red-500">*</span> {/* Added required indicator */}
                        </label>
                        <select
                            id="difficulty"
                            name="difficulty"
                            value={formData.difficulty}
                            onChange={handleChange}
                            className="form-select"
                            required // Made difficulty required
                        >
                            <option value="" disabled hidden>Select Difficulty</option> {/* Placeholder option */}
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Hard">Hard</option>
                        </select>
                    </div>

                    <div className="form-section">
                        <label htmlFor="answer" className="form-label">
                            Answer
                        </label>
                        <textarea
                            id="answer"
                            name="answer"
                            value={formData.answer}
                            onChange={handleChange}
                            className="form-textarea"
                            rows="5"
                        />
                    </div>

                    <div className="form-section">
                        <label htmlFor="explanation" className="form-label">
                            Explanation
                        </label>
                        <textarea
                            id="explanation"
                            name="explanation"
                            value={formData.explanation}
                            onChange={handleChange}
                            className="form-textarea"
                            rows="5"
                        />
                    </div>

                    <div className="form-actions">
                        <button
                            type="submit"
                            className="submit-btn"
                        >
                            {initialData ? 'Update Question' : 'Add Question'}
                        </button>
                        <button
                            type="button"
                            onClick={onCancel}
                            className="cancel-btn"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


// NEW: SheetConfigModal Component
const SheetConfigModal = ({ onSubmit, onCancel, initialUrl = '', initialName = '' }) => {
    const [sheetUrl, setSheetUrl] = useState(initialUrl);
    const [sheetName, setSheetName] = useState(initialName);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!sheetUrl.trim() || !sheetName.trim()) {
            showCustomMessageBox('Google Sheet URL and Sheet Name are required!');
            return;
        }
        onSubmit(sheetUrl, sheetName);
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content animate-scaleIn sheets-modal">
                <div className="modal-header-with-close"> {/* Added wrapper for header and close button */}
                    <h2>Configure Google Sheet</h2>
                    <button onClick={onCancel} className="close-modal-btn">&times;</button> {/* Added close button */}
                </div>
                <form onSubmit={handleSubmit} className="form-sections-wrapper">
                    <div className="form-section">
                        <label htmlFor="sheetUrl" className="form-label">
                            Google Sheet URL <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="url"
                            id="sheetUrl"
                            name="sheetUrl"
                            value={sheetUrl}
                            onChange={(e) => setSheetUrl(e.target.value)}
                            className="form-input sheets-input"
                            placeholder="e.g., https://docs.google.com/spreadsheets/d/YOUR_ID_HERE/edit"
                            required
                        />
                    </div>
                    <div className="form-section">
                        <label htmlFor="sheetName" className="form-label">
                            Sheet Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            id="sheetName"
                            name="sheetName"
                            value={sheetName}
                            onChange={(e) => setSheetName(e.target.value)}
                            className="form-input sheets-input"
                            placeholder="e.g., Scores"
                            required
                        />
                    </div>
                    <div className="modal-actions">
                        <button type="submit" className="submit-button">Save Configuration</button>
                        {/* Only show cancel if initial config exists, allowing user to skip if they prefer offline */}
                        {initialUrl && initialName && (
                            <button type="button" onClick={onCancel} className="cancel-button">Cancel</button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
};


// CandidateList Component
const CandidateList = ({ candidates, onSelectCandidate, selectedCandidateName }) => { // Removed onAddCandidate
    // Removed newCandidateName state and handleAddSubmit function

    return (
        <div className="candidate-list-container">
            <h2 className="candidate-list-header">Candidates</h2>
            {/* Removed the "Add Candidate" form */}
            {candidates.length > 0 ? (
                <ul className="candidate-ul">
                    {candidates.map((candidate, index) => ( // Added index for numbering
                        <li key={candidate.name} 
                            className={`candidate-li ${selectedCandidateName === candidate.name ? 'active-candidate' : ''}`}
                            onClick={() => onSelectCandidate(candidate)}>
                            <span className="candidate-name-display">
                                {index + 1}. {candidate.name} {/* Added numbering */}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="no-candidates-message">No candidates added yet. Please add them directly in your Google Sheet.</p>
            )}
        </div>
    );
};

// NEW: Component for displaying a candidate's interview questions
// Now includes tickbox and score input for matched questions
const CandidateInterviewQuestionsPanel = ({
    candidate,
    onClosePanel,
    allCategorizedQuestions, // All questions from MongoDB
    individualQuestionScores,
    onTickChange,
    onIndividualScoreChange,
    averagedScores, // New prop to display category average
}) => {
    // Parse candidate's interview questions from the string
    const interviewQuestionsList = candidate.interview_questions
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);

    return (
        <div className="candidate-panel candidate-questions-panel">
            <div className="candidate-panel-header">
                <h3>Interview Questions for {candidate.name}</h3>
                <button onClick={onClosePanel} className="close-panel-btn">&times;</button>
            </div>
            
            {interviewQuestionsList.length > 0 ? (
                <div className="questions-grid candidate-interview-questions-grid">
                    {interviewQuestionsList.map((questionText, index) => {
                        // Attempt to find a matching question object from the full guide data
                        const matchedQuestion = allCategorizedQuestions.find(q => 
                            q.question.trim().toLowerCase() === questionText.trim().toLowerCase()
                        );
                        
                        // Determine the ID and category for this question for scoring purposes
                        let questionIdForScoring = matchedQuestion ? matchedQuestion._id : simpleHash(questionText);
                        // If question is not in guide, assign it to 'Resume Questions Score' category
                        let questionCategoryForScoring = matchedQuestion ? matchedQuestion.category : 'Resume Questions Score';

                        // Get current tick and score state for this question
                        const currentQuestionScoreState = individualQuestionScores[questionIdForScoring] || { ticked: false, score: 0 };
                        
                        // Get the category average for this question's category
                        const categoryAvg = averagedScores[questionCategoryForScoring] !== undefined 
                                            ? averagedScores[questionCategoryForScoring] 
                                            : 'N/A';
                        
                        return (
                            <div key={questionIdForScoring || index} className="question-score-item candidate-question-item">
                                <h4 className="candidate-question-text">
                                    {index + 1}. {questionText}
                                    {/* Removed the "(Not in Guide - Resume Questions Score)" disclaimer */}
                                </h4>
                                <div className="question-score-controls">
                                    <input
                                        type="checkbox"
                                        id={`q-tick-candidate-${questionIdForScoring}`}
                                        checked={currentQuestionScoreState.ticked}
                                        onChange={(e) => onTickChange(questionIdForScoring, e.target.checked, questionCategoryForScoring)}
                                        className="question-tick-checkbox"
                                        aria-label={`Tick to score ${questionText}`}
                                    />
                                    <label htmlFor={`q-tick-candidate-${questionIdForScoring}`} className="sr-only">Tick to score</label>
                                    <input
                                        type="number"
                                        value={currentQuestionScoreState.score || ''}
                                        onChange={(e) => onIndividualScoreChange(questionIdForScoring, e.target.value, questionCategoryForScoring)}
                                        min="0"
                                        max="10"
                                        className="question-score-input"
                                        disabled={!currentQuestionScoreState.ticked}
                                        aria-label={`Score for ${questionText}`}
                                    />
                                    <span className="category-avg-display">
                                        Avg: {categoryAvg}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <p className="no-data-message">No interview questions recorded for this candidate.</p>
            )}
        </div>
    );
};

// Global Loading Overlay Component
const LoadingOverlay = ({ message }) => (
    <div className="processing-overlay">
        <div className="processing-spinner-card">
            <div className="processing-spinner"></div>
            <p className="processing-message">{message}</p>
        </div>
    </div>
);


// Define the desired order of difficulties
const DIFFICULTY_ORDER = ['Easy', 'Medium', 'Hard'];

// Main Interview Guide Application Component
const InterviewGuide = () => {
    // NEW: Authentication State
    const [loggedInUser, setLoggedInUser] = useState(() => {
        const storedUser = localStorage.getItem('loggedInUser');
        return storedUser ? JSON.parse(storedUser) : null;
    });

    const [guideData, setGuideData] = useState({}); // Stores all questions from MongoDB
    const [loading, setLoading] = useState(true); // For initial app load
    const [isProcessing, setIsProcessing] = useState(false); // For ongoing API calls (save, fetch candidate)
    const [activeCategoryId, setActiveCategoryId] = useState('all');
    const [showAddForm, setShowAddForm] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState(null);
    const [isOnline, setIsOnline] = useState(true);

    // STATES FOR GOOGLE SHEETS CONFIGURATION
    const [sheetUrl, setSheetUrl] = useState(() => localStorage.getItem('googleSheetUrl') || '');
    const [sheetName, setSheetName] = useState(() => localStorage.getItem('googleSheetName') || '');
    const [showSheetConfigModal, setShowSheetConfigModal] = useState(false);

    // STATES FOR CANDIDATES (FROM GOOGLE SHEETS)
    const [candidates, setCandidates] = useState([]);
    const [selectedCandidate, setSelectedCandidate] = useState(null); 
    const [activeCandidatePanel, setActiveCandidatePanel] = useState(null); // 'questions' or null (MongoDB questions)

    // State to manage individual question scores for the currently selected candidate
    // Format: { [questionId]: { ticked: boolean, score: number, category: string } }
    const [individualQuestionScores, setIndividualQuestionScores] = useState({});
    // State to manage manually entered category scores (overrides calculated averages for saving)
    const [manualCategoryScores, setManualCategoryScores] = useState({});

    const [remarks, setRemarks] = useState(''); // Maps to 'first interview remarks'
    const [beforeInterviewRemarks, setBeforeInterviewRemarks] = useState(''); // Maps to 'before interview remarks'


    // Flatten allQuestions from guideData for easy iteration and lookup, adding 'category' prop
    const allCategorizedGuideQuestions = useCallback(() => {
        const questions = [];
        for (const categoryName in guideData) {
            for (const difficulty in guideData[categoryName]) {
                guideData[categoryName][difficulty].forEach(q => {
                    questions.push({ ...q, category: categoryName }); // Add category directly to question object
                });
            }
        }
        return questions;
    }, [guideData]);

    // All questions that can be scored, combining guide questions and candidate's specific questions
    const getAllScorableQuestions = useCallback(() => {
        const scorable = [...allCategorizedGuideQuestions()];
        if (selectedCandidate && selectedCandidate.interview_questions) {
            const candidateSpecificQuestions = selectedCandidate.interview_questions
                .split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0);

            candidateSpecificQuestions.forEach(qText => {
                const matched = scorable.find(q => q.question.trim().toLowerCase() === qText.trim().toLowerCase());
                if (!matched) {
                    // Assign to 'Resume Questions Score' category if not found in guideData
                    scorable.push({
                        _id: simpleHash(qText),
                        question: qText,
                        category: 'Resume Questions Score', // Default category for unmatched questions
                        difficulty: 'N/A' // Not relevant for resume questions but keeping structure consistent
                    });
                }
            });
        }
        // Remove duplicates if the same question appears in guideData and candidate notes
        // This creates a unique list of all questions that could potentially be scored
        const uniqueScorable = Array.from(new Map(scorable.map(item => [item._id, item])).values());
        return uniqueScorable;
    }, [selectedCandidate, allCategorizedGuideQuestions]);


    // Calculate category-wise averages based on individualQuestionScores
    const calculateAverages = useCallback(() => {
        const categoryScores = {}; // { 'CategoryName': { sum: X, count: Y } }
        
        // Initialize category sums and counts for all *potential* categories
        const uniqueCategoriesInScorableQuestions = new Set(getAllScorableQuestions().map(q => q.category));
        uniqueCategoriesInScorableQuestions.forEach(catName => {
            categoryScores[catName] = { sum: 0, count: 0 };
        });

        // Accumulate scores for ticked questions
        Object.keys(individualQuestionScores).forEach(qId => {
            const { ticked, score, category } = individualQuestionScores[qId]; 
            if (ticked && score >= 0 && category) { 
                if (categoryScores[category]) { 
                    categoryScores[category].sum += score;
                    categoryScores[category].count += 1;
                }
            }
        });

        const averagedScores = {};
        
        // Standard categories for the sheet and display - these are the *expected* output categories
        const sheetAndDisplayCategories = ['Analytical', 'Communication & Behavioral', 'Python', 'ML/DL/LLM', 'Resume Questions Score'];
        
        sheetAndDisplayCategories.forEach(catName => {
            if (categoryScores[catName] && categoryScores[catName].count > 0) {
                const average = categoryScores[catName].sum / categoryScores[catName].count;
                averagedScores[catName] = parseFloat(average.toFixed(2)); 
            } else {
                averagedScores[catName] = 0; 
            }
        });

        return averagedScores; 
    }, [individualQuestionScores, getAllScorableQuestions]); 

    const averagedScores = calculateAverages(); 

    // DEBUG: Log the overall calculated averages from InterviewGuide component
    useEffect(() => {
        // console.log('InterviewGuide - Final Calculated Averaged Scores Map:', averagedScores);
    }, [averagedScores]); 


    // Effect to initialize individualQuestionScores and manualCategoryScores when selectedCandidate changes
    useEffect(() => {
        const initialIndividualScores = {};
        const initialManualCategoryScores = {};
        const allScorable = getAllScorableQuestions();
        const sheetAndDisplayCategories = ['Analytical', 'Communication & Behavioral', 'Python', 'ML/DL/LLM', 'Resume Questions Score'];

        allScorable.forEach(q => {
            initialIndividualScores[q._id] = { ticked: false, score: 0, category: q.category };
        });

        sheetAndDisplayCategories.forEach(catName => {
            initialManualCategoryScores[catName] = 0; // Default to 0 for manual input fields
        });

        if (selectedCandidate && selectedCandidate.scores) {
            // Populate initialIndividualScores (for individual questions) based on fetched category scores
            sheetAndDisplayCategories.forEach(categoryName => {
                const scoreValue = selectedCandidate.scores[categoryName];
                if (typeof scoreValue === 'number' && scoreValue > 0) {
                    const questionsInThisCategory = allScorable.filter(q => q.category === categoryName);
                    questionsInThisCategory.forEach(q => {
                        initialIndividualScores[q._id] = {
                            ticked: true,
                            score: parseFloat(scoreValue),
                            category: categoryName
                        };
                    });
                    initialManualCategoryScores[categoryName] = parseFloat(scoreValue); // Set manual score from fetched
                }
            });
        }

        setIndividualQuestionScores(initialIndividualScores);
        setManualCategoryScores(initialManualCategoryScores); // Initialize manual scores
        setRemarks(selectedCandidate?.remarks || ''); 
        setBeforeInterviewRemarks(selectedCandidate?.['before interview remarks'] || ''); // Fetch before interview remarks
    }, [selectedCandidate, getAllScorableQuestions]);


    // Handlers for individual question scores
    const handleIndividualTickChange = (questionId, isTicked, category) => {
        setIndividualQuestionScores(prev => ({
            ...prev,
            [questionId]: {
                ...prev[questionId],
                ticked: isTicked,
                score: isTicked ? prev[questionId]?.score || 0 : 0, // Reset score to 0 if unticked
                category: category 
            }
        }));
    };

    const handleIndividualScoreChange = (questionId, value, category) => {
        let scoreValue = parseInt(value, 10);
        if (isNaN(scoreValue) || scoreValue < 0) scoreValue = 0;
        if (scoreValue > 10) scoreValue = 10;

        setIndividualQuestionScores(prev => ({
            ...prev,
            [questionId]: {
                ...prev[questionId],
                score: scoreValue,
                ticked: true, // Automatically tick the checkbox if a score is entered
                category: category 
            }
        }));
    };

    // Handler for manually changing category scores
    const handleManualCategoryScoreChange = (category, value) => {
        let scoreValue = parseFloat(value);
        if (isNaN(scoreValue) || scoreValue < 0) scoreValue = 0;
        if (scoreValue > 10) scoreValue = 10;

        setManualCategoryScores(prev => ({
            ...prev,
            [category]: scoreValue
        }));
    };

    const handleRemarksChange = (e) => {
        setRemarks(e.target.value);
    };

    const handleBeforeInterviewRemarksChange = (e) => {
        setBeforeInterviewRemarks(e.target.value);
    };


    // Helper to transform flat array of questions from API into nested object structure
    const transformQuestions = useCallback((questionsArray) => {
        return questionsArray.reduce((acc, question) => {
            const { category, difficulty } = question; 
            if (!acc[category]) {
                acc[category] = {};
            }
            if (!acc[category][difficulty]) {
                acc[category][difficulty] = [];
            }
            acc[category][difficulty].push(question);
            return acc;
        }, {});
    }, []); 

    // Function to fetch and load interview guide data and candidates
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            // Pass the token to apiCall
            const questionsData = await apiCall(`${API_BASE_URL}/questions`, {}, loggedInUser ? 'dummy-token' : null); // Replace 'dummy-token' with actual token if implemented
            const transformedData = transformQuestions(questionsData);
            setGuideData(transformedData);

            if (!sheetUrl || !sheetName) {
                // If sheet configuration is missing, prompt the user
                setShowSheetConfigModal(true);
                setCandidates([]); 
                setIsOnline(false); 
                setLoading(false);
                return; 
            }

            // Fetch ONLY basic candidate names and interview_questions initially
            const candidatesData = await apiCall(`${API_BASE_URL}/sheets/candidates`, {
                method: 'POST', 
                body: JSON.stringify({ sheetUrl, sheetName })
            }, loggedInUser ? 'dummy-token' : null); // Replace 'dummy-token' with actual token if implemented
            setCandidates(candidatesData); 
            setIsOnline(true);
        } catch (error) { 
            console.warn('Failed to load data from API, using fallback data:', error);
            setGuideData(initialGuideData); 
            setCandidates([]); 
            setIsOnline(false);
            showCustomMessageBox(`Failed to load data. Please ensure the backend is running and Google Sheet is correctly configured. Error: ${error.message}`, 'alert');
        } finally { 
            setLoading(false);
        }
    }, [transformQuestions, sheetUrl, sheetName, loggedInUser]); // Add loggedInUser to dependencies

    // Load data on component mount and when sheetUrl/sheetName/loggedInUser changes
    useEffect(() => {
        if (loggedInUser) { // Only load data if logged in
            loadData();
        } else {
            setLoading(false); // If not logged in, stop loading and show login
            setGuideData({}); // Clear guide data if logged out
            setCandidates([]); // Clear candidates if logged out
            setSelectedCandidate(null); // Clear selected candidate
            setIndividualQuestionScores({}); // Clear scores
            setManualCategoryScores({}); // Clear manual scores
            setRemarks(''); // Clear remarks
            setBeforeInterviewRemarks(''); // Clear before interview remarks
        }
    }, [loadData, loggedInUser]); 

    // Handler for saving Google Sheet configuration
    const handleSaveSheetConfig = (url, name) => {
        setSheetUrl(url);
        setSheetName(name);
        localStorage.setItem('googleSheetUrl', url);
        localStorage.setItem('googleSheetName', name);
        setShowSheetConfigModal(false);
        loadData(); 
    };

    // NEW: Login Success Handler
    const handleLoginSuccess = (user) => {
        setLoggedInUser(user);
        localStorage.setItem('loggedInUser', JSON.stringify(user));
        // No need to call loadData here, useEffect will handle it
    };

    // NEW: Logout Handler
    const handleLogout = () => {
        setLoggedInUser(null);
        localStorage.removeItem('loggedInUser');
        // useEffect will handle clearing data and showing login form
    };


    // Extract unique categories for the NavBar from guideData (from MongoDB questions)
    const getNavbarCategories = useCallback(() => {
        return Array.from(new Set(
            Object.keys(guideData)
        )).sort();
    }, [guideData]);

    const handleAddQuestion = async (questionData) => {
        try {
            if (isOnline) {
                // Make the API call to add the question to the backend/database
                await apiCall(`${API_BASE_URL}/questions`, {
                    method: 'POST',
                    body: JSON.stringify(questionData)
                }, loggedInUser ? 'dummy-token' : null);
                
                // After successfully adding to the database, re-fetch all questions
                // This ensures the UI is consistent with the database and avoids duplicates
                await loadData(); 
                showCustomMessageBox('Question added successfully!', 'alert');
            } else {
                // Offline mode: manually add to local state with a temporary ID
                const newQuestion = {
                    ...questionData,
                    _id: Date.now().toString() // Generate a unique ID for offline mode
                };
                setGuideData(prev => {
                    const updated = { ...prev };
                    const category = newQuestion.category;
                    const difficulty = newQuestion.difficulty;

                    if (!updated[category]) {
                        updated[category] = {};
                    }
                    if (!updated[category][difficulty]) {
                        updated[category][difficulty] = [];
                    }
                    // Only add if it doesn't already exist (simple check for offline duplicates)
                    const exists = updated[category][difficulty].some(q => q._id === newQuestion._id);
                    if (!exists) {
                        updated[category][difficulty].push(newQuestion);
                    } else {
                        console.warn(`Question with ID ${newQuestion._id} already exists in offline state. Not adding duplicate.`);
                    }
                    return updated;
                });
                showCustomMessageBox('Question added successfully (offline mode)!', 'alert');
            }
            setShowAddForm(false);
        } catch (error) {
            console.error('Failed to add question:', error);
            showCustomMessageBox('Failed to add question. Please try again.', 'alert');
        }
    };

    const handleEditQuestion = async (questionData) => {
        // No processing indicator for editing questions as it's a quick modal operation
        try {
            if (isOnline && editingQuestion._id) {
                const updatedServerQuestion = await apiCall(`${API_BASE_URL}/questions/${editingQuestion._id}`, {
                    method: 'PUT',
                    body: JSON.stringify(questionData)
                }, loggedInUser ? 'dummy-token' : null); // Pass token
                setGuideData(prev => {
                    const updated = { ...prev };
                    // Remove the old question entry
                    Object.keys(updated).forEach(category => {
                        if (updated[category]) {
                            Object.keys(updated[category]).forEach(difficulty => {
                                if (updated[category][difficulty]) {
                                    const questionIndex = updated[category][difficulty].findIndex(
                                        q => q._id === editingQuestion._id
                                    );
                                    if (questionIndex !== -1) {
                                        updated[category][difficulty].splice(questionIndex, 1);
                                        if (updated[category][difficulty].length === 0) delete updated[category][difficulty];
                                        if (Object.keys(updated[category]).length === 0) delete updated[category];
                                    }
                                }
                            });
                        }
                    });

                    // Add the updated question to its new (or same) category/difficulty
                    const updatedToCategory = updatedServerQuestion.category; 
                    const updatedToDifficulty = updatedServerQuestion.difficulty; 

                    if (updatedToCategory && updatedToDifficulty) {
                        if (!updated[updatedToCategory]) {
                            updated[updatedToCategory] = {};
                        }
                        if (!updated[updatedToCategory][updatedToDifficulty]) { 
                           updated[updatedToCategory][updatedToDifficulty] = [];
                        }
                        updated[updatedToCategory][updatedToDifficulty].push(updatedServerQuestion);
                    }
                    return updated;
                });

            } else {
                setGuideData(prev => {
                    const updated = { ...prev };
                    Object.keys(updated).forEach(category => {
                        Object.keys(updated[category]).forEach(difficulty => {
                            const questionIndex = updated[category][difficulty].findIndex(
                                q => q._id === editingQuestion._id
                            );
                            if (questionIndex !== -1) {
                                if (category !== questionData.category || difficulty !== questionData.difficulty) {
                                    updated[category][difficulty].splice(questionIndex, 1);
                                    if (updated[category][difficulty].length === 0) delete updated[category][difficulty];
                                    if (Object.keys(updated[category]).length === 0) delete updated[category];

                                    if (!updated[questionData.category]) {
                                        updated[questionData.category] = {};
                                    }
                                    if (!updated[questionData.category][questionData.difficulty]) {
                                        updated[questionData.category][questionData.difficulty] = [];
                                    }
                                    updated[questionData.category][questionData.difficulty].push({
                                        ...editingQuestion,
                                        ...questionData
                                    });
                                } else {
                                    updated[category][difficulty][questionIndex] = {
                                        ...editingQuestion,
                                        ...questionData
                                    };
                                }
                            }
                        });
                    });
                    return updated;
                });
            }
            setEditingQuestion(null); 
            showCustomMessageBox('Question updated successfully!', 'alert'); // Success message
        } catch (error) {
            console.error('Failed to update question:', error);
            showCustomMessageBox('Failed to update question. Please try again.', 'alert');
        }
    };

    const handleDeleteQuestion = async (questionId) => {
        // No processing indicator for deleting questions as it's a quick modal operation
        showCustomMessageBox('Are you sure you want to delete this question?', 'confirm', async (confirmed) => {
            if (confirmed) {
                try {
                    if (isOnline) {
                        await apiCall(`${API_BASE_URL}/questions/${questionId}`, {
                            method: 'DELETE'
                        }, loggedInUser ? 'dummy-token' : null); // Pass token
                        setGuideData(prev => {
                            const updated = { ...prev };
                            Object.keys(updated).forEach(category => {
                                if (updated[category]) {
                                    Object.keys(updated[category]).forEach(difficulty => {
                                        if (updated[category][difficulty]) {
                                            updated[category][difficulty] = updated[category][difficulty].filter(
                                                q => q._id !== questionId
                                            );
                                            if (updated[category][difficulty].length === 0) {
                                                delete updated[difficulty];
                                            }
                                        }
                                    });
                                    if (Object.keys(updated[category]).length === 0) {
                                        delete updated[category];
                                    }
                                }
                            });
                            return updated;
                        });
                    } else {
                        setGuideData(prev => {
                            const updated = { ...prev };
                            Object.keys(updated).forEach(category => {
                                Object.keys(updated[category]).forEach(difficulty => {
                                    updated[category][difficulty] = updated[category][difficulty].filter(
                                        q => q._id !== questionId
                                    );
                                    if (updated[category][difficulty].length === 0) {
                                        delete updated[difficulty];
                                    }
                                });
                                if (Object.keys(updated[category]).length === 0) {
                                    delete updated[category];
                                }
                            });
                            return updated;
                        });
                    }
                } catch (error) {
                    console.error('Failed to delete question:', error);
                    showCustomMessageBox('Failed to delete question. Please try again.', 'alert');
                }
            }
        });
    };

    // Candidate related handlers (NOW INTERACTING WITH SINGLE SCORES SHEET)
    // Removed handleAddCandidate function entirely as per user request.

    const handleSelectCandidate = async (candidate) => {
        if (!sheetUrl || !sheetName) {
            showCustomMessageBox('Please configure Google Sheet URL and Sheet Name first.', 'alert');
            return;
        }

        setIsProcessing(true); // Start processing indicator
        try {
            if (isOnline) {
                const fullCandidateDetails = await apiCall(`${API_BASE_URL}/sheets/candidate-scores/${candidate.name}`, { 
                    method: 'POST', 
                    body: JSON.stringify({ sheetUrl, sheetName })
                }, loggedInUser ? 'dummy-token' : null); // Pass token
                setSelectedCandidate({ 
                    ...candidate, // Keep basic info from initial fetch
                    ...fullCandidateDetails, // Overlay with detailed info
                    scores: fullCandidateDetails.scores || {},
                    interview_questions: fullCandidateDetails.interview_questions || candidate.interview_questions || '', 
                    remarks: fullCandidateDetails.remarks || '',
                    // Ensure 'before interview remarks' is also fetched
                    'before interview remarks': fullCandidateDetails['before interview remarks'] || ''
                }); 
            } else {
                console.warn('Offline: Cannot fetch full candidate details from API.');
                setSelectedCandidate({ 
                    ...candidate, 
                    scores: candidate.scores || {}, 
                    interview_questions: candidate.interview_questions || '', 
                    remarks: candidate.remarks || '',
                    'before interview remarks': candidate['before interview remarks'] || ''
                });
            }
            // When a candidate is selected, ensure we default to the main question view
            setActiveCandidatePanel(null); 
        } catch (error) {
            console.error('Error fetching full candidate details for selection:', error);
            showCustomMessageBox('Failed to fetch full candidate details. Using cached/initial data. Please check backend and network.', 'alert');
            setSelectedCandidate({ 
                ...candidate, 
                scores: candidate.scores || {}, 
                interview_questions: candidate.interview_questions || '', 
                remarks: candidate.remarks || '',
                'before interview remarks': candidate['before interview remarks'] || ''
            });
            setActiveCandidatePanel(null); 
        } finally {
            setIsProcessing(false); // End processing indicator
        }
    };

    const handleSaveCandidateData = async () => { 
        if (!selectedCandidate) {
            showCustomMessageBox("No candidate selected to save data for.", 'alert');
            return;
        }
        if (!sheetUrl || !sheetName) {
            showCustomMessageBox('Please configure Google Sheet URL and Sheet Name first.', 'alert');
            return;
        }

        // Construct scoresToSend: prioritize manualCategoryScores, fallback to averagedScores
        const scoresToSend = {};
        const sheetAndDisplayCategories = ['Analytical', 'Communication & Behavioral', 'Python', 'ML/DL/LLM', 'Resume Questions Score'];

        sheetAndDisplayCategories.forEach(category => {
            if (category === 'Python') { // Python is editable, so use manualCategoryScores
                scoresToSend[category] = manualCategoryScores[category];
            } else { // Other categories are read-only, so use averagedScores
                scoresToSend[category] = averagedScores[category] || 0;
            }
        });

        setIsProcessing(true); // Start processing indicator
        try {
            if (isOnline) {
                await apiCall(`${API_BASE_URL}/sheets/scores`, { 
                    method: 'POST',
                    body: JSON.stringify({ 
                        candidateName: selectedCandidate.name, 
                        scores: scoresToSend, // Now sending the combined scores
                        interview_questions: selectedCandidate.interview_questions || '', 
                        remarks: remarks, // This maps to 'first interview remarks'
                        'before interview remarks': beforeInterviewRemarks, // Send before interview remarks
                        sheetUrl, 
                        sheetName 
                    }) 
                }, loggedInUser ? 'dummy-token' : null); // Pass token
                // After saving, re-fetch the *selected* candidate's details to update the UI
                await handleSelectCandidate(selectedCandidate); 
                showCustomMessageBox('Candidate data saved successfully!', 'alert');
            } else {
                showCustomMessageBox('Cannot save data in offline mode. Please try again when online.', 'alert');
            }
        } catch (error) {
            console.error('Error saving data:', error);
            showCustomMessageBox('Failed to save data. Please ensure the backend and Google Sheet are configured correctly.', 'alert');
        } finally {
            setIsProcessing(false); // End processing indicator
        }
    };

    const getFilteredQuestions = useCallback(() => {
        if (activeCategoryId === 'all') {
            return guideData;
        }
        
        const categoryName = Object.keys(guideData).find(
            cat => sanitizeId(cat) === activeCategoryId
        );
        
        return categoryName ? { [categoryName]: guideData[categoryName] } : {};
    }, [activeCategoryId, guideData]); 

    const categories = getNavbarCategories(); 
    const filteredData = getFilteredQuestions(); 

    // Render Login component if not logged in
    if (!loggedInUser) {
        return <Login onLoginSuccess={handleLoginSuccess} />;
    }

    return (
        <div className="app-container"> 
            <div className="main-app-content">
                <Header onConfigureSheet={() => setShowSheetConfigModal(true)} loggedInUser={loggedInUser} onLogout={handleLogout} />
                
                {!isOnline && (
                    <div className="offline-banner">
                        <p>Offline Mode / Sheet Not Configured</p>
                        <p>Unable to connect to the server/Google Sheets or sheet not configured. Changes may not be saved permanently.</p>
                    </div>
                )}

                <div className="main-grid-layout">
                    {/* Left Column: Candidate List */}
                    <div className="main-grid-column">
                        <CandidateList
                            candidates={candidates}
                            onSelectCandidate={handleSelectCandidate}
                            selectedCandidateName={selectedCandidate?.name || null} 
                        />
                    </div>

                    {/* Right Column: Dynamic Content (MongoDB Questions OR Candidate Panels) */}
                    <div className="main-grid-column">
                        <div className="flex-header-with-button">
                            <NavBar 
                                categories={categories}
                                activeCategoryId={activeCategoryId}
                                onTabClick={setActiveCategoryId}
                            />
                            <button
                                onClick={() => setShowAddForm(true)}
                                className="add-question-btn"
                            >
                                Add Question
                            </button>
                        </div>
                        
                        {/* NEW: Candidate-specific Controls (Averages, Remarks, Save, etc.) */}
                        {selectedCandidate && (
                            <div className="candidate-control-area">
                                <div className="candidate-actions-bar">
                                    <span className="candidate-name-in-bar">Candidate: {selectedCandidate.name}</span>
                                    <button 
                                        className={`candidate-action-button ${activeCandidatePanel === 'questions' ? 'active' : ''}`}
                                        onClick={() => setActiveCandidatePanel('questions')}
                                        disabled={!selectedCandidate}
                                    >
                                        Interview Questions
                                    </button>
                                    <button 
                                        className={`candidate-action-button ${activeCandidatePanel === null ? 'active' : ''}`} /* Now points to main questions */
                                        onClick={() => setActiveCandidatePanel(null)} /* Null means show main questions */
                                        disabled={!selectedCandidate}
                                    >
                                        Scoring Questions
                                    </button>
                                    {/* Before Interview Remarks Field */}
                                    <div className="remarks-section-in-header">
                                        <h4>Before Interview Remarks:</h4>
                                        <textarea
                                            id="before-interview-remarks"
                                            name="beforeInterviewRemarks"
                                            value={beforeInterviewRemarks}
                                            onChange={handleBeforeInterviewRemarksChange}
                                            className="form-textarea remarks-textarea-header"
                                            rows="3"
                                            placeholder="Add remarks before the interview here..."
                                        />
                                    </div>
                                    {/* First Interview Remarks Field */}
                                    <div className="remarks-section-in-header">
                                        <h4>First Interview Remarks:</h4>
                                        <textarea
                                            id="remarks-header"
                                            name="remarks"
                                            value={remarks}
                                            onChange={handleRemarksChange}
                                            className="form-textarea remarks-textarea-header"
                                            rows="3"
                                            placeholder="Add detailed remarks for the candidate here..."
                                        />
                                    </div>
                                    <button type="button" onClick={handleSaveCandidateData} className="save-all-candidate-data-btn">
                                        Save Candidate Data
                                    </button>
                                    {/* Clear selected candidate */}
                                    <button 
                                        className="clear-candidate-selection-btn"
                                        onClick={() => {
                                            setSelectedCandidate(null);
                                            setActiveCandidatePanel(null); // Return to default view
                                            setIndividualQuestionScores({}); // Clear scores for next candidate
                                            setManualCategoryScores({}); // Clear manual scores
                                            setRemarks(''); // Clear remarks
                                            setBeforeInterviewRemarks(''); // Clear before interview remarks
                                        }}
                                    >
                                        Clear Selection
                                    </button>
                                </div>
                                {/* Calculated Averaged Scores Summary (moved to header area) */}
                                <div className="candidate-avg-scores-display">
                                    <div className="category-averages-compact">
                                        {['Analytical', 'Communication & Behavioral', 'Python', 'ML/DL/LLM', 'Resume Questions Score'].map(category => (
                                            <div key={category} className="avg-item">
                                                <label>{category}:</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="10"
                                                    step="0.1" // Allow decimal input
                                                    value={
                                                        category === 'Python' 
                                                            ? String(manualCategoryScores[category]).replace(/^0+(?=\d)/, '') 
                                                            : String(averagedScores[category]).replace(/^0+(?=\d)/, '')
                                                    }
                                                    onChange={(e) => handleManualCategoryScoreChange(category, e.target.value)}
                                                    className="avg-value-input"
                                                    disabled={category !== 'Python'} // Disable all except Python
                                                    aria-label={`Score for ${category}`}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Conditional Rendering of Panels */}
                        {loading ? (
                             <div className="loading-container-inner"> 
                                <div className="loading-spinner-card">
                                    <div className="loading-spinner"></div>
                                    <p>Loading interview questions and candidates...</p>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Display Candidate-specific Interview Questions panel if active */}
                                {activeCandidatePanel === 'questions' && selectedCandidate && (
                                    <CandidateInterviewQuestionsPanel
                                        candidate={selectedCandidate}
                                        onClosePanel={() => setActiveCandidatePanel(null)} /* Switches back to main questions */
                                        allCategorizedQuestions={allCategorizedGuideQuestions()} // Pass all questions to match against
                                        individualQuestionScores={individualQuestionScores}
                                        onTickChange={handleIndividualTickChange}
                                        onIndividualScoreChange={handleIndividualScoreChange}
                                        averagedScores={averagedScores} // Pass averaged scores for display
                                    />
                                )}
                                
                                {/* Show MongoDB Questions (with scoring) ONLY if no candidate panel is active or activeCandidatePanel is null */}
                                {activeCandidatePanel === null && ( /* This is the main questionnaire */
                                    <div className="space-y-8 mongo-questions-panel">
                                        {Object.keys(filteredData).length > 0 ? (
                                            Object.entries(filteredData)
                                                .map(([categoryName, difficulties]) => (
                                                    <div key={categoryName} className="category-section">
                                                        <div className="category-header">
                                                            <h2>{categoryName}</h2>
                                                        </div>
                                                        
                                                        {Object.entries(difficulties)
                                                            .sort(([diffA], [diffB]) => 
                                                                DIFFICULTY_ORDER.indexOf(diffA) - DIFFICULTY_ORDER.indexOf(diffB)
                                                            )
                                                            .map(([difficulty, questions]) => (
                                                            <div key={difficulty} className="difficulty-section">
                                                                <div className="difficulty-info">
                                                                    <span className={`difficulty-badge ${difficulty.toLowerCase()}`}>
                                                                        {difficulty}
                                                                    </span>
                                                                    <span className="question-count">
                                                                        {questions.length} question{questions.length !== 1 ? 's' : ''}
                                                                    </span>
                                                                </div>
                                                                
                                                                <div className="space-y-4">
                                                                    {questions.map((question, index) => (
                                                                        <QuestionCard
                                                                            key={question._id} // Using _id directly as key
                                                                            question={question}
                                                                            index={index}
                                                                            onEditQuestion={setEditingQuestion}
                                                                            onDeleteQuestion={handleDeleteQuestion}
                                                                            isScoringEnabled={!!selectedCandidate} /* Enable scoring only if candidate is selected */
                                                                            individualQuestionScores={individualQuestionScores}
                                                                            onTickChange={handleIndividualTickChange}
                                                                            onIndividualScoreChange={handleIndividualScoreChange}
                                                                            averagedScores={averagedScores} // Pass averaged scores
                                                                            questionCategory={question.category} // Pass question's own category
                                                                        />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ))
                                        ) : (
                                            <div className="empty-state-card">
                                                <p>No questions found for the selected category. Be the first to add one!</p>
                                                <button
                                                    onClick={() => setShowAddForm(true)}
                                                    className="add-question-btn"
                                                >
                                                    Add the first question
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>

                {/* Modals (Question Add/Edit still uses a modal) */}
                {(showAddForm || editingQuestion) && (
                    <QuestionForm
                        onSubmit={editingQuestion ? handleEditQuestion : handleAddQuestion}
                        onCancel={() => {
                            setShowAddForm(false);
                            setEditingQuestion(null);
                        }}
                        initialData={editingQuestion}
                    />
                )}

                {/* Google Sheet Configuration Modal */}
                {showSheetConfigModal && (
                    <SheetConfigModal
                        onSubmit={handleSaveSheetConfig}
                        onCancel={() => setShowSheetConfigModal(false)}
                        initialUrl={sheetUrl}
                        initialName={sheetName}
                    />
                )}

                {/* Global Processing Overlay */}
                {isProcessing && <LoadingOverlay message="Processing data..." />}
            </div>
        </div>
    );
};

export default InterviewGuide;
