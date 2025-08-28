// Database simulation using localStorage
class StudyBuddyDB {
    constructor() {
        this.users = JSON.parse(localStorage.getItem('studyBuddyUsers') || '[]');
        this.currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        this.savedContent = JSON.parse(localStorage.getItem('savedContent') || '[]');
    }
    
    saveUsers() {
        localStorage.setItem('studyBuddyUsers', JSON.stringify(this.users));
    }
    
    saveCurrentUser() {
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
    }
    
    saveSavedContent() {
        localStorage.setItem('savedContent', JSON.stringify(this.savedContent));
    }
    
    register(name, email, password) { // Password received but not stored for security
        if (this.users.find(u => u.email === email)) {
            throw new Error('User already exists');
        }
        
        const user = {
            id: Date.now(),
            name,
            email,
            // IMPORTANT: Storing passwords in plain text is a major security risk.
            // In a real app, the password would be hashed and stored on a secure server.
            // For this client-side demo, we are not storing the password at all.
            createdAt: new Date().toISOString()
        };
        
        this.users.push(user);
        this.saveUsers();
        return user;
    }
    
    login(email, password) {
        // IMPORTANT: This login is for demonstration purposes only.
        // It does NOT securely check the password. A real app would verify credentials on a backend server.
        const user = this.users.find(u => u.email === email);
        if (!user) {
            throw new Error('Invalid credentials');
        }
        
        this.currentUser = user;
        this.saveCurrentUser();
        return user;
    }
    
    logout() {
        this.currentUser = null;
        localStorage.removeItem('currentUser');
    }
    
    saveContent(type, title, content, metadata = {}) {
        const item = {
            id: Date.now(),
            userId: this.currentUser.id,
            type,
            title,
            content,
            metadata,
            createdAt: new Date().toISOString()
        };
        
        this.savedContent.push(item);
        this.saveSavedContent();
        return item;
    }
    
    getUserContent() {
        if (!this.currentUser) return [];
        return this.savedContent.filter(item => item.userId === this.currentUser.id);
    }
    
    deleteContent(id) {
        this.savedContent = this.savedContent.filter(item => item.id !== id);
        this.saveSavedContent();
    }
}

// Initialize database
const db = new StudyBuddyDB();

// Global variables
let currentFlashcards = [];
let currentFlashcardIndex = 0;
let currentQuiz = [];
let currentQuestionIndex = 0;
let quizAnswers = [];
let quizAnsweredStates = []; // Tracks if a question has been answered
let isFlashcardFlipped = false;

// Sample AI content generation
const aiContentGenerator = {
    generateSummary: (topic, material, level) => {
        const summaries = {
            basic: `This is a basic summary about ${topic}. The main points are explained in simple terms that are easy to understand. Key concepts are broken down into digestible pieces.`,
            intermediate: `This comprehensive summary covers ${topic} with detailed explanations. It includes important concepts, examples, and connections between different ideas. The content is structured to build understanding progressively.`,
            advanced: `This advanced summary provides in-depth analysis of ${topic}. It explores complex relationships, theoretical frameworks, and practical applications. Critical thinking and analytical perspectives are emphasized throughout.`
        };
        
        return material ? 
            `AI-Generated Summary of your material:\n\n${summaries[level]}\n\nBased on your provided content, the key takeaways include the main concepts and their practical applications.` :
            `AI-Generated Summary for ${topic}:\n\n${summaries[level]}\n\nThis summary was generated from our knowledge base about ${topic}.`;
    },
    
    generateFlashcards: (topic, material) => {
        const sampleCards = [
            { front: `What is ${topic}?`, back: `${topic} is a fundamental concept that involves key principles and applications.` },
            { front: `Key characteristics of ${topic}`, back: `Main features include important properties and distinguishing factors.` },
            { front: `Applications of ${topic}`, back: `${topic} is used in various fields and has practical implications.` },
            { front: `Why is ${topic} important?`, back: `${topic} plays a crucial role in understanding broader concepts.` },
            { front: `Common misconceptions about ${topic}`, back: `People often misunderstand certain aspects, but the reality is different.` }
        ];
        
        return sampleCards.map(card => ({
            front: card.front,
            back: material ? `${card.back} (Based on your material)` : card.back
        }));
    },
    
    generateQuiz: (topic, material) => {
        return [
            { question: `What is the main concept behind ${topic}?`, options: [`Primary definition`, `Secondary aspect`, `Related concept`, `Unrelated topic`], correct: 0 },
            { question: `Which of the following is a key feature of ${topic}?`, options: [`Feature A`, `Feature B`, `Feature C`, `All of the above`], correct: 3 },
            { question: `How is ${topic} commonly applied?`, options: [`Application 1`, `Application 2`, `Application 3`, `Both A and B`], correct: 3 },
            { question: `What makes ${topic} important in its field?`, options: [`Reason 1`, `Reason 2`, `Reason 3`, `All reasons`], correct: 3 },
            { question: `Which statement about ${topic} is most accurate?`, options: [`Statement A`, `Statement B`, `Statement C`, `Statement D`], correct: 1 }
        ];
    }
};

// --- UI & Page Navigation Functions ---

function checkAuth() {
    if (db.currentUser) {
        showDashboard();
    } else {
        showPage('loginPage');
    }
}

function showPage(pageId) {
    ['loginPage', 'registerPage', 'dashboard'].forEach(id => {
        document.getElementById(id).classList.add('hidden');
    });
    document.getElementById(pageId).classList.remove('hidden');
}

function showDashboard() {
    showPage('dashboard');
    if (db.currentUser) {
        document.getElementById('userName').textContent = db.currentUser.name;
    }
    showDashboardView('dashboardHome');
}

function showDashboardView(viewId) {
    ['dashboardHome', 'savedContent'].forEach(id => {
        document.getElementById(id).classList.add('hidden');
    });
    document.getElementById(viewId).classList.remove('hidden');

    // Update active sidebar item
    document.querySelectorAll('.sidebar-item').forEach(item => item.classList.remove('active'));
    const activeNav = { dashboardHome: 'navDashboard', savedContent: 'navSaved' }[viewId];
    if (activeNav) document.getElementById(activeNav).classList.add('active');
    
    if(viewId === 'savedContent') {
        loadSavedContent();
    }
}

function loadSavedContent() {
    const content = db.getUserContent();
    const container = document.getElementById('savedContentList');
    
    if (content.length === 0) {
        container.innerHTML = `
            <div class="glass-effect rounded-lg p-6 text-center">
                <p class="text-slate-400">No saved content yet. Create some summaries, flashcards, or quizzes to see them here!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = content.map(item => `
        <div class="glass-effect rounded-lg p-4 flex items-center justify-between">
            <div>
                <h3 class="text-white font-semibold">${item.title}</h3>
                <p class="text-slate-400 text-sm">${item.type} • ${new Date(item.createdAt).toLocaleDateString()}</p>
            </div>
            <button data-id="${item.id}" class="delete-content-btn bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm transition-colors">
                Delete
            </button>
        </div>
    `).join('');
}

function deleteContent(id) {
    showConfirm('Are you sure you want to delete this content?', () => {
        db.deleteContent(id);
        loadSavedContent();
        showNotification('Content deleted successfully.');
    });
}

// --- Modal & Notification Functions ---

function openModal(modalId) { document.getElementById(modalId).classList.add('show'); }
function closeModal(modalId) { document.getElementById(modalId).classList.remove('show'); }

function showNotification(message) {
    document.getElementById('notificationMessage').textContent = message;
    openModal('notificationModal');
}

function showConfirm(message, onConfirm) {
    document.getElementById('confirmMessage').textContent = message;
    openModal('confirmModal');
    
    const yesBtn = document.getElementById('confirmYes');
    const noBtn = document.getElementById('confirmNo');

    const handleYes = () => {
        onConfirm();
        closeModal('confirmModal');
        cleanup();
    };

    const handleNo = () => {
        closeModal('confirmModal');
        cleanup();
    };
    
    function cleanup() {
        yesBtn.removeEventListener('click', handleYes);
        noBtn.removeEventListener('click', handleNo);
    }

    yesBtn.addEventListener('click', handleYes);
    noBtn.addEventListener('click', handleNo);
}

// --- Feature-Specific Functions (Summary, Flashcard, Quiz) ---

function generateSummary() {
    const topic = document.getElementById('summaryTopic').value.trim();
    const material = document.getElementById('summaryInput').value.trim();
    const level = document.getElementById('summaryLevel').value;
    
    if (!topic && !material) {
        showNotification('Please enter a topic or provide study material.');
        return;
    }
    
    const output = document.getElementById('summaryOutput');
    output.innerHTML = '<div class="typing-animation text-blue-400">Generating summary...</div>';
    
    setTimeout(() => {
        const summary = aiContentGenerator.generateSummary(topic || 'your material', material, level);
        output.innerHTML = `<div class="prose prose-invert max-w-none">${summary.replace(/\n/g, '<br>')}</div>`;
        document.getElementById('saveSummary').classList.remove('hidden');
    }, 1500);
}

function saveSummary() {
    const topic = document.getElementById('summaryTopic').value.trim() || 'Summary';
    const content = document.getElementById('summaryOutput').innerHTML;
    
    db.saveContent('Summary', topic, content);
    showNotification('Summary saved successfully!');
}

function generateFlashcards() {
    const topic = document.getElementById('flashcardTopic').value.trim();
    const material = document.getElementById('flashcardInput').value.trim();
    
    if (!topic && !material) {
        showNotification('Please enter a topic or provide study material.');
        return;
    }
    
    document.getElementById('flashcardPlaceholder').innerHTML = '<div class="typing-animation text-green-400 flex items-center justify-center h-full">Generating flashcards...</div>';
    
    setTimeout(() => {
        currentFlashcards = aiContentGenerator.generateFlashcards(topic || 'your material', material);
        currentFlashcardIndex = 0;
        isFlashcardFlipped = false;
        
        document.getElementById('flashcardPlaceholder').classList.add('hidden');
        document.getElementById('flashcardContainer').classList.remove('hidden');
        updateFlashcard();
    }, 1500);
}

function updateFlashcard() {
    if (currentFlashcards.length === 0) return;
    
    const card = currentFlashcards[currentFlashcardIndex];
    document.getElementById('flashcardFront').textContent = card.front;
    document.getElementById('flashcardBack').textContent = card.back;
    document.getElementById('flashcardCounter').textContent = `Card ${currentFlashcardIndex + 1} of ${currentFlashcards.length}`;
    
    document.querySelector('#flashcardModal .flip-card').classList.remove('flipped');
    isFlashcardFlipped = false;
    
    document.getElementById('prevFlashcard').disabled = currentFlashcardIndex === 0;
    document.getElementById('nextFlashcard').disabled = currentFlashcardIndex === currentFlashcards.length - 1;
}

function saveFlashcards() {
    const topic = document.getElementById('flashcardTopic').value.trim() || 'Flashcards';
    db.saveContent('Flashcards', topic, currentFlashcards);
    showNotification('Flashcards saved successfully!');
}

function generateQuiz() {
    const topic = document.getElementById('quizTopic').value.trim();
    const material = document.getElementById('quizInput').value.trim();
    
    if (!topic && !material) {
        showNotification('Please enter a topic or provide study material.');
        return;
    }
    
    document.getElementById('quizPlaceholder').innerHTML = '<div class="typing-animation text-purple-400 flex items-center justify-center h-full">Generating quiz...</div>';
    
    setTimeout(() => {
        currentQuiz = aiContentGenerator.generateQuiz(topic || 'your material', material);
        currentQuestionIndex = 0;
        quizAnswers = new Array(currentQuiz.length).fill(null);
        quizAnsweredStates = new Array(currentQuiz.length).fill(false);
        
        document.getElementById('quizPlaceholder').classList.add('hidden');
        document.getElementById('quizContainer').classList.remove('hidden');
        updateQuizQuestion();
    }, 1500);
}

function updateQuizQuestion() {
    if (currentQuiz.length === 0) return;
    
    const question = currentQuiz[currentQuestionIndex];
    document.getElementById('questionNumber').textContent = currentQuestionIndex + 1;
    document.getElementById('totalQuestions').textContent = currentQuiz.length;
    document.getElementById('questionText').textContent = question.question;
    
    const optionsContainer = document.getElementById('quizOptions');
    optionsContainer.innerHTML = '';
    
    question.options.forEach((option, index) => {
        const isAnswered = quizAnsweredStates[currentQuestionIndex];
        const optionDiv = document.createElement('div');
        optionDiv.className = 'quiz-option flex items-center p-3 bg-slate-700 border border-slate-600 rounded-lg hover:bg-slate-600 cursor-pointer transition-colors';
        if(isAnswered) optionDiv.classList.add('disabled');

        optionDiv.innerHTML = `
            <input type="radio" name="quizOption" value="${index}" id="quizOption${index}" class="mr-3 pointer-events-none" ${quizAnswers[currentQuestionIndex] === index ? 'checked' : ''} ${isAnswered ? 'disabled' : ''}>
            <label for="quizOption${index}" class="cursor-pointer flex-1 text-white">${option}</label>
        `;
        
        if (!isAnswered) {
            optionDiv.addEventListener('click', () => handleQuizAnswer(index));
        }
        optionsContainer.appendChild(optionDiv);
    });
    
    if (quizAnsweredStates[currentQuestionIndex]) {
        showQuizFeedback();
    }

    document.getElementById('prevQuestion').disabled = currentQuestionIndex === 0;
    document.getElementById('nextQuestion').disabled = currentQuestionIndex === currentQuiz.length - 1;
    
    updateQuizScore();
}

function handleQuizAnswer(selectedIndex) {
    if (quizAnsweredStates[currentQuestionIndex]) return; // Already answered

    quizAnswers[currentQuestionIndex] = selectedIndex;
    quizAnsweredStates[currentQuestionIndex] = true;
    
    document.getElementById(`quizOption${selectedIndex}`).checked = true;
    
    showQuizFeedback();
    updateQuizScore();
}

function showQuizFeedback() {
    const question = currentQuiz[currentQuestionIndex];
    const selectedAnswer = quizAnswers[currentQuestionIndex];
    const options = document.querySelectorAll('.quiz-option');

    options.forEach((opt, index) => {
        opt.classList.add('disabled');
        if (index === question.correct) {
            opt.classList.add('correct');
        } else if (index === selectedAnswer) {
            opt.classList.add('incorrect');
        }
    });
}

function updateQuizScore() {
    let correctCount = 0;
    quizAnswers.forEach((answer, index) => {
        if (answer !== null && answer === currentQuiz[index].correct) {
            correctCount++;
        }
    });
    const answeredCount = quizAnswers.filter(a => a !== null).length;
    document.getElementById('quizScore').textContent = `Score: ${correctCount}/${currentQuiz.length} (${answeredCount} answered)`;
}

function saveQuiz() {
    const topic = document.getElementById('quizTopic').value.trim() || 'Quiz';
    let correct = 0;
    
    quizAnswers.forEach((answer, index) => {
        if (answer === currentQuiz[index].correct) correct++;
    });
    
    const score = Math.round((correct / currentQuiz.length) * 100);
    const quizData = { questions: currentQuiz, answers: quizAnswers, score: score };
    
    db.saveContent('Quiz', `${topic} (Score: ${score}%)`, quizData);
    showNotification(`Quiz saved! Your score: ${score}%`);
}

// --- Event Listeners Setup ---

document.addEventListener('DOMContentLoaded', () => {
    // Auth & Page Navigation
    document.getElementById('showRegister').addEventListener('click', () => showPage('registerPage'));
    document.getElementById('showLogin').addEventListener('click', () => showPage('loginPage'));
    document.getElementById('logoutBtn').addEventListener('click', () => { db.logout(); showPage('loginPage'); });

    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        try {
            db.login(email, password);
            showDashboard();
        } catch (error) {
            document.getElementById('loginError').textContent = error.message;
            document.getElementById('loginError').classList.remove('hidden');
        }
    });

    document.getElementById('registerForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('registerName').value;
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        try {
            db.register(name, email, password);
            db.login(email, password);
            showDashboard();
        } catch (error) {
            document.getElementById('registerError').textContent = error.message;
            document.getElementById('registerError').classList.remove('hidden');
        }
    });

    document.getElementById('demoLogin').addEventListener('click', () => {
        const demoEmail = 'demo@studybuddy.com';
        if (!db.users.find(u => u.email === demoEmail)) {
            db.register('Demo User', demoEmail, 'demo123');
        }
        db.login(demoEmail, 'demo123');
        showDashboard();
    });

    // Dashboard Navigation
    document.getElementById('navDashboard').addEventListener('click', () => showDashboardView('dashboardHome'));
    document.getElementById('navSaved').addEventListener('click', () => showDashboardView('savedContent'));
    document.getElementById('navSummary').addEventListener('click', () => openModal('summaryModal'));
    document.getElementById('navFlashcards').addEventListener('click', () => openModal('flashcardModal'));
    document.getElementById('navQuiz').addEventListener('click', () => openModal('quizModal'));

    // Dashboard Cards
    document.getElementById('cardSummary').addEventListener('click', () => openModal('summaryModal'));
    document.getElementById('cardFlashcards').addEventListener('click', () => openModal('flashcardModal'));
    document.getElementById('cardQuiz').addEventListener('click', () => openModal('quizModal'));

    // Modal Close Buttons
    document.querySelectorAll('.close-modal-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) closeModal(modal.id);
        });
    });
    
    // Notification/Confirm Modal Buttons
    document.getElementById('notificationOk').addEventListener('click', () => closeModal('notificationModal'));
    // Confirm buttons are handled dynamically

    // Summary Events
    document.getElementById('generateSummary').addEventListener('click', generateSummary);
    document.getElementById('saveSummary').addEventListener('click', saveSummary);

    // Flashcard Events
    document.getElementById('generateFlashcards').addEventListener('click', generateFlashcards);
    document.getElementById('flipCard').addEventListener('click', () => {
        document.getElementById('flipCard').classList.toggle('flipped');
    });
    document.getElementById('prevFlashcard').addEventListener('click', () => {
        if (currentFlashcardIndex > 0) { currentFlashcardIndex--; updateFlashcard(); }
    });
    document.getElementById('nextFlashcard').addEventListener('click', () => {
        if (currentFlashcardIndex < currentFlashcards.length - 1) { currentFlashcardIndex++; updateFlashcard(); }
    });
    document.getElementById('saveFlashcards').addEventListener('click', saveFlashcards);

    // Quiz Events
    document.getElementById('generateQuiz').addEventListener('click', generateQuiz);
    document.getElementById('prevQuestion').addEventListener('click', () => {
        if (currentQuestionIndex > 0) { currentQuestionIndex--; updateQuizQuestion(); }
    });
    document.getElementById('nextQuestion').addEventListener('click', () => {
        if (currentQuestionIndex < currentQuiz.length - 1) { currentQuestionIndex++; updateQuizQuestion(); }
    });
    document.getElementById('saveQuiz').addEventListener('click', saveQuiz);

    // Event Delegation for dynamic content
    document.getElementById('savedContentList').addEventListener('click', (e) => {
        if (e.target.classList.contains('delete-content-btn')) {
            const contentId = parseInt(e.target.dataset.id, 10);
            deleteContent(contentId);
        }
    });

    // Initial app start
    checkAuth();
});