require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { google } = require('googleapis');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// --- MongoDB Connection (KEEPING FOR QUESTIONS) ---
// This section remains untouched as per your instructions.
const mongoUri = process.env.MONGO_URI;
if (!mongoUri) {
    console.error('ERROR: MONGO_URI is not defined in .env file. Question data will be unavailable.');
} else {
    mongoose.connect(mongoUri)
        .then(() => console.log('MongoDB connected successfully for questions!'))
        .catch(err => {
            console.error('ERROR: MongoDB connection error for questions:', err.message);
            console.warn('Question data will be unavailable. Please check your MONGO_URI in .env');
        });
}

// --- Google Sheets API Setup ---
const credentialsPath = './google-credentials.json';
let authClient; 
if (!fs.existsSync(credentialsPath)) {
    console.error(`ERROR: Google credentials file not found at ${credentialsPath}.`);
    console.error('Please ensure "google-credentials.json" is in your backend directory.');
    authClient = null;
} else {
    try {
        const credentials = require(credentialsPath);
        authClient = new google.auth.GoogleAuth({
            credentials,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'], 
        });
        console.log('Google Sheets API authentication initiated with service account.');
        authClient.getClient()
            .then(() => console.log('Google Sheets API client successfully obtained.'))
            .catch(err => {
                console.error('ERROR: Failed to obtain Google Sheets API client. Check service account permissions and network:', err.message);
                authClient = null; 
            });
    } catch (error) {
        console.error('ERROR: Error loading Google credentials or creating GoogleAuth client:', error.message);
        console.error('Possible causes: Malformed google-credentials.json, or missing required fields.');
        authClient = null;
    }
}

// --- Helper function to extract Spreadsheet ID from URL ---
function extractSpreadsheetIdFromUrl(url) {
    const regex = /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
}

// --- Sleep function to introduce delays ---
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// --- Schemas ---
const questionSchema = new mongoose.Schema({
    category: { type: String, required: true },
    difficulty: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    explanation: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now }
});
const Question = mongoose.model('Question', questionSchema);

// NEW: User Schema for Login
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true }, // IMPORTANT: In a real application, passwords should ALWAYS be hashed (e.g., using bcrypt). This is for demonstration as per user's request.
});
const User = mongoose.model('User', userSchema);

// --- Helper function to normalize header names ---
// Converts header to lowercase, trims whitespace, and replaces spaces with underscores
function normalizeHeader(header) {
    return String(header).toLowerCase().trim().replace(/\s+/g, '_');
}

// --- getSheetHeaders to return normalized headers and a lookup map ---
async function getSheetHeaders(spreadsheetId, sheetName) {
    if (!authClient) throw new Error('Google Sheets API not initialized. Authentication authentication failed.');
    const sheets = google.sheets({ version: 'v4', auth: authClient }); 
    try {
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: spreadsheetId,
            range: `${sheetName}!1:1`, 
        });
        const originalHeaders = response.data.values ? response.data.values[0] : [];
        const normalizedHeaders = originalHeaders.map(normalizeHeader);
        
        const headerMap = new Map();
        normalizedHeaders.forEach((normalizedName, index) => {
            if (!headerMap.has(normalizedName)) { 
                headerMap.set(normalizedName, index);
            }
        });
        
        return { originalHeaders, normalizedHeaders, headerMap };
    } catch (error) {
        console.error(`Error fetching headers for sheet '${sheetName}' (ID: ${spreadsheetId}):`, error.message);
        throw new Error(`Failed to fetch headers for '${sheetName}'. Check sheet name and permissions. Original error: ${error.message}`);
    }
}

// --- findRowIndexByName to use normalized headers and dynamic sheet info ---
async function findRowIndexByName(spreadsheetId, sheetName, nameToFind) { 
    if (!authClient) throw new Error('Google Sheets API not initialized. Authentication failed.');
    const sheets = google.sheets({ version: 'v4', auth: authClient }); 
    const SCORES_RANGE = `${sheetName}!A:ZZZ`; 
    try {
        const { normalizedHeaders, headerMap } = await getSheetHeaders(spreadsheetId, sheetName);
        const nameColumnIndex = headerMap.get(normalizeHeader('Name')); 

        if (nameColumnIndex === undefined) { 
            console.warn(`Column 'Name' not found in sheet '${sheetName}' using normalized search. Cannot find row by name.`);
            return -1;
        }

        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: spreadsheetId,
            range: SCORES_RANGE, 
        });
        const rows = response.data.values;
        if (!rows || rows.length === 0) return -1;

        for (let i = 1; i < rows.length; i++) {
            if (rows[i][nameColumnIndex] === nameToFind) {
                return i; 
            }
        }
        return -1; 
    } catch (error) {
        console.error(`Error finding row in sheet '${sheetName}' (ID: ${spreadsheetId}) for name '${nameToFind}':`, error.message);
        throw new Error(`Failed to find row in '${sheetName}'. Check sheet name and permissions. Original error: ${error.message}`);
    }
}


// --- Routes ---
app.get('/', (req, res) => {
    res.send('Interview Guide API is running!');
});

// NEW: Login Route
app.post('/api/login', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ message: 'MongoDB is not connected. Login unavailable.' });
        }
        const { email, password } = req.body;
        
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // IMPORTANT: For a real app, use bcrypt.compare(password, user.password)
        if (user.password !== password) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // In a real app, you would generate a JWT token here
        res.status(200).json({ message: 'Login successful', user: { email: user.email } });

    } catch (err) {
        console.error('Error during login:', err.message);
        res.status(500).json({ message: 'Server error during login', error: err.message });
    }
});

// --- Question Routes (existing - still uses MongoDB) ---
app.get('/api/questions', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) { 
            return res.status(503).json({ message: 'MongoDB is not connected. Question data is unavailable.' });
        }
        const questions = await Question.find({});
        res.status(200).json(questions);
    } catch (err) {
        console.error('Error fetching questions:', err.message);
        res.status(500).json({ message: 'Error fetching questions', error: err.message });
    }
});

app.post('/api/questions', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ message: 'MongoDB is not connected. Cannot add question.' });
        }
        const { category, difficulty, question, answer, explanation } = req.body;
        const newQuestion = new Question({ category, difficulty, question, answer, explanation });
        await newQuestion.save();
        res.status(201).json(newQuestion);
    } catch (err) {
        console.error('Error adding question:', err.message);
        res.status(500).json({ message: 'Error adding question', error: err.message });
    }
});

app.put('/api/questions/:id', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ message: 'MongoDB is not connected. Cannot update question.' });
        }
        const { id } = req.params;
        const { category, difficulty, question, answer, explanation } = req.body;
        
        const updatedQuestion = await Question.findByIdAndUpdate(
            id,
            { category, difficulty, question, answer, explanation },
            { new: true, runValidators: true }
        );
        
        if (!updatedQuestion) {
            return res.status(404).json({ message: 'Question not found' });
        }
        
        res.status(200).json(updatedQuestion);
    } catch (err) {
        console.error('Error updating question:', err.message);
        res.status(500).json({ message: 'Error updating question', error: err.message });
    }
});

app.delete('/api/questions/:id', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ message: 'MongoDB is not connected. Cannot delete question.' });
        }
        const { id } = req.params;
        
        const deletedQuestion = await Question.findByIdAndDelete(id);
        
        if (!deletedQuestion) {
            return res.status(404).json({ message: 'Question not found' });
        }
        
        res.status(200).json({ message: 'Question deleted successfully', id: deletedQuestion._id });
    } catch (err) {
        console.error('Error deleting question:', err.message);
        res.status(500).json({ message: 'Error deleting question', error: err.message });
    }
});

// --- Google Sheets API Routes ---

// GET all candidates (names) and interview_questions from the specified sheet
app.post('/api/sheets/candidates', async (req, res) => { 
    if (!authClient) { 
        return res.status(503).json({ message: 'Google Sheets API not initialized. Authentication failed. Check backend console for details.' });
    }
    const { sheetUrl, sheetName } = req.body;
    const spreadsheetId = extractSpreadsheetIdFromUrl(sheetUrl);
    if (!spreadsheetId) {
        return res.status(400).json({ message: 'Invalid Google Sheet URL provided.' });
    }
    const sheets = google.sheets({ version: 'v4', auth: authClient });
    const SCORES_RANGE = `${sheetName}!A:ZZZ`;

    try {
        const { normalizedHeaders, headerMap } = await getSheetHeaders(spreadsheetId, sheetName);
        const nameColIndex = headerMap.get(normalizeHeader('Name')); 
        const qualifyFirstRoundColIndex = headerMap.get(normalizeHeader('Qualify First Round')); // Get index for "Qualify First Round"

        if (nameColIndex === undefined) {
            console.error(`ERROR: 'Name' column not found in '${sheetName}' sheet headers even after normalization. Cannot fetch candidates.`);
            return res.status(500).json({ message: `Missing 'Name' header in '${sheetName}' sheet. This is a critical column.` });
        }
        if (qualifyFirstRoundColIndex === undefined) {
            console.error(`ERROR: 'Qualify First Round' column not found in '${sheetName}' sheet headers. Cannot filter candidates.`);
            return res.status(500).json({ message: `Missing 'Qualify First Round' header in '${sheetName}' sheet. This is required for filtering.` });
        }

        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: spreadsheetId,
            range: SCORES_RANGE, 
        });

        const rows = response.data.values;
        if (!rows || rows.length === 0) {
            return res.status(200).json([]); 
        }

        const candidates = [];
        for (let i = 1; i < rows.length; i++) { 
            await sleep(50); // Small delay to optimize requests per minute
            const row = rows[i];
            const candidateName = row[nameColIndex];
            const qualifyStatus = row[qualifyFirstRoundColIndex]; // Get the status

            if (!candidateName || String(candidateName).trim() === '') { 
                // Changed the console.warn message as requested
                console.warn(`Skipping empty or malformed row, or reached end of data in '${sheetName}' sheet.`);
                // Continue to the next row, do not stop fetching entirely
                continue; 
            }

            // Only include candidate if "Qualify First Round" is "Yes" (case-insensitive)
            if (qualifyStatus && String(qualifyStatus).trim().toLowerCase() === 'yes') { // MODIFIED THIS LINE
                // Only include interview_questions if the column exists
                const interviewQuestionsColIndex = headerMap.get(normalizeHeader('interview_questions')); 
                const interviewQuestions = interviewQuestionsColIndex !== undefined ? (row[interviewQuestionsColIndex] || '') : '';
                
                candidates.push({
                    _id: candidateName, 
                    name: candidateName,
                    interview_questions: interviewQuestions 
                });
            }
        }

        res.status(200).json(candidates);
    } catch (err) {
        console.error('Error fetching candidates from Google Sheet:', err.message);
        res.status(500).json({ message: 'Error fetching candidates from Google Sheet', error: err.message });
    }
});

// Removed the /api/sheets/add-candidate endpoint entirely as requested.

// GET specific data for a specific candidate from the specified sheet
app.post('/api/sheets/candidate-scores/:name', async (req, res) => { 
    if (!authClient) {
        return res.status(503).json({ message: 'Google Sheets API not initialized. Authentication failed. Check backend console for details.' });
    }
    const candidateName = req.params.name; 
    const { sheetUrl, sheetName } = req.body;
    const spreadsheetId = extractSpreadsheetIdFromUrl(sheetUrl);
    if (!spreadsheetId) {
        return res.status(400).json({ message: 'Invalid Google Sheet URL provided.' });
    }
    const sheets = google.sheets({ version: 'v4', auth: authClient });
    const SCORES_RANGE = `${sheetName}!A:ZZZ`;

    try {
        const { normalizedHeaders, headerMap } = await getSheetHeaders(spreadsheetId, sheetName);
        const nameColIndex = headerMap.get(normalizeHeader('Name')); 

        if (nameColIndex === undefined) {
            console.error(`ERROR: 'Name' column not found in '${sheetName}' sheet headers even after normalization. Cannot fetch candidate scores.`);
            return res.status(500).json({ message: `Missing 'Name' header in '${sheetName}' sheet. Cannot fetch candidate scores.` });
        }

        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: spreadsheetId,
            range: SCORES_RANGE, 
        });
        const rows = response.data.values;
        if (!rows || rows.length === 0) {
            return res.status(200).json({}); 
        }

        let candidateData = { scores: {} }; 
        let targetRow = null;

        for (let i = 1; i < rows.length; i++) {
            if (rows[i][nameColIndex] === candidateName) {
                targetRow = rows[i];
                break;
            }
        }

        if (targetRow) {
            // Define the specific fields to fetch and return to the frontend
            const fieldsToFetch = [
                'Name', 
                'interview_questions', 
                'Analytical', 
                'Communication & Behavioral', 
                'Resume Questions Score', 
                'Python', 
                'ML/DL/LLM',
                'before interview remarks', // Added 'before interview remarks'
                'first interview remarks'
            ];

            // Populate candidateData with only the requested fields
            fieldsToFetch.forEach(fieldName => {
                const colIndex = headerMap.get(normalizeHeader(fieldName));
                if (colIndex !== undefined) {
                    // Special handling for scores to put them into the 'scores' sub-object
                    if (['Analytical', 'Communication & Behavioral', 'Resume Questions Score', 'Python', 'ML/DL/LLM'].includes(fieldName)) {
                        candidateData.scores[fieldName] = Number(targetRow[colIndex]) || 0; // Ensure scores are numbers
                    } else if (fieldName === 'first interview remarks') {
                        candidateData.remarks = targetRow[colIndex] || ''; // Map 'first interview remarks' to 'remarks'
                    } else if (fieldName === 'before interview remarks') { // Handle 'before interview remarks'
                        candidateData['before interview remarks'] = targetRow[colIndex] || '';
                    }
                    else {
                        candidateData[fieldName] = targetRow[colIndex] || '';
                    }
                } else {
                    // Initialize fields even if column is missing, to ensure frontend structure
                    if (['Analytical', 'Communication & Behavioral', 'Resume Questions Score', 'Python', 'ML/DL/LLM'].includes(fieldName)) {
                        candidateData.scores[fieldName] = 0;
                    } else if (fieldName === 'first interview remarks') {
                        candidateData.remarks = '';
                    } else if (fieldName === 'before interview remarks') {
                        candidateData['before interview remarks'] = '';
                    }
                    else {
                        candidateData[fieldName] = '';
                    }
                }
            });

            // Ensure 'name' is directly accessible
            candidateData.name = candidateData.Name;
            delete candidateData.Name; // Remove the original 'Name' key if it's redundant

        }
        res.status(200).json(candidateData);
    } catch (err) { 
        console.error('Error fetching candidate scores from Google Sheet:', err.message);
        res.status(500).json({ message: 'Error fetching candidate scores from Google Sheet', error: err.message });
    }
}); 


// POST (UPSERT) scores for a specific candidate to the specified sheet
app.post('/api/sheets/scores', async (req, res) => {
    if (!authClient) {
        return res.status(503).json({ message: 'Google Sheets API not initialized. Authentication failed. Check backend console for details.' });
    }
    const { candidateName, scores, interview_questions, remarks, 'before interview remarks': beforeInterviewRemarks, sheetUrl, sheetName } = req.body; 
    const spreadsheetId = extractSpreadsheetIdFromUrl(sheetUrl);
    if (!spreadsheetId) {
        return res.status(400).json({ message: 'Invalid Google Sheet URL provided.' });
    }
    const sheets = google.sheets({ version: 'v4', auth: authClient });
    const SCORES_RANGE = `${sheetName}!A:ZZZ`;

    if (!candidateName || !scores || typeof scores !== 'object') {
        return res.status(400).json({ message: 'Invalid request body. Expected { candidateName, scores, interview_questions, remarks, sheetUrl, sheetName }.' });
    }

    try {
        const { originalHeaders, headerMap } = await getSheetHeaders(spreadsheetId, sheetName);
        
        // Define expected normalized headers for critical fields based on user's input
        const CRITICAL_NORMALIZED_HEADERS = [
            normalizeHeader('Name'), 
            normalizeHeader('Analytical'), 
            normalizeHeader('Communication & Behavioral'), 
            normalizeHeader('Resume Questions Score'), 
            normalizeHeader('Python'), 
            normalizeHeader('ML/DL/LLM'),
            normalizeHeader('interview_questions'), 
            normalizeHeader('before interview remarks'), 
            normalizeHeader('first interview remarks')
            // Removed 'Total Score' from critical headers here as it should be completely ignored
        ];
        
        // Check if all critical normalized headers exist in the actual sheet headers
        const missingCriticalHeaders = CRITICAL_NORMALIZED_HEADERS.filter(h => !headerMap.has(h));
        if (missingCriticalHeaders.length > 0) {
             console.error(`ERROR: Scores sheet is missing CRITICAL columns (normalized): ${missingCriticalHeaders.join(', ')}. Please ensure these columns exist in your sheet.`);
             return res.status(500).json({ message: `Scores sheet is improperly configured. Missing critical headers: ${missingCriticalHeaders.join(', ')}.` });
        }

        const candidateScoreRowIndex = await findRowIndexByName(spreadsheetId, sheetName, candidateName); 
        const isUpdate = candidateScoreRowIndex !== -1;
        
        let dataToWrite = [];

        if (isUpdate) {
            // Fetch the existing row data with FORMULAS to preserve ALL existing content
            // This is the key change: we fetch the entire row's formulas/values
            // and only overwrite the specific fields we manage.
            const existingRowResponse = await sheets.spreadsheets.values.get({
                spreadsheetId: spreadsheetId,
                range: `${sheetName}!A${candidateScoreRowIndex + 1}:${String.fromCharCode(65 + originalHeaders.length - 1)}${candidateScoreRowIndex + 1}`,
                valueRenderOption: 'FORMULA', // Crucial: get formulas for all cells
            });
            const existingRowData = existingRowResponse.data.values ? existingRowResponse.data.values[0] : [];

            // Initialize dataToWrite by copying all existing data (including formulas)
            dataToWrite = [...existingRowData]; 

            // Pad dataToWrite if the new row is longer than the fetched existing row
            // (e.g., if new columns were added to the sheet since last fetch)
            while (dataToWrite.length < originalHeaders.length) {
                dataToWrite.push('');
            }

        } else {
            // If it's a new row, initialize with empty strings for all headers.
            // The 'Total Score' column will be left as '', allowing the sheet's formula
            // (e.g., from the header row or a new row formula) to take effect.
            dataToWrite = new Array(originalHeaders.length).fill('');
        }

        // Update the 'Name' field
        const nameColIndex = headerMap.get(normalizeHeader('Name'));
        if (nameColIndex !== undefined) { 
            dataToWrite[nameColIndex] = candidateName; 
        }
        
        // Update the specific score categories from the incoming scores object
        const scoreCategoriesToUpdate = [
            'Analytical', 
            'Communication & Behavioral', 
            'Python', 
            'ML/DL/LLM',
            'Resume Questions Score' 
        ];
        
        scoreCategoriesToUpdate.forEach(displayCategory => {
            const normalizedCategory = normalizeHeader(displayCategory);
            const colIndex = headerMap.get(normalizedCategory);
            if (colIndex !== undefined) {
                // Ensure score is clamped between 0 and 10 and then converted to a number
                let scoreValue = parseFloat(scores[displayCategory]); 
                if (isNaN(scoreValue) || scoreValue < 0) scoreValue = 0;
                if (scoreValue > 10) scoreValue = 10; 
                
                dataToWrite[colIndex] = scoreValue; 
            } else {
                console.warn(`Score category column '${displayCategory}' not found in sheet for updating. Skipping.`);
            }
        });


        // Update 'interview_questions' field
        const interviewQuestionsColIndex = headerMap.get(normalizeHeader('interview_questions'));
        if (interviewQuestionsColIndex !== undefined && interview_questions !== undefined) {
            dataToWrite[interviewQuestionsColIndex] = interview_questions;
        }

        // Update 'before interview remarks' field
        const beforeRemarksColIndex = headerMap.get(normalizeHeader('before interview remarks')); 
        if (beforeRemarksColIndex !== undefined && beforeInterviewRemarks !== undefined) {
            dataToWrite[beforeRemarksColIndex] = beforeInterviewRemarks;
        }

        // Update 'first interview remarks' field
        const remarksColIndex = headerMap.get(normalizeHeader('first interview remarks')); 
        if (remarksColIndex !== undefined && remarks !== undefined) {
            dataToWrite[remarksColIndex] = remarks;
        }

        let updateResult;
        if (isUpdate) {
            // Update existing row
            updateResult = await sheets.spreadsheets.values.update({
                spreadsheetId: spreadsheetId,
                range: `${sheetName}!A${candidateScoreRowIndex + 1}`, 
                valueInputOption: 'USER_ENTERED', // USER_ENTERED allows formulas to be written as strings
                resource: { values: [dataToWrite] },
            });
        } else {
            // Append a new row if candidate doesn't exist (this case should now only happen if candidate is added manually in sheet)
            updateResult = await sheets.spreadsheets.values.append({
                spreadsheetId: spreadsheetId,
                range: `${sheetName}!A1`, 
                valueInputOption: 'USER_ENTERED',
                resource: { values: [dataToWrite] },
            });
        }
        await sleep(100); 
        
        res.status(200).json({ message: 'Scores updated in Google Sheet successfully!', updatedScores: scores });
    } catch (err) {
        console.error('Error updating scores in Google Sheet:', err.message);
        res.status(500).json({ message: 'Error updating scores in Google Sheet', error: err.message });
    }
});


// Start the server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
