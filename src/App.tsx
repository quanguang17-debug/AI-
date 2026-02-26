/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  Mic, 
  Square, 
  ChevronRight, 
  Loader2, 
  Briefcase, 
  FileText, 
  User, 
  BarChart3,
  RefreshCcw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Cpu,
  BrainCircuit,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  generateQuestions, 
  evaluateResponse, 
  generateFinalReport, 
  type InterviewQuestion, 
  type EvaluationResult 
} from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type AppState = 'setup' | 'interviewing' | 'evaluating' | 'report';

export default function App() {
  const [state, setState] = useState<AppState>('setup');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [evaluations, setEvaluations] = useState<EvaluationResult[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [finalReport, setFinalReport] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleStartInterview = async () => {
    if (!jobTitle || !jobDescription) {
      setError('请提供岗位名称和职位描述。');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const qs = await generateQuestions(jobTitle, jobDescription);
      setQuestions(qs);
      setState('interviewing');
    } catch (err) {
      setError('生成面试问题失败，请重试。');
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await processAudioResponse(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setError('无法访问麦克风，请检查权限设置。');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const processAudioResponse = async (audioBlob: Blob) => {
    setIsLoading(true);
    setError(null);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(',')[1];
        const currentQuestion = questions[currentQuestionIndex].question;
        
        const evaluation = await evaluateResponse(
          jobTitle,
          jobDescription,
          currentQuestion,
          base64Audio,
          'audio/webm'
        );

        const updatedEvaluations = [...evaluations, evaluation];
        setEvaluations(updatedEvaluations);
        
        if (currentQuestionIndex < questions.length - 1) {
          setCurrentQuestionIndex(prev => prev + 1);
          setIsLoading(false);
        } else {
          await finishInterview(updatedEvaluations);
        }
      };
    } catch (err) {
      setError('处理回答失败，请重试。');
      setIsLoading(false);
    }
  };

  const finishInterview = async (allEvaluations: EvaluationResult[]) => {
    setState('evaluating');
    setIsLoading(true);
    try {
      const report = await generateFinalReport(jobTitle, jobDescription, allEvaluations);
      setFinalReport(report);
      setState('report');
    } catch (err) {
      setError('生成最终报告失败。');
    } finally {
      setIsLoading(false);
    }
  };

  const resetApp = () => {
    setState('setup');
    setJobTitle('');
    setJobDescription('');
    setQuestions([]);
    setCurrentQuestionIndex(0);
    setEvaluations([]);
    setFinalReport('');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-slate-900 selection:bg-indigo-100 selection:text-indigo-900">
      {/* Background Decorative Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-50/50 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-50/30 blur-[120px] rounded-full" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-16">
        <header className="flex flex-col items-center mb-12 lg:mb-20">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 mb-6"
          >
            <div className="relative">
              <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-200 rotate-3">
                <BrainCircuit className="w-8 h-8 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg -rotate-12">
                <Zap className="w-4 h-4 text-white" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-2xl font-black tracking-tight text-slate-900 leading-none">AI INTERVIEWER</span>
              <span className="text-[10px] font-bold tracking-[0.3em] text-indigo-600 uppercase mt-1">Intelligent System</span>
            </div>
          </motion.div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-center mb-4 text-slate-900">
            AI 智能面试官
          </h1>
          <p className="text-slate-500 text-base sm:text-lg font-medium max-w-md text-center">
            基于 Gemini 3.1 Pro 的深度人才评估系统
          </p>
        </header>

        <main className="max-w-3xl mx-auto">
          <AnimatePresence mode="wait">
            {state === 'setup' && (
              <motion.div 
                key="setup"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-10 lg:p-12 shadow-xl shadow-slate-200/40"
              >
                <div className="space-y-8">
                  <div className="space-y-6">
                    <div className="group">
                      <label className="flex items-center gap-2 text-sm font-bold text-slate-600 mb-2 transition-colors group-focus-within:text-indigo-600">
                        <Briefcase className="w-4 h-4" /> 岗位名称
                      </label>
                      <input 
                        type="text" 
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="例如：资深前端开发工程师"
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                    </div>
                    <div className="group">
                      <label className="flex items-center gap-2 text-sm font-bold text-slate-600 mb-2 transition-colors group-focus-within:text-indigo-600">
                        <FileText className="w-4 h-4" /> 职位描述 (JD)
                      </label>
                      <textarea 
                        value={jobDescription}
                        onChange={(e) => setJobDescription(e.target.value)}
                        placeholder="请粘贴详细的岗位职责和任职要求..."
                        rows={8}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm"
                    >
                      <AlertCircle className="w-5 h-5 flex-shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  <button 
                    onClick={handleStartInterview}
                    disabled={isLoading}
                    className="group relative w-full py-5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-2xl font-bold text-lg shadow-lg shadow-indigo-100 transition-all overflow-hidden"
                  >
                    <div className="relative z-10 flex items-center justify-center gap-2">
                      {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />}
                      {isLoading ? '正在生成面试方案...' : '开始面试'}
                    </div>
                  </button>
                </div>
              </motion.div>
            )}

            {state === 'interviewing' && (
              <motion.div 
                key="interview"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.02 }}
                className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-10 lg:p-12 shadow-xl shadow-slate-200/40 text-center"
              >
                <div className="mb-10">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-50 border border-indigo-100 rounded-full text-indigo-600 text-xs font-bold uppercase tracking-widest mb-6">
                    面试环节 {currentQuestionIndex + 1} / {questions.length}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight mb-6">
                    {questions[currentQuestionIndex]?.question}
                  </h2>
                  {questions[currentQuestionIndex]?.context && (
                    <div className="inline-block px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-slate-500 text-sm italic">
                      背景：{questions[currentQuestionIndex].context}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center py-8">
                  <div className="relative">
                    <AnimatePresence>
                      {isRecording && (
                        <>
                          <motion.div 
                            initial={{ scale: 1, opacity: 0.5 }}
                            animate={{ scale: 1.8, opacity: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ repeat: Infinity, duration: 2 }}
                            className="absolute inset-0 bg-rose-500 rounded-full"
                          />
                          <motion.div 
                            initial={{ scale: 1, opacity: 0.3 }}
                            animate={{ scale: 2.2, opacity: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ repeat: Infinity, duration: 2, delay: 0.5 }}
                            className="absolute inset-0 bg-rose-500 rounded-full"
                          />
                        </>
                      )}
                    </AnimatePresence>
                    
                    <button 
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isLoading}
                      className={cn(
                        "relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-all shadow-xl",
                        isRecording 
                          ? "bg-rose-500 hover:bg-rose-600 shadow-rose-200" 
                          : "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200",
                        isLoading && "bg-slate-200 cursor-not-allowed grayscale"
                      )}
                    >
                      {isLoading ? (
                        <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-white animate-spin" />
                      ) : isRecording ? (
                        <Square className="w-10 h-10 sm:w-12 sm:h-12 text-white fill-current" />
                      ) : (
                        <Mic className="w-10 h-10 sm:w-12 sm:h-12 text-white" />
                      )}
                    </button>
                  </div>
                  
                  <motion.p 
                    key={isRecording ? 'rec' : 'idle'}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-10 font-bold text-lg text-slate-600"
                  >
                    {isLoading ? '正在深度解析您的回答...' : isRecording ? '正在倾听... 点击结束回答' : '点击麦克风开始回答'}
                  </motion.p>
                </div>

                {error && (
                  <div className="mt-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm">
                    {error}
                  </div>
                )}
              </motion.div>
            )}

            {(state === 'evaluating' || state === 'report') && (
              <motion.div 
                key="report"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-10 lg:p-12 shadow-xl shadow-slate-200/40">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
                      <BarChart3 className="w-8 h-8 text-indigo-600" /> 面试评估报告
                    </h2>
                    <button 
                      onClick={resetApp}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all text-slate-600 hover:text-slate-900 text-sm font-bold"
                    >
                      <RefreshCcw className="w-4 h-4" /> 重新开始
                    </button>
                  </div>

                  {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-24 space-y-6">
                      <Loader2 className="w-16 h-16 text-indigo-600 animate-spin" />
                      <p className="text-slate-500 font-bold text-lg">正在为您生成多维度人才评估报告...</p>
                    </div>
                  ) : (
                    <div className="prose prose-slate max-w-none">
                      <div className="markdown-body text-slate-700 leading-relaxed">
                        <Markdown>{finalReport}</Markdown>
                      </div>
                    </div>
                  )}
                </div>

                {!isLoading && (
                  <div className="space-y-6">
                    <h3 className="text-xl font-bold text-slate-900 px-4 flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" /> 环节详细解析
                    </h3>
                    <div className="grid gap-6">
                      {evaluations.map((evalItem, idx) => (
                        <motion.div 
                          key={idx}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-50 transition-all"
                        >
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
                            <div className="space-y-1">
                              <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.2em]">环节 {idx + 1}</span>
                              <h4 className="text-lg font-bold text-slate-900">{questions[idx]?.question}</h4>
                            </div>
                            <div className="flex items-center gap-3 self-start">
                              <div className={cn(
                                "px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border",
                                evalItem.fitLevel === '高度匹配' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                evalItem.fitLevel === '基本匹配' ? "bg-amber-50 text-amber-700 border-amber-200" :
                                "bg-rose-50 text-rose-700 border-rose-200"
                              )}>
                                {evalItem.fitLevel}
                              </div>
                              <div className="text-2xl font-black text-indigo-600 tabular-nums">
                                {evalItem.score}<span className="text-xs text-slate-400 ml-1">/ 100</span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="space-y-4">
                            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-2 tracking-widest">回答转录</p>
                              <p className="text-slate-600 text-sm italic leading-relaxed">“{evalItem.transcription}”</p>
                            </div>
                            <div className="space-y-2">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">专家反馈</p>
                              <p className="text-slate-700 text-sm leading-relaxed">{evalItem.feedback}</p>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="mt-20 pt-10 border-t border-slate-100 text-center">
          <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.3em]">
            AI Interviewer • Intelligent Recruitment System
          </p>
        </footer>
      </div>
    </div>
  );
}
