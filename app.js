// Jarvis AI Assistant JavaScript

class JarvisAssistant {
    constructor() {
        this.isListening = false;
        this.isContinuousListening = false;
        this.isMuted = false;
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.currentVoice = null;
        this.commandHistory = [];
        this.activeTasks = new Set();
        this.customCommands = JSON.parse(localStorage.getItem('jarvis-custom-commands') || '[]');
        
        // Settings
        this.settings = {
            voiceSpeed: 1.0,
            voicePitch: 1.0,
            volume: 0.8,
            language: 'en-US',
            continuousListening: false,
            wakeWordEnabled: true,
            visualEffects: true
        };

        // Command data
        this.commands = {
            "system": [
                {"trigger": ["time", "what time"], "action": "getCurrentTime", "description": "Get current time"},
                {"trigger": ["date", "what date"], "action": "getCurrentDate", "description": "Get current date"},
                {"trigger": ["weather"], "action": "getWeather", "description": "Get weather information"},
                {"trigger": ["system info", "computer info"], "action": "getSystemInfo", "description": "Get system information"}
            ],
            "web": [
                {"trigger": ["open google", "search google"], "action": "openGoogle", "description": "Open Google"},
                {"trigger": ["open youtube"], "action": "openYouTube", "description": "Open YouTube"},
                {"trigger": ["search for"], "action": "webSearch", "description": "Search the web"},
                {"trigger": ["open website"], "action": "openWebsite", "description": "Open specific website"}
            ],
            "files": [
                {"trigger": ["create file", "new file"], "action": "createFile", "description": "Create a new file"},
                {"trigger": ["list files", "show files"], "action": "listFiles", "description": "List files in directory"},
                {"trigger": ["open folder"], "action": "openFolder", "description": "Open file explorer"}
            ],
            "utilities": [
                {"trigger": ["calculate", "math"], "action": "calculate", "description": "Perform calculations"},
                {"trigger": ["convert"], "action": "convert", "description": "Convert units"},
                {"trigger": ["reminder", "remind me"], "action": "setReminder", "description": "Set a reminder"},
                {"trigger": ["note", "take note"], "action": "takeNote", "description": "Take a note"}
            ],
            "control": [
                {"trigger": ["volume up"], "action": "volumeUp", "description": "Increase volume"},
                {"trigger": ["volume down"], "action": "volumeDown", "description": "Decrease volume"},
                {"trigger": ["mute"], "action": "mute", "description": "Mute audio"},
                {"trigger": ["screenshot"], "action": "takeScreenshot", "description": "Take screenshot"}
            ]
        };

        this.responses = {
            "greeting": ["Hello! I'm Jarvis, your AI assistant. How can I help you today?", "Good to see you! What would you like me to do?", "Jarvis at your service. What's on your mind?"],
            "listening": ["I'm listening...", "Go ahead, I'm all ears", "Speak your command"],
            "processing": ["Processing your request...", "Let me handle that for you", "Working on it..."],
            "success": ["Task completed successfully", "Done!", "All set!"],
            "error": ["I'm sorry, I couldn't complete that task", "Something went wrong", "Let me try a different approach"]
        };

        this.wakeWords = ["jarvis", "hey jarvis", "ok jarvis", "computer"];

        this.init();
    }

    init() {
        this.setupSpeechRecognition();
        this.setupEventListeners();
        this.setupVoices();
        this.loadSettings();
        this.updateUI();
        this.speak(this.getRandomResponse("greeting"));
        this.addToHistory("System initialized", "System");
    }

    setupSpeechRecognition() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            
            this.recognition.continuous = true;
            this.recognition.interimResults = true;
            this.recognition.lang = this.settings.language;
            
            this.recognition.onstart = () => {
                this.isListening = true;
                this.updateListeningStatus();
                this.showAudioVisualizer();
            };
            
            this.recognition.onresult = (event) => {
                let finalTranscript = '';
                let interimTranscript = '';
                
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        finalTranscript += transcript;
                    } else {
                        interimTranscript += transcript;
                    }
                }
                
                if (finalTranscript) {
                    this.processCommand(finalTranscript.trim());
                    const confidence = event.results[event.results.length - 1][0].confidence || 0.85;
                    this.updateConfidence(confidence);
                }
            };
            
            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                this.handleRecognitionError(event.error);
            };
            
            this.recognition.onend = () => {
                this.isListening = false;
                this.updateListeningStatus();
                this.hideAudioVisualizer();
                
                if (this.isContinuousListening && !this.recognition.aborted) {
                    setTimeout(() => this.startListening(), 1000);
                }
            };
        } else {
            console.warn('Speech recognition not supported');
            this.showMessage("Speech recognition is not supported in your browser. You can still use text commands.", "warning");
        }
    }

    setupVoices() {
        const setVoices = () => {
            const voices = this.synthesis.getVoices();
            this.currentVoice = voices.find(voice => voice.lang.startsWith('en')) || voices[0];
        };
        
        setVoices();
        this.synthesis.onvoiceschanged = setVoices;
    }

    setupEventListeners() {
        // Navigation - Fixed to properly handle panel switching
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const panel = e.currentTarget.getAttribute('data-panel');
                this.switchPanel(panel);
            });
        });

        // Control buttons
        document.getElementById('listenBtn').addEventListener('click', () => this.toggleListening());
        document.getElementById('stopBtn').addEventListener('click', () => this.stopListening());
        document.getElementById('muteBtn').addEventListener('click', () => this.toggleMute());

        // Voice circle click
        document.getElementById('voiceCircle').addEventListener('click', () => this.toggleListening());

        // Settings - Fixed event listeners
        document.getElementById('voiceSpeed').addEventListener('input', (e) => {
            this.settings.voiceSpeed = parseFloat(e.target.value);
            e.target.nextElementSibling.textContent = `${e.target.value}x`;
            this.saveSettings();
        });

        document.getElementById('voicePitch').addEventListener('input', (e) => {
            this.settings.voicePitch = parseFloat(e.target.value);
            e.target.nextElementSibling.textContent = e.target.value;
            this.saveSettings();
        });

        document.getElementById('volumeControl').addEventListener('input', (e) => {
            this.settings.volume = parseFloat(e.target.value);
            e.target.nextElementSibling.textContent = `${Math.round(e.target.value * 100)}%`;
            this.saveSettings();
        });

        document.getElementById('continuousListening').addEventListener('change', (e) => {
            this.settings.continuousListening = e.target.checked;
            this.isContinuousListening = e.target.checked;
            this.saveSettings();
        });

        document.getElementById('wakeWordEnabled').addEventListener('change', (e) => {
            this.settings.wakeWordEnabled = e.target.checked;
            this.saveSettings();
        });

        document.getElementById('visualEffects').addEventListener('change', (e) => {
            this.settings.visualEffects = e.target.checked;
            this.saveSettings();
        });

        // Clear history
        document.getElementById('clearHistory').addEventListener('click', () => this.clearHistory());

        // Suggestion chips
        document.querySelectorAll('.suggestion-chip').forEach(chip => {
            chip.addEventListener('click', (e) => {
                const command = e.target.textContent.replace(/[""]/g, '');
                this.processCommand(command);
            });
        });

        // Modal handling
        document.getElementById('closeModal').addEventListener('click', () => this.hideModal());
        document.getElementById('cancelCustomCommand').addEventListener('click', () => this.hideModal());
        document.getElementById('saveCustomCommand').addEventListener('click', () => this.saveCustomCommand());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === ' ' && e.ctrlKey) {
                e.preventDefault();
                this.toggleListening();
            }
            if (e.key === 'Escape' && this.isListening) {
                this.stopListening();
            }
        });
    }

    switchPanel(panelName) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.panel === panelName);
        });

        // Hide all panels first
        document.querySelectorAll('.panel-content').forEach(panel => {
            panel.classList.add('hidden');
        });

        // Show/hide central interface based on panel
        const centralInterface = document.querySelector('.central-interface');
        
        if (panelName === 'main') {
            // Show main voice control interface
            centralInterface.style.display = 'flex';
        } else {
            // Hide main interface and show selected panel
            centralInterface.style.display = 'none';
            const targetPanel = document.getElementById(`${panelName}Panel`);
            if (targetPanel) {
                targetPanel.classList.remove('hidden');
                targetPanel.style.display = 'block';
            }
        }
    }

    toggleListening() {
        if (this.isListening) {
            this.stopListening();
        } else {
            this.startListening();
        }
    }

    startListening() {
        if (!this.recognition) {
            this.showMessage("Speech recognition not available", "error");
            return;
        }

        try {
            this.recognition.start();
            this.speak(this.getRandomResponse("listening"));
            this.updateResponseText("Listening for your command...");
            
            // Update button states
            document.getElementById('listenBtn').disabled = true;
            document.getElementById('stopBtn').disabled = false;
            
            // Add listening class to voice circle
            document.getElementById('voiceCircle').classList.add('listening');
            
        } catch (error) {
            console.error('Error starting recognition:', error);
            this.handleRecognitionError(error.message);
        }
    }

    stopListening() {
        if (this.recognition && this.isListening) {
            this.recognition.abort();
            this.isListening = false;
            this.updateListeningStatus();
            this.hideAudioVisualizer();
            
            // Update button states
            document.getElementById('listenBtn').disabled = false;
            document.getElementById('stopBtn').disabled = true;
            
            // Remove listening class
            document.getElementById('voiceCircle').classList.remove('listening');
            
            this.updateResponseText("Stopped listening.");
        }
    }

    processCommand(command) {
        const lowerCommand = command.toLowerCase();
        this.addToHistory(command, "User");
        this.updateResponseText(this.getRandomResponse("processing"));
        this.showLoadingIndicator();

        // Check for wake words first
        if (this.settings.wakeWordEnabled && this.wakeWords.some(wake => lowerCommand.includes(wake))) {
            const commandAfterWake = lowerCommand.split(/jarvis|hey jarvis|ok jarvis|computer/)[1]?.trim();
            if (commandAfterWake) {
                setTimeout(() => this.executeCommand(commandAfterWake), 1000);
                return;
            } else {
                this.hideLoadingIndicator();
                this.speak("Yes, how can I help you?");
                this.updateResponseText("Yes, how can I help you?");
                return;
            }
        }

        setTimeout(() => this.executeCommand(lowerCommand), 1000);
    }

    executeCommand(command) {
        this.hideLoadingIndicator();
        
        // Find matching command
        const matchedCommand = this.findMatchingCommand(command);
        
        if (matchedCommand) {
            this.runCommand(matchedCommand.action, command, matchedCommand.category);
        } else {
            // Try to handle as a general query
            this.handleGeneralQuery(command);
        }
        
        // Fixed confidence display - convert to percentage properly
        this.updateConfidence(0.85); // 85% confidence
    }

    findMatchingCommand(command) {
        for (const [category, commandList] of Object.entries(this.commands)) {
            for (const cmd of commandList) {
                for (const trigger of cmd.trigger) {
                    if (command.includes(trigger)) {
                        return { ...cmd, category };
                    }
                }
            }
        }
        return null;
    }

    runCommand(action, fullCommand, category) {
        this.addTaskToCenter(action, category);
        
        switch (action) {
            case 'getCurrentTime':
                this.getCurrentTime();
                break;
            case 'getCurrentDate':
                this.getCurrentDate();
                break;
            case 'getWeather':
                this.getWeather();
                break;
            case 'getSystemInfo':
                this.getSystemInfo();
                break;
            case 'openGoogle':
                this.openGoogle();
                break;
            case 'openYouTube':
                this.openYouTube();
                break;
            case 'webSearch':
                this.webSearch(fullCommand);
                break;
            case 'openWebsite':
                this.openWebsite(fullCommand);
                break;
            case 'createFile':
                this.createFile(fullCommand);
                break;
            case 'listFiles':
                this.listFiles();
                break;
            case 'openFolder':
                this.openFolder();
                break;
            case 'calculate':
                this.calculate(fullCommand);
                break;
            case 'convert':
                this.convert(fullCommand);
                break;
            case 'setReminder':
                this.setReminder(fullCommand);
                break;
            case 'takeNote':
                this.takeNote(fullCommand);
                break;
            case 'volumeUp':
                this.volumeUp();
                break;
            case 'volumeDown':
                this.volumeDown();
                break;
            case 'mute':
                this.mute();
                break;
            case 'takeScreenshot':
                this.takeScreenshot();
                break;
            default:
                this.handleUnknownCommand(fullCommand);
        }
    }

    // Command implementations
    getCurrentTime() {
        const now = new Date();
        const timeString = now.toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        });
        const response = `The current time is ${timeString}`;
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    getCurrentDate() {
        const now = new Date();
        const dateString = now.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        const response = `Today is ${dateString}`;
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    getWeather() {
        // Simulated weather response
        const weather = {
            location: "Your Location",
            temperature: "72°F",
            condition: "Partly Cloudy",
            humidity: "65%"
        };
        const response = `The weather in ${weather.location} is ${weather.temperature} and ${weather.condition} with ${weather.humidity} humidity`;
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    getSystemInfo() {
        const info = {
            browser: navigator.userAgent.split(' ').pop(),
            platform: navigator.platform,
            language: navigator.language,
            onlineStatus: navigator.onLine ? "Online" : "Offline"
        };
        const response = `System Info: Running on ${info.platform}, using ${info.browser}, language set to ${info.language}, status: ${info.onlineStatus}`;
        this.speak("Here's your system information");
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    openGoogle() {
        window.open('https://www.google.com', '_blank');
        const response = "Opening Google in a new tab";
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    openYouTube() {
        window.open('https://www.youtube.com', '_blank');
        const response = "Opening YouTube in a new tab";
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    webSearch(command) {
        const query = command.replace(/search for|search/gi, '').trim();
        if (query) {
            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
            window.open(searchUrl, '_blank');
            const response = `Searching for "${query}"`;
            this.speak(response);
            this.updateResponseText(response);
            this.addToHistory(response, "Jarvis");
        } else {
            this.speak("What would you like me to search for?");
            this.updateResponseText("Please specify what you'd like to search for.");
        }
    }

    openWebsite(command) {
        const urlMatch = command.match(/open\s+(.+)/i);
        if (urlMatch) {
            let url = urlMatch[1].trim();
            if (!url.startsWith('http')) {
                url = 'https://' + url;
            }
            window.open(url, '_blank');
            const response = `Opening ${url}`;
            this.speak(response);
            this.updateResponseText(response);
            this.addToHistory(response, "Jarvis");
        }
    }

    createFile(command) {
        // Simulate file creation
        const fileName = command.replace(/create file|new file/gi, '').trim() || 'newfile.txt';
        const response = `File "${fileName}" created successfully`;
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    listFiles() {
        // Simulate file listing
        const files = ['document.pdf', 'image.jpg', 'script.js', 'notes.txt', 'presentation.pptx'];
        const response = `Found ${files.length} files: ${files.join(', ')}`;
        this.speak(`Found ${files.length} files in the current directory`);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    openFolder() {
        const response = "File explorer opened";
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    calculate(command) {
        const mathExpression = command.replace(/calculate|math/gi, '').trim();
        try {
            // Simple math evaluation (safe for basic operations)
            const result = this.evaluateBasicMath(mathExpression);
            const response = `The result is ${result}`;
            this.speak(response);
            this.updateResponseText(`${mathExpression} = ${result}`);
            this.addToHistory(response, "Jarvis");
        } catch (error) {
            const response = "I couldn't calculate that expression";
            this.speak(response);
            this.updateResponseText(response);
        }
    }

    evaluateBasicMath(expression) {
        // Basic math parser for simple operations
        const cleaned = expression.replace(/[^0-9+\-*/().\s]/g, '');
        if (cleaned.match(/^[0-9+\-*/().\s]+$/)) {
            return Function('"use strict"; return (' + cleaned + ')')();
        }
        throw new Error('Invalid expression');
    }

    convert(command) {
        // Simulate unit conversion
        const response = "Unit conversion feature is not yet implemented";
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    setReminder(command) {
        const reminderText = command.replace(/reminder|remind me/gi, '').trim();
        const response = `Reminder set: ${reminderText}`;
        this.speak("Reminder has been set");
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    takeNote(command) {
        const noteText = command.replace(/note|take note/gi, '').trim();
        const response = `Note saved: ${noteText}`;
        this.speak("Note has been saved");
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    volumeUp() {
        this.settings.volume = Math.min(1, this.settings.volume + 0.1);
        document.getElementById('volumeControl').value = this.settings.volume;
        document.querySelector('#volumeControl + .setting-value').textContent = `${Math.round(this.settings.volume * 100)}%`;
        const response = `Volume increased to ${Math.round(this.settings.volume * 100)}%`;
        this.speak("Volume increased");
        this.updateResponseText(response);
        this.saveSettings();
    }

    volumeDown() {
        this.settings.volume = Math.max(0, this.settings.volume - 0.1);
        document.getElementById('volumeControl').value = this.settings.volume;
        document.querySelector('#volumeControl + .setting-value').textContent = `${Math.round(this.settings.volume * 100)}%`;
        const response = `Volume decreased to ${Math.round(this.settings.volume * 100)}%`;
        this.speak("Volume decreased");
        this.updateResponseText(response);
        this.saveSettings();
    }

    mute() {
        this.toggleMute();
    }

    takeScreenshot() {
        const response = "Screenshot functionality is not available in web browsers for security reasons";
        this.speak("I cannot take screenshots from a web browser");
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    handleGeneralQuery(command) {
        const responses = [
            "I'm not sure how to handle that command yet. Try asking me about time, weather, or opening websites.",
            "That's an interesting request. I'm still learning new commands. Try something like 'what time is it' or 'open Google'.",
            "I don't recognize that command. You can ask me to calculate, search the web, or get system information."
        ];
        const response = responses[Math.floor(Math.random() * responses.length)];
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    handleUnknownCommand(command) {
        const response = "I don't understand that command. Try asking me something else.";
        this.speak(response);
        this.updateResponseText(response);
        this.addToHistory(response, "Jarvis");
    }

    // UI Management
    updateResponseText(text) {
        document.getElementById('responseText').textContent = text;
    }

    updateListeningStatus() {
        const status = this.isListening ? 'Listening' : 'Inactive';
        const statusElement = document.getElementById('listeningStatus');
        statusElement.textContent = status;
        statusElement.classList.add('changed');
        setTimeout(() => statusElement.classList.remove('changed'), 500);
    }

    updateConfidence(confidence) {
        // Fixed: Ensure confidence is displayed as percentage (0-100%)
        const percent = Math.round(Math.min(100, Math.max(0, confidence * 100)));
        document.getElementById('confidenceFill').style.width = `${percent}%`;
        document.getElementById('confidenceValue').textContent = `${percent}%`;
    }

    showAudioVisualizer() {
        if (this.settings.visualEffects) {
            document.getElementById('audioVisualizer').classList.add('active');
        }
    }

    hideAudioVisualizer() {
        document.getElementById('audioVisualizer').classList.remove('active');
    }

    showLoadingIndicator() {
        document.getElementById('loadingIndicator').classList.remove('hidden');
    }

    hideLoadingIndicator() {
        document.getElementById('loadingIndicator').classList.add('hidden');
    }

    addToHistory(text, speaker) {
        const historyItem = {
            text,
            speaker,
            timestamp: new Date().toLocaleTimeString()
        };
        
        this.commandHistory.unshift(historyItem);
        this.updateHistoryUI();
        
        // Keep only last 50 items
        if (this.commandHistory.length > 50) {
            this.commandHistory = this.commandHistory.slice(0, 50);
        }
    }

    updateHistoryUI() {
        const historyList = document.getElementById('historyList');
        historyList.innerHTML = this.commandHistory.map(item => `
            <div class="history-item">
                <div class="history-command">${item.speaker}: ${item.text}</div>
                <div class="history-time">${item.timestamp}</div>
            </div>
        `).join('');
    }

    clearHistory() {
        this.commandHistory = [];
        this.updateHistoryUI();
        this.speak("Command history cleared");
    }

    addTaskToCenter(taskName, category) {
        const taskList = document.getElementById('taskList');
        const taskItem = document.createElement('div');
        taskItem.className = 'task-item';
        taskItem.innerHTML = `
            <div class="task-name">${taskName}</div>
            <div class="task-status status--success">Completed</div>
        `;
        taskList.appendChild(taskItem);
        
        // Remove after 5 seconds
        setTimeout(() => {
            taskItem.remove();
        }, 5000);
    }

    // Speech synthesis
    speak(text) {
        if (this.isMuted || !text) return;
        
        // Cancel any ongoing speech
        this.synthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = this.currentVoice;
        utterance.rate = this.settings.voiceSpeed;
        utterance.pitch = this.settings.voicePitch;
        utterance.volume = this.settings.volume;
        
        this.synthesis.speak(utterance);
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        const muteBtn = document.getElementById('muteBtn');
        const icon = muteBtn.querySelector('.btn-icon');
        const text = muteBtn.querySelector('.btn-text');
        
        if (this.isMuted) {
            icon.textContent = '🔇';
            text.textContent = 'Unmute';
            muteBtn.classList.add('btn--outline');
            this.synthesis.cancel();
        } else {
            icon.textContent = '🔊';
            text.textContent = 'Mute';
            muteBtn.classList.remove('btn--outline');
        }
    }

    // Utility methods
    getRandomResponse(category) {
        const responses = this.responses[category];
        return responses[Math.floor(Math.random() * responses.length)];
    }

    handleRecognitionError(error) {
        let message = "Speech recognition error occurred";
        switch (error) {
            case 'no-speech':
                message = "No speech was detected. Please try again.";
                break;
            case 'audio-capture':
                message = "Audio capture failed. Check your microphone.";
                break;
            case 'not-allowed':
                message = "Microphone access denied. Please allow microphone access.";
                break;
            case 'network':
                message = "Network error occurred during recognition.";
                break;
        }
        
        this.updateResponseText(message);
        this.speak("There was an issue with speech recognition");
        this.isListening = false;
        this.updateListeningStatus();
        
        // Reset button states
        document.getElementById('listenBtn').disabled = false;
        document.getElementById('stopBtn').disabled = true;
        document.getElementById('voiceCircle').classList.remove('listening');
    }

    // Settings management
    loadSettings() {
        const saved = localStorage.getItem('jarvis-settings');
        if (saved) {
            this.settings = { ...this.settings, ...JSON.parse(saved) };
        }
        
        // Apply settings to UI
        document.getElementById('voiceSpeed').value = this.settings.voiceSpeed;
        document.getElementById('voicePitch').value = this.settings.voicePitch;
        document.getElementById('volumeControl').value = this.settings.volume;
        document.getElementById('continuousListening').checked = this.settings.continuousListening;
        document.getElementById('wakeWordEnabled').checked = this.settings.wakeWordEnabled;
        document.getElementById('visualEffects').checked = this.settings.visualEffects;
        
        // Update display values
        document.querySelector('#voiceSpeed + .setting-value').textContent = `${this.settings.voiceSpeed}x`;
        document.querySelector('#voicePitch + .setting-value').textContent = this.settings.voicePitch;
        document.querySelector('#volumeControl + .setting-value').textContent = `${Math.round(this.settings.volume * 100)}%`;
        
        this.isContinuousListening = this.settings.continuousListening;
    }

    saveSettings() {
        localStorage.setItem('jarvis-settings', JSON.stringify(this.settings));
    }

    // Modal management
    showModal() {
        document.getElementById('customCommandModal').classList.remove('hidden');
    }

    hideModal() {
        document.getElementById('customCommandModal').classList.add('hidden');
    }

    saveCustomCommand() {
        const trigger = document.getElementById('commandTrigger').value.trim();
        const action = document.getElementById('commandAction').value;
        const params = document.getElementById('commandParams').value.trim();
        
        if (trigger && action) {
            const customCommand = { trigger, action, params, id: Date.now() };
            this.customCommands.push(customCommand);
            localStorage.setItem('jarvis-custom-commands', JSON.stringify(this.customCommands));
            
            this.speak("Custom command saved successfully");
            this.hideModal();
            
            // Clear form
            document.getElementById('commandTrigger').value = '';
            document.getElementById('commandParams').value = '';
        }
    }

    updateUI() {
        // Update system status
        document.getElementById('systemStatus').textContent = 'Ready';
        
        // Initialize confidence at 0
        this.updateConfidence(0);
    }

    showMessage(message, type = 'info') {
        // Create a temporary message element
        const messageEl = document.createElement('div');
        messageEl.className = `status status--${type}`;
        messageEl.textContent = message;
        messageEl.style.position = 'fixed';
        messageEl.style.top = '20px';
        messageEl.style.right = '20px';
        messageEl.style.zIndex = '1000';
        
        document.body.appendChild(messageEl);
        
        setTimeout(() => {
            messageEl.remove();
        }, 5000);
    }
}

// Initialize Jarvis when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.jarvis = new JarvisAssistant();
});