"use client";

import React, { useState, useEffect, useRef } from "react";
import { Upload, FileAudio, FileText, AlertCircle, Loader2 } from "lucide-react";

interface FileUploadProps {
  onUpload: (file: File) => void;
  isAnalyzing: boolean;
  apiKeyMissing: boolean;
  onOpenSettings: () => void;
}

const ANALYZING_MESSAGES = [
  "음성/이미지 미디어를 불러오고 있습니다...",
  "텍스트 데이터 복원 작업을 진행 중입니다 (STT/OCR)...",
  "구글 법률 검색 그라운딩을 활성화하여 연동 중입니다...",
  "대한민국 헌법 및 형법/민법 조항과 매칭을 시도하고 있습니다...",
  "분석된 발언과 일치하는 대법원 판례를 검토하고 있습니다...",
  "위법성 판단에 따른 5단계 위험도 등급을 산출 중입니다...",
  "종합 법률 권고안 및 리포트를 최종 패키징하고 있습니다...",
];

export default function FileUpload({
  onUpload,
  isAnalyzing,
  apiKeyMissing,
  onOpenSettings,
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [messageIndex, setMessageIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 진행률 증가 시뮬레이션 타이머
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isAnalyzing) {
      setProgress(0);
      timer = setInterval(() => {
        setProgress((prev) => {
          if (prev < 15) {
            // 초기 파일 로드 단계: 빠르게 증가 (+3% ~ +5%)
            return Math.min(prev + Math.floor(Math.random() * 3) + 3, 15);
          } else if (prev < 75) {
            // 중기 분석 및 판례 대조 단계: 보통 속도 (+1% ~ +2%)
            return Math.min(prev + Math.floor(Math.random() * 2) + 1, 75);
          } else if (prev < 92) {
            // 후기 요약 조언 패키징 단계: 서서히 증가 (+0.5% ~ +1%)
            return Math.min(prev + (Math.random() > 0.5 ? 1 : 0.5), 92);
          } else if (prev < 99) {
            // 완료 대기 단계: 극도로 서서히 진행 (+0.1%)
            return Math.min(prev + 0.1, 99);
          }
          return prev;
        });
      }, 800); // 0.8초마다 미세 갱신
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isAnalyzing]);

  // 로딩 메시지 자동 순환
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAnalyzing) {
      setMessageIndex(0);
      interval = setInterval(() => {
        setMessageIndex((prev) => (prev + 1) % ANALYZING_MESSAGES.length);
      }, 5000); // 5초마다 문구 변경
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAnalyzing]);

  // 드래그 이벤트 처리
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // 드롭 이벤트 처리
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      validateAndSetFile(file);
    }
  };

  // 파일 선택창 변경 이벤트 처리
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  // 파일 유효성 검사 및 설정
  const validateAndSetFile = (file: File) => {
    const isAudio = file.type.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name);
    const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
    const isPDF = file.type === "application/pdf" || /\.pdf$/i.test(file.name);

    if (!isAudio && !isImage && !isPDF) {
      alert("지원하지 않는 파일 형식입니다. 음성(MP3/WAV 등), 이미지(PNG/JPG 등), PDF 파일만 등록 가능합니다.");
      return;
    }

    // 크기 제약 (Gemini Files API 대용량 업로드 우회로 최대 200MB 지원)
    const MAX_SIZE_MB = 200;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      alert(`파일 용량이 너무 큽니다. 안정적인 법률 분석을 위해 ${MAX_SIZE_MB}MB 이하의 파일을 선택해 주세요.`);
      return;
    }

    setSelectedFile(file);
    onUpload(file);
  };

  // 분석 중일 때 보여줄 로딩 화면
  if (isAnalyzing) {
    const displayProgress = Math.floor(progress);
    return (
      <div className="flex flex-col items-center justify-center p-12 h-[420px] glass-panel border border-[rgba(255,255,255,0.08)] bg-[rgba(15,23,42,0.3)] select-none animate-fadeIn">
        <div className="relative flex items-center justify-center w-20 h-20 mb-6">
          {/* 외부 회전 링 */}
          <div className="absolute inset-0 rounded-full border-4 border-violet-500/10 border-t-violet-500 animate-spin"></div>
          {/* 내부 맥박 광선 */}
          <div className="w-10 h-10 rounded-full bg-violet-600/20 flex items-center justify-center pulse-glow">
            <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
          </div>
        </div>

        <h3 className="text-xl font-bold text-white mb-1">Legal Guard AI가 법률 검토 중</h3>
        
        {/* 진행률 퍼센트 표시 */}
        <div className="text-3xl font-extrabold text-violet-400 mb-4 tracking-wider animate-pulse font-mono">
          {displayProgress}%
        </div>

        {/* 진행률 게이지 바 */}
        <div className="w-full max-w-[420px] h-2 bg-slate-900 rounded-full overflow-hidden border border-[rgba(255,255,255,0.05)] mb-6 relative">
          <div 
            className="h-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all duration-300 ease-out shadow-[0_0_12px_rgba(139,92,246,0.5)]"
            style={{ width: `${displayProgress}%` }}
          ></div>
        </div>
        
        {/* 다이내믹 메시지 카드 */}
        <div className="px-6 py-4 rounded-xl bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.06)] min-w-[360px] max-w-[500px] text-center">
          <p className="text-sm font-medium text-violet-300 transition-all">
            {ANALYZING_MESSAGES[messageIndex]}
          </p>
        </div>

        <span className="text-[10px] text-slate-500 mt-6">음성 파일 크기에 따라 최대 1~2분이 소요될 수 있습니다.</span>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* API Key 누락 경고 배너 */}
      {apiKeyMissing && (
        <div className="mb-6 p-4 rounded-xl bg-orange-950/20 border border-orange-500/30 flex items-start gap-3 text-orange-200">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-orange-400" />
          <div className="flex-1">
            <p className="text-sm font-semibold">Gemini API Key가 등록되지 않았습니다.</p>
            <p className="text-xs text-orange-300/80 mt-1">
              본 서비스는 개인 API Key를 브라우저에 등록하여 구동됩니다. 키가 없으면 분석을 수행할 수 없습니다.
            </p>
            <button
              onClick={onOpenSettings}
              className="mt-3 text-xs font-bold bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/30 py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
            >
              API Key 설정하러 가기
            </button>
          </div>
        </div>
      )}

      {/* 드래그 앤 드롭 업로드 박스 */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => !apiKeyMissing && fileInputRef.current?.click()}
        className={`relative group flex flex-col items-center justify-center p-12 h-[320px] rounded-2xl border border-dashed transition-all cursor-pointer select-none ${
          apiKeyMissing
            ? "border-slate-800 bg-slate-900/10 cursor-not-allowed opacity-60"
            : dragActive
            ? "border-violet-500 bg-violet-950/10"
            : "border-[rgba(255,255,255,0.15)] bg-slate-950/10 hover:border-violet-500/50 hover:bg-[rgba(139,92,246,0.02)]"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,image/*,application/pdf"
          onChange={handleFileChange}
          className="hidden"
          disabled={apiKeyMissing}
        />

        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-5 border transition-all ${
          apiKeyMissing 
            ? "bg-slate-900 text-slate-600 border-slate-800"
            : dragActive
            ? "bg-violet-500/20 text-violet-400 border-violet-500/30 shadow-lg shadow-violet-500/10"
            : "bg-slate-900/50 text-slate-400 border-[rgba(255,255,255,0.05)] group-hover:bg-violet-500/10 group-hover:text-violet-400 group-hover:border-violet-500/20"
        }`}>
          <Upload className="w-6 h-6" />
        </div>

        <h3 className="text-base font-semibold text-white mb-2 text-center">
          {apiKeyMissing
            ? "API Key를 먼저 설정 창에 등록해 주세요"
            : "분석할 파일을 드래그하여 놓거나 클릭하여 선택"}
        </h3>
        
        <p className="text-xs text-slate-400 text-center max-w-sm leading-relaxed mb-4">
          지원 파일: 녹음본(MP3, WAV, M4A), 대화 캡처 이미지(PNG, JPG), 공문서(PDF)
        </p>

        <div className="flex items-center gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <FileAudio className="w-3.5 h-3.5" /> 음성 최대 200MB
          </span>
          <span className="w-1 h-1 rounded-full bg-slate-700"></span>
          <span className="flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" /> 이미지/PDF
          </span>
        </div>
      </div>
    </div>
  );
}
