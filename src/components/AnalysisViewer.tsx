"use client";

import React, { useRef, useState, useEffect } from "react";
import { Play, Pause, Volume2, Mic, FileText, AlertTriangle } from "lucide-react";
import { AnalysisRecord } from "@/lib/db";

interface AnalysisViewerProps {
  record: AnalysisRecord;
  selectedSegmentIndex: number | null;
  onSelectSegment: (index: number) => void;
  selectedGradeFilter?: number | null;
  onClearFilter?: () => void;
}

export default function AnalysisViewer({
  record,
  selectedSegmentIndex,
  onSelectSegment,
  selectedGradeFilter = null,
  onClearFilter,
}: AnalysisViewerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(null);

  const { transcript } = record.results;

  // Blob 데이터로부터 오디오 재생용 URL 생성 및 관리
  useEffect(() => {
    if (record.fileBlob && record.type === "audio") {
      const url = URL.createObjectURL(record.fileBlob);
      setAudioUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      setAudioUrl(null);
    }
  }, [record]);

  // 타임라인 문자열("MM:SS")을 초 단위 숫자로 변환하는 헬퍼 함수
  const timeToSeconds = (timeStr?: string): number => {
    if (!timeStr) return 0;
    const parts = timeStr.split(":");
    if (parts.length !== 2) return 0;
    const minutes = parseInt(parts[0], 10);
    const seconds = parseInt(parts[1], 10);
    return minutes * 60 + seconds;
  };

  // 오디오 재생 시간 업데이트 핸들러 (실시간으로 해당하는 타임라인 하이라이트 계산)
  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const time = audioRef.current.currentTime;
    setCurrentTime(time);

    // 현재 재생 시점에 맞는 대화 세그먼트 매칭
    let matchedIndex = 0;
    for (let i = 0; i < transcript.length; i++) {
      const segmentTime = timeToSeconds(transcript[i].time);
      if (time >= segmentTime) {
        matchedIndex = i;
      } else {
        break;
      }
    }
    
    if (matchedIndex !== activeSegmentIndex) {
      setActiveSegmentIndex(matchedIndex);
      // 하이라이트된 항목으로 부드럽게 스크롤 이동
      const element = document.getElementById(`segment-${matchedIndex}`);
      if (element && containerRef.current) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }
    }
  };

  // 타임라인 카드 클릭 시 해당 오디오 재생 시간으로 이동
  const handleSegmentClick = (index: number) => {
    onSelectSegment(index);

    if (audioRef.current && record.type === "audio" && transcript[index].time) {
      const targetSeconds = timeToSeconds(transcript[index].time);
      audioRef.current.currentTime = targetSeconds;
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  // 위험도 등급별 텍스트 색상 및 보더 클래스 매핑
  const getGradeClasses = (grade: number) => {
    switch (grade) {
      case 5: return "border-red-500/25 bg-red-950/10 hover:bg-red-950/20 level-5";
      case 4: return "border-orange-500/25 bg-orange-950/10 hover:bg-orange-950/20 level-4";
      case 3: return "border-yellow-500/25 bg-yellow-950/10 hover:bg-yellow-950/20 level-3";
      case 2: return "border-blue-500/25 bg-blue-950/10 hover:bg-blue-950/20 level-2";
      default: return "border-slate-800 bg-slate-900/5 hover:bg-slate-900/15 level-1";
    }
  };

  const getGradeBadge = (grade: number) => {
    switch (grade) {
      case 5: return <span className="badge-level badge-level-5">매우 위험</span>;
      case 4: return <span className="badge-level badge-level-4">위험</span>;
      case 3: return <span className="badge-level badge-level-3">주의</span>;
      case 2: return <span className="badge-level badge-level-2">참고</span>;
      default: return <span className="badge-level badge-level-1">안전</span>;
    }
  };

  const getGradeName = (grade: number) => {
    switch (grade) {
      case 5: return "매우 위험 (형사)";
      case 4: return "위험 (민사)";
      case 3: return "주의 (분쟁 소지)";
      case 2: return "참고 (검토 필요)";
      default: return "안전 (일상 대화)";
    }
  };

  return (
    <div className="flex flex-col h-[520px] glass-panel bg-slate-950/10 overflow-hidden border border-[rgba(255,255,255,0.08)]">
      {/* 뷰어 헤더 및 오디오 컨트롤러 */}
      <div className="p-4 border-b border-[rgba(255,255,255,0.08)] bg-slate-950/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300">
            {record.type === "audio" ? <Mic className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
          </div>
          <div>
            <h5 className="text-sm font-semibold text-white">분석 상세 뷰어</h5>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {record.type === "audio" 
                ? "타임라인을 클릭하면 해당 오디오 재생 구간으로 이동합니다."
                : "추출된 문서 단락 리스트입니다. 주의 항목을 클릭해 법률 조항을 확인하세요."}
            </p>
          </div>
        </div>

        {/* 내장 오디오 플레이어 연동 */}
        {record.type === "audio" && audioUrl && (
          <div className="flex items-center gap-3 bg-slate-900/80 px-4 py-2 rounded-xl border border-[rgba(255,255,255,0.05)] w-full md:w-auto">
            <audio
              ref={audioRef}
              src={audioUrl}
              onTimeUpdate={handleTimeUpdate}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            />
            <button
              onClick={() => {
                if (!audioRef.current) return;
                if (isPlaying) {
                  audioRef.current.pause();
                } else {
                  audioRef.current.play();
                }
              }}
              className="w-8 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
            </button>
            <div className="text-xs font-semibold text-slate-300 select-none">
              {Math.floor(currentTime / 60)}:{String(Math.floor(currentTime % 60)).padStart(2, "0")}
            </div>
            <Volume2 className="w-4 h-4 text-slate-400" />
          </div>
        )}
      </div>

      {/* 필터링 적용 중인 경우 상단 알림 칩 노출 */}
      {selectedGradeFilter !== null && (
        <div className="px-4 py-2 bg-violet-950/20 border-b border-violet-500/25 flex items-center justify-between gap-2 text-xs text-violet-300 animate-fadeIn shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse"></span>
            <span>현재 <strong className="text-white">[{getGradeName(selectedGradeFilter)}]</strong> 등급 대화만 모아보고 있습니다.</span>
          </div>
          <button 
            onClick={onClearFilter}
            className="px-2 py-1 bg-violet-900/40 hover:bg-violet-900 border border-violet-500/30 rounded text-[10px] text-white cursor-pointer font-bold transition-colors"
          >
            전체 보기 (필터 해제)
          </button>
        </div>
      )}

      {/* 대화내용 타임라인 리스트 영역 */}
      <div 
        ref={containerRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 bg-[rgba(10,14,26,0.2)]"
      >
        {transcript.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500 text-xs">
            대화가 비어 있거나 분석 결과가 아직 처리되지 않았습니다.
          </div>
        ) : (
          transcript.map((segment, index) => {
            // 선택된 등급 필터가 있으면 해당하는 등급만 노출
            if (selectedGradeFilter !== null && segment.grade !== selectedGradeFilter) {
              return null;
            }

            const isHighlighted = activeSegmentIndex === index;
            const isSelected = selectedSegmentIndex === index;
            const hasRisk = segment.grade > 1;

            return (
              <div
                id={`segment-${index}`}
                key={index}
                onClick={() => handleSegmentClick(index)}
                className={`timeline-card border ${getGradeClasses(segment.grade)} ${
                  isSelected ? "selected shadow-lg" : ""
                } ${isHighlighted ? "border-violet-500/50 shadow-md shadow-violet-500/5" : ""}`}
              >
                {/* 메타데이터 (시간, 화자, 위험도 배지) */}
                <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {segment.time && (
                      <span className="text-xs font-bold text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700/50">
                        {segment.time}
                      </span>
                    )}
                    {segment.speaker && (
                      <span className="text-xs font-semibold text-white">
                        {segment.speaker}
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {getGradeBadge(segment.grade)}
                    {hasRisk && (
                      <AlertTriangle className="w-3.5 h-3.5 text-slate-400 opacity-60" />
                    )}
                  </div>
                </div>

                {/* 대화 텍스트 본문 */}
                <p className="text-sm leading-relaxed text-slate-200 font-normal">
                  {segment.text}
                </p>
                
                {/* 법률 위험 태그 안내 (간략히 노출) */}
                {hasRisk && segment.riskAnalysis && (
                  <div className="mt-2.5 pt-2 border-t border-[rgba(255,255,255,0.03)] flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">
                      근거 조항: <span className="font-semibold text-slate-300">{segment.riskAnalysis.law}</span>
                    </span>
                    <span className="text-violet-400 font-medium group-hover:underline">
                      법률 해석 및 판례 확인 →
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
