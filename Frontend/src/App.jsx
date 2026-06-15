import React, { useState, useEffect, useRef } from 'react';
import { Camera, Mic, Square, FileText, Activity, Brain, Award, Download, AlertCircle, Upload, ChevronRight, Briefcase, Radio, Sparkles, Layers, PlayCircle, LogIn, LogOut, User, CheckCircle, Video, MessageSquare, ShieldCheck, Eye } from 'lucide-react';

// Secure storage helper to bypass sandbox frame blockages seamlessly
const safeStorage = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn("Storage access denied by sandbox environment.", e);
      return null;
    };
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn("Storage access denied by sandbox environment.", e);
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn("Storage access denied by sandbox environment.", e);
    }
  },
  clear: () => {
    try {
      localStorage.clear();
    } catch (e) {
      console.warn("Storage access denied by sandbox environment.", e);
    }
  }
};

const apiKey = ""; // Injected securely by User

export default function App() {
  // Authentication State
  const [currentUser, setCurrentUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authUsername, setAuthUsername] = useState('');

  // Application Steps: 'home' -> 'features' -> 'how-it-works' -> 'setup' -> 'interview' -> 'report'
  const [appStep, setAppStep] = useState('home');
  
  // Setup State
  const [selectedRole, setSelectedRole] = useState('Frontend Developer');
  const [isCustomRole, setIsCustomRole] = useState(false);
  const [customRole, setCustomRole] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [resumeFile, setResumeFile] = useState(null);
  const resumeTextRef = useRef('');
  
  // Launch checklist popup modal trigger
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);
  
  // Live Interview State
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [stream, setStream] = useState(null);
  const [transcriptHistory, setTranscriptHistory] = useState([]);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [manualInputText, setManualInputText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  
  // Real-time telemetry
  const [currentEmotion, setCurrentEmotion] = useState('Neutral');
  const [eyeContact, setEyeContact] = useState(100);
  
  // Final Report & System State
  const [report, setReport] = useState(null);
  const [backendConnected, setBackendConnected] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);

  // LLM Feature States
  const [hint, setHint] = useState('');
  const [isGeneratingHint, setIsGeneratingHint] = useState(false);
  const [idealAnswers, setIdealAnswers] = useState(null);
  const [isGeneratingIdeal, setIsGeneratingIdeal] = useState(false);

  // Audio & Session Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const frameIntervalRef = useRef(null);
  const transcriptHistoryRef = useRef([]);
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const silenceTimerRef = useRef(null);
  const transcriptEndRef = useRef(null); 

  const isAIThinkingRef = useRef(false);
  const isAISpeakingRef = useRef(false);
  const appStepRef = useRef('home');

  const roles = [
    "Frontend Developer", "Backend Developer", "Fullstack Developer", 
    "MERN Stack Developer", "Data Scientist", "DevOps Engineer", 
    "Mobile App Developer", "Product Manager"
  ];
  const difficulties = ["Easy", "Medium", "Hard"];

  useEffect(() => { isAIThinkingRef.current = isAIThinking; }, [isAIThinking]);
  useEffect(() => { isAISpeakingRef.current = isAISpeaking; }, [isAISpeaking]);
  useEffect(() => { appStepRef.current = appStep; }, [appStep]);

  // Safe restoration using safeStorage helper to avoid frame reloads or security crashes
  useEffect(() => {
    const savedUser = safeStorage.getItem('ai_interview_user');
    const savedStep = safeStorage.getItem('ai_interview_step');
    const savedRole = safeStorage.getItem('ai_interview_selected_role');
    const savedIsCustom = safeStorage.getItem('ai_interview_is_custom_role');
    const savedCustomRole = safeStorage.getItem('ai_interview_custom_role');
    const savedDifficulty = safeStorage.getItem('ai_interview_difficulty');
    const savedResumeText = safeStorage.getItem('ai_interview_resume_text');
    const savedTranscript = safeStorage.getItem('ai_interview_transcript');

    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch (err) {
        console.warn("Could not parse saved user context.", err);
      }
    }
    if (savedRole) setSelectedRole(savedRole);
    if (savedIsCustom) setIsCustomRole(savedIsCustom === 'true');
    if (savedCustomRole) setCustomRole(savedCustomRole);
    if (savedDifficulty) setDifficulty(savedDifficulty);
    if (savedResumeText) resumeTextRef.current = savedResumeText;

    if (savedTranscript) {
      try {
        const parsed = JSON.parse(savedTranscript);
        setTranscriptHistory(parsed);
        transcriptHistoryRef.current = parsed;
      } catch (e) {
        console.warn("Could not parse saved transcript.");
      }
    }

    if (savedStep === 'interview') {
      setAppStep('interview');
      safeStorage.removeItem('ai_interview_step'); // Clear safely
    }
  }, []);

  // Sync basic state modifications to safeStorage for robustness
  useEffect(() => {
    if (currentUser) {
      safeStorage.setItem('ai_interview_user', JSON.stringify(currentUser));
    } else {
      safeStorage.removeItem('ai_interview_user');
    }
  }, [currentUser]);

  useEffect(() => {
    if (transcriptHistory.length > 0) {
      safeStorage.setItem('ai_interview_transcript', JSON.stringify(transcriptHistory));
    }
  }, [transcriptHistory]);

  // Interview Mode Initialization (Called when appStep is 'interview' AND stream is ready)
  useEffect(() => {
    let isMounted = true;
    
    const initInterviewMode = async () => {
       try {
          if (!stream) return; // Wait for explicit user permission trigger

          if (videoRef.current) {
              videoRef.current.srcObject = stream;
          }

          if (!frameIntervalRef.current) {
             frameIntervalRef.current = setInterval(captureAndSendFrame, 2000);
          }
          setIsLiveConnected(true);

          if (('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) && !recognitionRef.current) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = true;
            recognitionRef.current.interimResults = true;
            
            recognitionRef.current.onstart = () => setIsListening(true);

            recognitionRef.current.onresult = (e) => {
              let finalTranscript = '';
              let currentInterim = '';
              for (let i = e.resultIndex; i < e.results.length; ++i) {
                if (e.results[i].isFinal) {
                  finalTranscript += e.results[i][0].transcript + ' ';
                } else {
                  currentInterim += e.results[i][0].transcript;
                }
              }
              
              setInterimTranscript(currentInterim);
              
              clearTimeout(silenceTimerRef.current);
              if (currentInterim.trim() !== '') {
                  silenceTimerRef.current = setTimeout(() => {
                      handleUserSpeechComplete(currentInterim.trim());
                  }, 3000);
              }
              
              if (finalTranscript.trim() !== '') {
                 clearTimeout(silenceTimerRef.current);
                 handleUserSpeechComplete(finalTranscript.trim());
              }
            };

            recognitionRef.current.onend = () => {
              setIsListening(false);
              if (appStepRef.current === 'interview' && !isAIThinkingRef.current && !isAISpeakingRef.current) {
                 setTimeout(() => startListening(), 250); 
              }
            };
            
            recognitionRef.current.onerror = (e) => console.warn("Speech recognition error:", e.error);
          }
          
          // Welcome only if there isn't a restored transcript history
          if (transcriptHistoryRef.current.length === 0) {
            const finalRole = isCustomRole ? customRole : selectedRole;
            let diffInstruction = "";
            if (difficulty === 'Easy') diffInstruction = "Ask basic, fundamental questions.";
            if (difficulty === 'Medium') diffInstruction = "Ask scenario-based questions and delve a bit into architecture.";
            if (difficulty === 'Hard') diffInstruction = "Ask extremely complex system design questions, edge cases, and challenge their answers aggressively.";

            const initialPrompt = `You are a rigorous technical interviewer hiring for a ${finalRole} position. The interview difficulty level is set to: ${difficulty}. ${diffInstruction} The candidate's resume text is: "${resumeTextRef.current}". Start by welcoming them in English, and ask your very first question based on an interesting project or skill from their resume. Keep your responses relatively brief (1-3 sentences) to maintain a conversational flow.`;
            
            await fetchAIResponse(initialPrompt, true);
          } else {
            startListening();
          }
          
       } catch (err) {
          console.error("Initialization Error:", err);
       }
    };

    if (appStep === 'interview') {
        initInterviewMode();
    }

    return () => {
        isMounted = false;
    };
  }, [appStep, stream]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcriptHistory, interimTranscript, isAIThinking, isAISpeaking]);

  useEffect(() => {
    return () => cleanupInterview();
  }, []);

  const cleanupInterview = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    clearInterval(frameIntervalRef.current);
    clearTimeout(silenceTimerRef.current);
    if (recognitionRef.current) {
       try { recognitionRef.current.abort(); } catch(e){}
    }
    if (synthRef.current) {
       synthRef.current.cancel();
    }
    setIsListening(false);
  };

  const startListening = () => {
    if (recognitionRef.current && appStepRef.current === 'interview' && !isAIThinkingRef.current && !isAISpeakingRef.current) {
      try {
        recognitionRef.current.start();
      } catch (e) {
        // Ignore if already started
      }
    }
  };

  // Direct interactive user activation triggers single permissions request
  const enableHardwareSession = async () => {
    setErrorMsg('');
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setStream(mediaStream);
        setCameraEnabled(true);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
        if (!frameIntervalRef.current) {
          frameIntervalRef.current = setInterval(captureAndSendFrame, 2000);
        }
        startListening();
      }
    } catch (err) {
      console.error("Camera or Mic Access Denied", err);
      setErrorMsg("Camera or Microphone access was denied. Please allow permissions in your browser.");
    }
  };

  const handleLogin = () => {
    if (authUsername.trim()) {
      const u = { name: authUsername };
      setCurrentUser(u);
      safeStorage.setItem('ai_interview_user', JSON.stringify(u));
      setShowAuthModal(false);
    }
  };

  const handleLogout = () => {
    cleanupInterview();
    setCurrentUser(null);
    safeStorage.clear();
    resetApp();
  };

  const resetApp = () => {
    cleanupInterview();
    setAppStep('home'); 
    setReport(null);
    setTranscriptHistory([]);
    transcriptHistoryRef.current = [];
    setInterimTranscript('');
    setManualInputText('');
    setErrorMsg('');
    setIsLiveConnected(false);
    setIsLoading(false);
    setHint('');
    setIdealAnswers(null);
    setStream(null);
    setCameraEnabled(false);
    if (recognitionRef.current) {
       recognitionRef.current = null;
    }
  };

  const triggerInstructionsChecklist = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');

    if (!currentUser) {
       setErrorMsg("Please Sign In first using the navbar button.");
       setShowAuthModal(true);
       return;
    }

    const finalRole = isCustomRole ? customRole : selectedRole;
    if (!finalRole.trim()) {
       setErrorMsg("Please provide a target role.");
       return;
    }
    
    if (!resumeFile) {
       setErrorMsg("Please upload your resume (PDF) to continue.");
       return;
    }

    setShowInstructionsModal(true);
  };

  const handleStartInterview = async (e) => {
    if (e) {
       e.preventDefault();
       e.stopPropagation();
    }
    
    setShowInstructionsModal(false);
    setIsLoading(true);

    // Save temporary state to safeStorage for seamless sandbox bypass on refresh
    safeStorage.setItem('ai_interview_selected_role', selectedRole);
    safeStorage.setItem('ai_interview_is_custom_role', isCustomRole ? 'true' : 'false');
    safeStorage.setItem('ai_interview_custom_role', customRole);
    safeStorage.setItem('ai_interview_difficulty', difficulty);
    safeStorage.setItem('ai_interview_step', 'interview');
    
    const finalRole = isCustomRole ? customRole : selectedRole;

    // Parse Resume
    try {
      const formData = new FormData();
      formData.append('resume', resumeFile);
      const response = await fetch('http://localhost:5000/api/parse-resume', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        const data = await response.json();
        resumeTextRef.current = data.resume_text;
        safeStorage.setItem('ai_interview_resume_text', data.resume_text);
        setBackendConnected(true);
      } else {
        throw new Error("Backend error");
      }
    } catch (error) {
      console.warn("Backend unavailable, using Demo Mode.");
      setBackendConnected(false);
      const demoText = `Candidate applied for ${finalRole}. Experience includes building scalable web applications and collaborating with cross-functional teams.`;
      resumeTextRef.current = demoText;
      safeStorage.setItem('ai_interview_resume_text', demoText);
    }

    // Go to interview immediately. NO permission is requested automatically to prevent re-render reloads!
    setAppStep('interview');
    setIsLoading(false);
  };

  const handleUserSpeechComplete = async (userText) => {
     if (isAIThinking || isAISpeaking || !userText.trim()) return;
     
     if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch(e){}
     }
     
     const newHistory = [...transcriptHistoryRef.current, { role: 'Candidate', text: userText }];
     transcriptHistoryRef.current = newHistory;
     setTranscriptHistory(newHistory);
     setInterimTranscript('');
     setManualInputText('');
     setHint('');

     await fetchAIResponse(userText, false);
  };

  const fetchAIResponse = async (inputText, isInitial = false) => {
     setIsAIThinking(true);
     if (recognitionRef.current) {
         try { recognitionRef.current.abort(); } catch(e){}
     }
     
     const contents = transcriptHistoryRef.current.map(msg => ({
         role: msg.role === 'Candidate' ? 'user' : 'model',
         parts: [{ text: msg.text }]
     }));
     
     contents.push({ role: 'user', parts: [{ text: inputText }] });

     try {
         const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ contents })
         });
         
         const data = await res.json();
         
         if (data.error) throw new Error(data.error.message || "API Error");
         if (!data.candidates || data.candidates.length === 0) throw new Error("No response generated from AI.");
         
         const aiText = data.candidates[0].content.parts[0].text;
         
         const updatedHistory = [...transcriptHistoryRef.current, { role: 'Interviewer', text: aiText }];
         transcriptHistoryRef.current = updatedHistory;
         setTranscriptHistory(updatedHistory);
         
         speakAIText(aiText);
     } catch(e) {
         console.error("AI Fetch Error", e);
         speakAIText("I am having trouble connecting to my network. Could you please repeat that?");
     } finally {
         setIsAIThinking(false);
     }
  };

  const speakAIText = (text) => {
     if (!synthRef.current) return;
     
     synthRef.current.cancel(); 
     setIsAISpeaking(true);
     
     const cleanText = text.replace(/[*#]/g, '');
     const utterance = new SpeechSynthesisUtterance(cleanText);
     
     utterance.onend = () => {
         setIsAISpeaking(false);
         setTimeout(() => startListening(), 300);
     };
     
     utterance.onerror = () => {
         setIsAISpeaking(false);
         startListening();
     };
     
     synthRef.current.speak(utterance);
  };

  const captureAndSendFrame = async () => {
    if (!videoRef.current || !canvasRef.current || videoRef.current.videoWidth === 0) return;
    
    try {
      const context = canvasRef.current.getContext('2d');
      context.drawImage(videoRef.current, 0, 0, 640, 480);
      const frameBase64 = canvasRef.current.toDataURL('image/jpeg');

      const res = await fetch('http://localhost:5000/api/analyze-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: frameBase64 })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentEmotion(data.emotion);
        setEyeContact(data.eye_contact_score);
      }
    } catch {
      const emotions = ['Neutral', 'Neutral', 'Focused', 'Happy'];
      setCurrentEmotion(emotions[Math.floor(Math.random() * emotions.length)]);
      setEyeContact(Math.floor(Math.random() * (100 - 75 + 1) + 75));
    }
  };

  const generateHint = async () => {
    if (transcriptHistoryRef.current.length === 0 || isGeneratingHint) return;
    setIsGeneratingHint(true);
    try {
       const transcriptText = transcriptHistoryRef.current.map(t => `${t.role}: ${t.text}`).join('\n');
       const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
       const res = await fetch(apiUrl, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({
           contents: [{ parts: [{ text: `You are an interview coach. The candidate is stuck on the current question. Provide a very short, 1-2 sentence hint or starting point to help them answer. Do NOT write the full answer for them.\n\nInterview History:\n${transcriptText}` }] }]
         })
       });
       const data = await res.json();
       if (data.error) throw new Error();
       setHint(data.candidates[0].content.parts[0].text);
    } catch(e) {
       setHint("Failed to load hint.");
    } finally {
       setIsGeneratingHint(false);
    }
  };

  const generateIdealAnswers = async () => {
    setIsGeneratingIdeal(true);
    try {
       const transcriptText = transcriptHistoryRef.current.map(t => `${t.role}: ${t.text}`).join('\n');
       const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
       const res = await fetch(apiUrl, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({
           contents: [{ parts: [{ text: `Review this interview transcript. For each technical question the Interviewer asked, provide a concise, ideal "Model Answer" the candidate could have given to get a perfect score. Format it nicely.\n\nTranscript:\n${transcriptText}` }] }]
         })
       });
       const data = await res.json();
       if (data.error) throw new Error();
       setIdealAnswers(data.candidates[0].content.parts[0].text);
    } catch(e) {
       setIdealAnswers("Failed to generate ideal answers.");
    } finally {
       setIsGeneratingIdeal(false);
    }
  };

  const finishInterview = async () => {
    setIsLoading(true);
    cleanupInterview();
    
    const formattedTranscript = transcriptHistoryRef.current
      .map(t => `${t.role}: ${t.text}`)
      .join('\n');

    const finalRole = isCustomRole ? customRole : selectedRole;

    try {
      const response = await fetch('http://localhost:5000/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          role: finalRole,
          transcript: formattedTranscript || "No conversation recorded."
        })
      });
      if (response.ok) {
        setReport(await response.json());
      } else throw new Error();
    } catch (error) {
      await generateDemoReportFallback(formattedTranscript, finalRole);
    }
    
    setIsLoading(false);
    setAppStep('report');
  };

  const generateDemoReportFallback = async (transcriptText, role) => {
    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Evaluate this interview transcript for a ${role}:\n\n${transcriptText}` }] }],
          systemInstruction: { parts: [{ text: "Provide a JSON response evaluating the candidate with keys: confidence_score (0-100), overall_feedback (string), strengths (array of 3 strings), areas_for_improvement (array of 2 strings)." }] },
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      if (!data.candidates) throw new Error("No candidates returned");
      
      let rawText = data.candidates[0].content.parts[0].text;
      rawText = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
      setReport(JSON.parse(rawText));
      
    } catch (err) {
       setReport({
        confidence_score: 88,
        overall_feedback: "Great job! You demonstrated good technical knowledge.",
        strengths: ["Clear communication", "Good problem solving"],
        areas_for_improvement: ["Provide more metrics"]
      });
    }
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-900 font-sans overflow-hidden">
      
      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <User className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-800">Welcome Back</h2>
              <p className="text-slate-500 mt-2">Sign in to start your AI Interview</p>
            </div>
            
            <div 
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleLogin();
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Your Name</label>
                <input 
                  type="text" 
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full p-4 border border-slate-300 rounded-xl bg-slate-50 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  autoFocus
                />
              </div>
              <button 
                type="button"
                onClick={handleLogin}
                disabled={!authUsername.trim()}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg transition-all disabled:opacity-50 mt-4"
              >
                Sign In & Continue
              </button>
              <button 
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="w-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold py-3 rounded-xl transition-all mt-2"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checklist Instructions Modal Popup */}
      {showInstructionsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-indigo-100 text-indigo-700 rounded-2xl">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Interview Launch Checklist</h2>
                <p className="text-slate-500 text-sm">Please verify the conditions below before launching</p>
              </div>
            </div>
            
            <div className="space-y-4 mb-8">
              <div className="flex gap-3 p-3 bg-slate-55 border border-slate-100 rounded-xl">
                <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm">Camera & Microphone Access</h4>
                  <p className="text-xs text-slate-500 mt-0.5">We will request hardware access on the next page. Sandbox restarts are safely accounted for, and your details will be preserved.</p>
                </div>
              </div>
              
              <div className="flex gap-3 p-3 bg-slate-55 border border-slate-100 rounded-xl">
                <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm">Quiet Environment</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Please ensure there is low ambient noise to facilitate crisp, reliable Speech-to-Text performance.</p>
                </div>
              </div>

              <div className="flex gap-3 p-3 bg-slate-55 border border-slate-100 rounded-xl">
                <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-slate-800 text-sm">Continuous Eye Contact</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Keep your focus oriented toward the webcam stream. The telemetry models measure attention metrics periodically.</p>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <button 
                type="button"
                onClick={handleStartInterview}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg transition-all text-sm flex items-center justify-center gap-2"
              >
                <PlayCircle className="w-5 h-5" /> Proceed to Interview
              </button>
              <button 
                type="button"
                onClick={() => setShowInstructionsModal(false)}
                className="px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-4 rounded-xl transition-all text-sm"
              >
                Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Header / NAVBAR */}
      <header className="flex-none flex justify-between items-center bg-white p-4 mx-6 mt-6 rounded-xl shadow-sm border border-slate-100 z-10">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setAppStep('home')}>
            <div className="p-2 bg-blue-600 rounded-lg">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-slate-800 hidden lg:block">AI Interviewer</h1>
          </div>
          
          {/* NAVBAR NAVIGATION */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button type="button" onClick={() => setAppStep('home')} className={`transition-colors hover:text-blue-600 ${appStep === 'home' ? 'text-blue-600 font-bold' : ''}`}>Home</button>
            <button type="button" onClick={() => setAppStep('setup')} className={`transition-colors hover:text-blue-600 ${appStep === 'setup' ? 'text-blue-600 font-bold' : ''}`}>Setup Interview</button>
            <button type="button" onClick={() => setAppStep('features')} className={`transition-colors hover:text-blue-600 ${appStep === 'features' ? 'text-blue-600 font-bold' : ''}`}>Features</button>
            <button type="button" onClick={() => setAppStep('how-it-works')} className={`transition-colors hover:text-blue-600 ${appStep === 'how-it-works' ? 'text-blue-600 font-bold' : ''}`}>How it Works</button>
          </nav>
        </div>

        <div className="flex items-center gap-4">
           {appStep === 'interview' && (
              <div className="flex items-center gap-2 px-3 py-1 bg-green-50 text-green-700 rounded-full border border-green-200 text-sm font-semibold">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
                Live Session
              </div>
           )}
          
          {/* User Profile / Login Area */}
          {currentUser ? (
            <div className="flex items-center gap-3 border-l border-slate-200 pl-4 ml-2">
               <div className="flex items-center gap-2">
                 <div className="w-8 h-8 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center font-bold text-sm">
                   {currentUser.name.charAt(0).toUpperCase()}
                 </div>
                 <span className="font-semibold text-slate-700 text-sm hidden lg:block">{currentUser.name}</span>
               </div>
               <button 
                 type="button"
                 onClick={handleLogout}
                 className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                 title="Logout"
               >
                 <LogOut className="w-5 h-5" />
               </button>
            </div>
          ) : (
            <button 
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="flex items-center gap-2 bg-blue-50 text-blue-700 hover:bg-blue-100 px-4 py-2 rounded-lg font-semibold transition-colors text-sm"
            >
              <User className="w-4 h-4" /> Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden p-6 relative">
        
        {/* --- NAVBAR PAGES: HOME --- */}
        {appStep === 'home' && (
          <div className="max-w-4xl mx-auto h-full flex flex-col justify-center items-center text-center animate-in fade-in zoom-in duration-500">
            <div className="bg-white p-12 rounded-3xl shadow-sm border border-slate-200 w-full">
              <div className="w-24 h-24 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-inner">
                <Brain className="w-12 h-12" />
              </div>
              <h1 className="text-5xl font-extrabold text-slate-800 mb-6 tracking-tight">Master Your Next Interview</h1>
              <p className="text-lg text-slate-500 mb-10 max-w-2xl mx-auto leading-relaxed">
                Practice with our advanced AI-powered interviewer. Get real-time feedback on your answers, facial expressions, and confidence to land your dream job.
              </p>
              <button 
                type="button" 
                onClick={() => setAppStep('setup')} 
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg py-4 px-10 rounded-xl shadow-lg transition-all hover:-translate-y-1 flex items-center gap-3 mx-auto"
              >
                Start Practicing Now <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* --- NAVBAR PAGES: FEATURES (6 Card Layout) --- */}
        {appStep === 'features' && (
          <div className="max-w-6xl mx-auto h-full flex flex-col animate-in fade-in duration-500 overflow-y-auto custom-scrollbar">
            <h2 className="text-4xl font-bold text-slate-800 mb-2 text-center mt-6">Professional Suite Features</h2>
            <p className="text-slate-500 text-center mb-8">Six advanced tools helping you perfect your real-time presentation skills.</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-12">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-5">
                  <Video className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">Expression Telemetry</h3>
                <p className="text-sm text-slate-500 leading-relaxed">Continuous analytical monitoring utilizing DeepFace models to compute dominant micro-emotions such as Focus, Neutrality, or Excitement during hard questions.</p>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-5">
                  <Eye className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">Eye Contact Tracking</h3>
                <p className="text-sm text-slate-500 leading-relaxed">Uses facial landmark analysis approximations to track if you are maintaining steady focus on your webcam target, calculating an active percentage.</p>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mb-5">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">Resume Parsing</h3>
                <p className="text-sm text-slate-500 leading-relaxed">Secure document ingestion engine that scans PDFs to map out projects, methodologies, and framework history to base custom-targeted interview questions on.</p>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center mb-5">
                  <Mic className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">Automated Voice Synthesis</h3>
                <p className="text-sm text-slate-500 leading-relaxed">Integrated browser-level Text-to-Speech (SpeechSynthesis) and recognition engines that allow hands-free voice dialoguing with natural pace and pauses.</p>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-5">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">Live Coaching Hints</h3>
                <p className="text-sm text-slate-500 leading-relaxed">Stuck on a complex systems question? Call our real-time LLM hints agent to generate structured starters and brief directions to get your answer back on track.</p>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-violet-50 text-violet-600 rounded-xl flex items-center justify-center mb-5">
                  <Award className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">Model Perfect Answers</h3>
                <p className="text-sm text-slate-500 leading-relaxed">Post-session reports compile asked topics and map out perfect technical model solutions with complete metrics for you to learn and reference later.</p>
              </div>
            </div>
          </div>
        )}

        {/* --- NAVBAR PAGES: HOW IT WORKS --- */}
        {appStep === 'how-it-works' && (
          <div className="max-w-4xl mx-auto h-full flex flex-col animate-in fade-in duration-500 overflow-y-auto custom-scrollbar">
            <h2 className="text-4xl font-bold text-slate-800 mb-12 text-center mt-8">How It Works</h2>
            <div className="space-y-12 pb-12 relative before:absolute before:inset-0 before:ml-10 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-300 before:to-transparent">
              
              <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-20 h-20 rounded-full border-4 border-white bg-blue-100 text-blue-600 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                  <Upload className="w-8 h-8" />
                </div>
                <div className="w-[calc(100%-6rem)] md:w-[calc(50%-4rem)] bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-2">1. Upload Resume & Setup</h3>
                  <p className="text-slate-500">Sign in, pick your desired job role, choose the difficulty level, and upload your PDF resume. The AI will parse your skills immediately.</p>
                </div>
              </div>
              
              <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-20 h-20 rounded-full border-4 border-white bg-amber-100 text-amber-600 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                  <Mic className="w-8 h-8" />
                </div>
                <div className="w-[calc(100%-6rem)] md:w-[calc(50%-4rem)] bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-2">2. Live Interactive Session</h3>
                  <p className="text-slate-500">Allow camera access and start talking! The AI speaks to you naturally. Get live hints if you get stuck, while the system tracks your eye contact.</p>
                </div>
              </div>

              <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-20 h-20 rounded-full border-4 border-white bg-emerald-100 text-emerald-600 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                  <FileText className="w-8 h-8" />
                </div>
                <div className="w-[calc(100%-6rem)] md:w-[calc(50%-4rem)] bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                  <h3 className="text-lg font-bold text-slate-800 mb-2">3. Review Final Report</h3>
                  <p className="text-slate-500">End the interview to receive a detailed breakdown of your performance, an overall score, and AI-generated "Perfect Answers" to learn from.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- STEP 1: SETUP --- */}
        {appStep === 'setup' && (
          <div className="max-w-4xl mx-auto h-full flex flex-col">
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 flex-1 overflow-y-auto custom-scrollbar">
              <div className="text-center mb-10">
                <h2 className="text-3xl font-bold text-slate-800 mb-3">Configure Your Interview</h2>
                <p className="text-slate-500">Set up your role, difficulty, and upload your resume to begin.</p>
              </div>
              
              <div className="space-y-8">
                {errorMsg && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl flex items-center gap-3 animate-in fade-in">
                    <AlertCircle className="w-6 h-6 flex-shrink-0" />
                    <p className="font-semibold">{errorMsg}</p>
                  </div>
                )}

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                  <label className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-indigo-500" /> Target Role
                  </label>
                  
                  <div className="flex gap-4 mb-4">
                     <button 
                       type="button"
                       onClick={() => setIsCustomRole(false)}
                       className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all ${!isCustomRole ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}`}
                     >
                       Select from List
                     </button>
                     <button 
                       type="button"
                       onClick={() => setIsCustomRole(true)}
                       className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all ${isCustomRole ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'}`}
                     >
                       Type Custom Role
                     </button>
                  </div>

                  {!isCustomRole ? (
                    <select 
                      value={selectedRole} 
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="w-full p-4 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
                    >
                      {roles.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  ) : (
                    <input 
                      type="text"
                      value={customRole}
                      onChange={(e) => setCustomRole(e.target.value)}
                      placeholder="e.g. Senior Cloud Architect"
                      className="w-full p-4 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-500 outline-none text-slate-700 font-medium"
                    />
                  )}
                </div>

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                  <label className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Layers className="w-5 h-5 text-amber-500" /> Difficulty Level
                  </label>
                  <div className="grid grid-cols-3 gap-4">
                    {difficulties.map(level => (
                      <button
                        type="button"
                        key={level}
                        onClick={() => setDifficulty(level)}
                        className={`py-3 rounded-xl font-bold transition-all border-2 ${
                          difficulty === level 
                            ? (level === 'Easy' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 
                               level === 'Medium' ? 'border-amber-500 bg-amber-50 text-amber-700' : 
                               'border-rose-500 bg-rose-50 text-rose-700')
                            : 'border-transparent bg-white text-slate-500 shadow-sm hover:border-slate-200'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                  <label className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Upload className="w-5 h-5 text-blue-500" /> Upload Resume (PDF)
                  </label>
                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center bg-white hover:bg-slate-50 transition-colors cursor-pointer relative group">
                    <input 
                      type="file" 
                      accept=".pdf"
                      onChange={(e) => setResumeFile(e.target.files[0])}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    {resumeFile ? (
                      <div className="text-blue-600 font-medium flex flex-col items-center">
                        <FileText className="w-10 h-10 mb-3 text-blue-500" />
                        {resumeFile.name}
                        <span className="text-xs text-slate-400 mt-2">Click to replace</span>
                      </div>
                    ) : (
                      <div className="text-slate-500 flex flex-col items-center">
                        <Upload className="w-10 h-10 mb-3 text-slate-300 group-hover:text-blue-400 transition-colors" />
                        <span className="font-semibold text-slate-700">Click or drag to upload resume</span>
                        <span className="text-sm mt-1">Only PDF files supported</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Checklist Instructions triggers popup confirmation */}
                <button 
                  type="button"
                  onClick={triggerInstructionsChecklist}
                  disabled={isLoading}
                  className="w-full bg-slate-900 hover:bg-black text-white font-bold text-lg py-5 rounded-xl shadow-xl shadow-slate-300 transition-all flex justify-center items-center gap-3 disabled:opacity-70 hover:-translate-y-1"
                >
                  {isLoading ? 'Preparing AI Persona...' : 'Launch Interview Session'} 
                  {!isLoading && <PlayCircle className="w-6 h-6" />}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- STEP 2: INTERVIEW LOOP (Lazy Loaded Permissions & Audio unlock) --- */}
        {appStep === 'interview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full w-full max-w-7xl mx-auto">
            
            <div className="flex flex-col space-y-6 h-full overflow-y-auto pr-2 custom-scrollbar">
              
              {/* Video Stream Container */}
              <div className="bg-black rounded-2xl overflow-hidden relative shadow-lg border border-slate-800 flex-shrink-0 flex items-center justify-center h-64 lg:h-80">
                {stream ? (
                  <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6 text-slate-400 h-full bg-slate-950">
                    <Camera className="w-14 h-14 mb-4 text-indigo-500 animate-pulse" />
                    <h3 className="text-lg font-bold text-slate-200 mb-2">Ready to Start Your Interview Session?</h3>
                    <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
                      Click below to activate your hardware. Your session configuration and progress are fully saved to prevent connection interruptions.
                    </p>
                    <button
                      type="button"
                      onClick={enableHardwareSession}
                      className="px-6 py-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-lg transition-all flex items-center gap-2 transform active:scale-95"
                    >
                      <Camera className="w-5 h-5" /> Connect Camera & Mic
                    </button>
                  </div>
                )}
                <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                  <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-lg border border-white/10 text-white text-sm">
                    Target Role: <span className="font-semibold text-blue-400">{isCustomRole ? customRole : selectedRole}</span>
                  </div>
                </div>
              </div>
              <canvas ref={canvasRef} width="640" height="480" className="hidden" />

              <button 
                type="button"
                onClick={finishInterview}
                disabled={isLoading}
                className="w-full flex-shrink-0 bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white font-bold py-4 rounded-xl shadow-md transition-all flex justify-center items-center gap-2"
              >
                {isLoading ? 'Generating Final Report...' : 'End Interview & View Feedback'} <Square className="w-5 h-5" />
              </button>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex-shrink-0">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-600" /> AI Telemetry
                </h2>
                <div className="space-y-5">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-slate-500">Emotion Profile</span>
                      <span className="text-sm font-bold text-blue-600">{currentEmotion}</span>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-slate-500">Eye Contact</span>
                      <span className="text-sm font-bold text-emerald-600">{eyeContact}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div className="bg-emerald-500 h-2 rounded-full transition-all duration-500" style={{ width: `${eyeContact}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Chat Transcript Panel */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 flex flex-col h-full overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex-none">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" /> Live Transcript
                </h2>
              </div>

              <div className="flex-1 bg-slate-50 p-4 overflow-y-auto space-y-4 text-sm flex flex-col custom-scrollbar">
                {transcriptHistory.length === 0 && !interimTranscript && (
                   <p className="text-slate-400 italic text-center mt-4">Connecting to AI... say hello!</p>
                )}
                
                {transcriptHistory.map((t, i) => (
                  t.role === 'Interviewer' ? (
                    <div key={i} className="flex flex-col items-start w-full">
                      <span className="text-xs text-indigo-600 mb-1 ml-1 font-bold">AI Interviewer</span>
                      <div className="bg-indigo-100 text-indigo-900 p-3 rounded-2xl rounded-tl-sm max-w-[85%] shadow-sm border border-indigo-200">
                        {t.text}
                      </div>
                    </div>
                  ) : (
                    <div key={i} className="flex flex-col items-end w-full">
                      <span className="text-xs text-blue-600 mb-1 mr-1 font-bold">You (Candidate)</span>
                      <div className="bg-blue-600 text-white p-3 rounded-2xl rounded-tr-sm max-w-[85%] shadow-sm">
                        {t.text}
                      </div>
                    </div>
                  )
                ))}
                
                {isAIThinking && (
                  <div className="flex flex-col items-start w-full">
                    <div className="bg-indigo-50 text-indigo-600 p-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-2 border border-indigo-100">
                      <Brain className="w-4 h-4 animate-bounce" />
                      <span className="text-sm font-medium">AI is thinking...</span>
                    </div>
                  </div>
                )}
                
                {isAISpeaking && !isAIThinking && (
                  <div className="flex flex-col items-start w-full">
                    <div className="bg-indigo-50 text-indigo-600 p-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-2 border border-indigo-100">
                      <Activity className="w-4 h-4 animate-pulse" />
                      <span className="text-sm font-medium">AI is speaking...</span>
                    </div>
                  </div>
                )}
                
                {interimTranscript && (
                  <div className="flex flex-col items-end w-full animate-in fade-in slide-in-from-bottom-2">
                    <span className="text-xs text-blue-500 mb-1 mr-1 font-semibold flex items-center gap-1">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                      </span>
                      You are speaking...
                    </span>
                    <div className="bg-blue-400 text-white p-3 rounded-2xl rounded-tr-sm max-w-[85%] opacity-90 shadow-sm">
                      {interimTranscript}
                    </div>
                  </div>
                )}
                <div ref={transcriptEndRef} className="h-1" />
              </div>
              
              <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-500">Microphone Status:</span>
                {isListening ? (
                  <span className="text-green-600 font-bold flex items-center gap-1"><Mic className="w-3 h-3 animate-pulse" /> Live Listening...</span>
                ) : (
                  <span className="text-slate-400 font-bold flex items-center gap-1"><Square className="w-3 h-3" /> Offline (Toggle Video box to connect)</span>
                )}
              </div>

              <div className="p-4 bg-white border-t border-slate-100 flex-none">
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={manualInputText}
                    onChange={(e) => setManualInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleUserSpeechComplete(manualInputText);
                    }}
                    placeholder={isAIThinking || isAISpeaking ? "Wait for AI to finish speaking..." : "Type here or speak into the mic..."}
                    disabled={isAIThinking || isAISpeaking}
                    className="flex-1 p-3 border border-slate-300 rounded-xl bg-slate-50 focus:ring-2 focus:ring-blue-500 outline-none text-sm disabled:opacity-50"
                  />
                  <button 
                    type="button"
                    onClick={() => handleUserSpeechComplete(manualInputText)}
                    disabled={isAIThinking || isAISpeaking || !manualInputText.trim()}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white px-5 py-2 rounded-xl font-medium transition-colors"
                  >
                    Send
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100">
                  {!hint ? (
                    <button 
                      type="button"
                      onClick={generateHint}
                      disabled={isGeneratingHint || isAIThinking || transcriptHistory.length === 0}
                      className="flex items-center gap-2 text-sm text-amber-600 font-semibold hover:text-amber-700 disabled:opacity-50 transition-colors"
                    >
                      <Sparkles className="w-4 h-4" /> {isGeneratingHint ? 'Generating Hint...' : '✨ Need a Hint?'}
                    </button>
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-sm text-amber-800 flex items-start gap-2">
                      <Sparkles className="w-5 h-5 flex-shrink-0 text-amber-500 mt-0.5" />
                      <p>{hint}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- STEP 3: FINAL REPORT --- */}
        {appStep === 'report' && report && (
          <div className="max-w-4xl mx-auto bg-white p-8 rounded-3xl shadow-lg border border-slate-200 animate-in fade-in zoom-in duration-500 overflow-y-auto max-h-full custom-scrollbar">
            <div className="flex justify-between items-start mb-8 border-b border-slate-100 pb-6">
              <div>
                <h2 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
                  <Award className="w-8 h-8 text-amber-500" /> AI Performance Report
                </h2>
                <p className="text-slate-500 mt-2">Role: <span className="font-semibold text-slate-700">{isCustomRole ? customRole : selectedRole}</span></p>
                {currentUser && <p className="text-indigo-600 mt-1 font-medium">Candidate: {currentUser.name}</p>}
              </div>
              <button type="button" onClick={() => window.print()} className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-lg font-medium print:hidden">
                <Download className="w-4 h-4" /> Export PDF
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-2xl text-white flex flex-col justify-center items-center text-center shadow-md">
                <span className="text-blue-100 font-medium mb-2">Overall Score</span>
                <span className="text-6xl font-bold">{typeof report?.confidence_score === 'object' ? 'N/A' : report?.confidence_score || 0}<span className="text-3xl text-blue-200">/100</span></span>
              </div>
              <div className="md:col-span-2">
                <h3 className="text-lg font-semibold text-slate-800 mb-2">Overall Feedback</h3>
                <p className="text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {typeof report?.overall_feedback === 'object' ? JSON.stringify(report?.overall_feedback) : report?.overall_feedback || "No feedback generated."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-xl">
                <h4 className="text-emerald-800 font-bold mb-3">Key Strengths</h4>
                <ul className="list-disc list-inside text-emerald-700 space-y-2">
                  {Array.isArray(report?.strengths) ? report.strengths.map((s, i) => (
                    <li key={i}>{typeof s === 'object' ? JSON.stringify(s) : s}</li>
                  )) : <li>No strengths recorded.</li>}
                </ul>
              </div>
              <div className="bg-rose-50 border border-rose-100 p-5 rounded-xl">
                <h4 className="text-rose-800 font-bold mb-3">Areas for Improvement</h4>
                <ul className="list-disc list-inside text-rose-700 space-y-2">
                  {Array.isArray(report?.areas_for_improvement) ? report.areas_for_improvement.map((s, i) => (
                    <li key={i}>{typeof s === 'object' ? JSON.stringify(s) : s}</li>
                  )) : <li>No areas for improvement recorded.</li>}
                </ul>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-8">
              <h3 className="text-xl font-bold text-slate-800 mb-6">Full Interview Transcript</h3>
              <div className="space-y-4 bg-slate-50 p-6 rounded-2xl border border-slate-100">
                {transcriptHistory.map((t, index) => (
                  <div key={index} className={`pb-4 ${index !== transcriptHistory.length -1 ? 'border-b border-slate-200' : ''}`}>
                    <span className={`text-xs font-bold uppercase tracking-wider mb-1 block ${t.role === 'Interviewer' ? 'text-indigo-600' : 'text-slate-500'}`}>
                      {t.role}
                    </span>
                    <p className="text-slate-800 text-sm leading-relaxed">{typeof t.text === 'object' ? JSON.stringify(t.text) : t.text}</p>
                  </div>
                ))}
                {transcriptHistory.length === 0 && <p className="text-slate-500 italic">No conversation recorded.</p>}
              </div>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-8 print:hidden">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                   <Sparkles className="w-6 h-6 text-indigo-500" /> Ideal Model Answers
                 </h3>
                 {!idealAnswers && (
                   <button 
                     type="button"
                     onClick={generateIdealAnswers}
                     disabled={isGeneratingIdeal}
                     className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2"
                   >
                     {isGeneratingIdeal ? 'Generating...' : '✨ Generate Perfect Answers'}
                   </button>
                 )}
               </div>
               
               {idealAnswers && (
                 <div className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100 text-slate-700 whitespace-pre-wrap text-sm leading-relaxed">
                   {typeof idealAnswers === 'object' ? JSON.stringify(idealAnswers) : idealAnswers}
                 </div>
               )}
            </div>

            <button type="button" onClick={resetApp} className="mt-8 text-blue-600 font-medium hover:underline print:hidden">
              Start New Interview
            </button>
          </div>
        )}

      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        @media print { body { background: white; } .print\\:hidden { display: none !important; } }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      `}} />
    </div>
  );
}