"use client";

import React from "react";
import { AlertOctagon, ShieldCheck, Scale, FileText, Info } from "lucide-react";
import { AnalysisRecord } from "@/lib/db";

interface DashboardProps {
  record: AnalysisRecord;
  selectedGradeFilter: number | null;
  onFilterGradeChange: (grade: number | null) => void;
}

export default function Dashboard({ 
  record,
  selectedGradeFilter,
  onFilterGradeChange
}: DashboardProps) {
  const { summary } = record.results;
  const { totalRisks, gradeCounts, primaryRiskCategory, overallSummary } = summary;

  // 총 문장 수 계산
  const totalSentences = record.results.transcript.length;
  
  // 등급별 백분율 계산 헬퍼
  const getPercent = (count: number) => {
    if (totalSentences === 0) return 0;
    return Math.round((count / totalSentences) * 100);
  };

  // 등급 배지 라벨 및 색상
  const getGradeInfo = (gradeNum: number) => {
    switch (gradeNum) {
      case 5:
        return { label: "매우 위험 (형사)", color: "text-red-400 border-red-500/30 bg-red-500/10" };
      case 4:
        return { label: "위험 (민사)", color: "text-orange-400 border-orange-500/30 bg-orange-500/10" };
      case 3:
        return { label: "주의 (분쟁)", color: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10" };
      case 2:
        return { label: "참고 (검토)", color: "text-blue-400 border-blue-500/30 bg-blue-500/10" };
      default:
        return { label: "안전 (일상)", color: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" };
    }
  };

  return (
    <div className="space-y-6">
      {/* 최상단 요약 그리드 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 총 법적 리스크 카드 */}
        <div className="glass-panel p-5 relative overflow-hidden bg-slate-950/20">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">탐지된 법적 위험 건수</p>
              <h4 className="text-3xl font-extrabold mt-2 text-white flex items-baseline gap-1">
                {totalRisks} <span className="text-sm font-medium text-slate-400">건</span>
              </h4>
            </div>
            <div className={`p-3 rounded-xl ${
              totalRisks > 0 
                ? "bg-red-500/10 border border-red-500/20 text-red-400" 
                : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
            }`}>
              {totalRisks > 0 ? (
                <AlertOctagon className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
              totalRisks > 5 
                ? "bg-red-500/20 text-red-300" 
                : totalRisks > 0 
                ? "bg-yellow-500/20 text-yellow-300" 
                : "bg-emerald-500/20 text-emerald-300"
            }`}>
              {totalRisks > 5 ? "위험 심각" : totalRisks > 0 ? "주의 요망" : "안전 지대"}
            </span>
            <span className="text-[10px] text-slate-400">총 대화 문장 {totalSentences}개 대비</span>
          </div>
        </div>

        {/* 주요 리스크 분류 카드 */}
        <div className="glass-panel p-5 bg-slate-950/20">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">주요 리스크 유형</p>
              <h4 className="text-xl font-bold mt-3 text-white truncate max-w-[170px]">
                {totalRisks > 0 ? primaryRiskCategory : "감지 사항 없음"}
              </h4>
            </div>
            <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
              <Scale className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[10px] text-slate-400 mt-4 leading-relaxed">
            {totalRisks > 0 
              ? "가장 높은 빈도 또는 최고 위험 등급을 기준으로 추출된 법률 분류 영역입니다." 
              : "법적으로 논란이 되거나 분쟁 소지가 있는 표현이 감지되지 않았습니다."}
          </p>
        </div>

        {/* 원본 파일 정보 카드 */}
        <div className="glass-panel p-5 bg-slate-950/20">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">분석 대상 파일 정보</p>
              <h4 className="text-sm font-semibold mt-3 text-white truncate max-w-[180px]">
                {record.title}
              </h4>
            </div>
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex gap-4 text-[10px] text-slate-400">
            <div>
              <span>구분: </span>
              <span className="font-semibold text-slate-200">
                {record.type === "audio" ? "음성 녹음본" : "문서 및 캡처"}
              </span>
            </div>
            {record.duration && (
              <div>
                <span>길이: </span>
                <span className="font-semibold text-slate-200">
                  {Math.floor(record.duration / 60)}분 {Math.floor(record.duration % 60)}초
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 대시보드 하단: 위험 비율 및 종합 의견 */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* 위험 비율 (차트 영역) - 2컬럼 배정 */}
        <div className="glass-panel p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h5 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <span>위험 등급별 비율</span>
                <span title="분석된 구절 중 각 등급이 차지하는 비율">
                  <Info className="w-3.5 h-3.5 text-slate-500" />
                </span>
              </h5>
              <span className="text-[10px] text-violet-400 font-medium animate-pulse">
                ※ 등급 클릭 시 해당 대화 필터링
              </span>
            </div>
            
            {/* 게이지 바 차트 목록 */}
            <div className="space-y-2.5">
              {/* Level 5 */}
              <div 
                onClick={() => onFilterGradeChange(selectedGradeFilter === 5 ? null : 5)}
                className={`p-2 rounded-xl border transition-all cursor-pointer select-none group/level ${
                  selectedGradeFilter === 5 
                    ? "bg-red-500/10 border-red-500/30 shadow-[0_0_12px_rgba(239,68,68,0.12)]" 
                    : "border-transparent bg-transparent hover:bg-slate-900/40 hover:border-[rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5 group-hover/level:text-red-400 transition-colors">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                    매우 위험 (형사)
                  </span>
                  <span className="text-slate-400 font-mono">{gradeCounts.level5}건 ({getPercent(gradeCounts.level5)}%)</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-red-500 to-rose-400 rounded-full transition-all duration-500" 
                    style={{ width: `${getPercent(gradeCounts.level5)}%` }}
                  ></div>
                </div>
              </div>

              {/* Level 4 */}
              <div 
                onClick={() => onFilterGradeChange(selectedGradeFilter === 4 ? null : 4)}
                className={`p-2 rounded-xl border transition-all cursor-pointer select-none group/level ${
                  selectedGradeFilter === 4 
                    ? "bg-orange-500/10 border-orange-500/30 shadow-[0_0_12px_rgba(249,115,22,0.12)]" 
                    : "border-transparent bg-transparent hover:bg-slate-900/40 hover:border-[rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5 group-hover/level:text-orange-400 transition-colors">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                    위험 (민사)
                  </span>
                  <span className="text-slate-400 font-mono">{gradeCounts.level4}건 ({getPercent(gradeCounts.level4)}%)</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full transition-all duration-500" 
                    style={{ width: `${getPercent(gradeCounts.level4)}%` }}
                  ></div>
                </div>
              </div>

              {/* Level 3 */}
              <div 
                onClick={() => onFilterGradeChange(selectedGradeFilter === 3 ? null : 3)}
                className={`p-2 rounded-xl border transition-all cursor-pointer select-none group/level ${
                  selectedGradeFilter === 3 
                    ? "bg-yellow-500/10 border-yellow-500/30 shadow-[0_0_12px_rgba(234,179,8,0.12)]" 
                    : "border-transparent bg-transparent hover:bg-slate-900/40 hover:border-[rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5 group-hover/level:text-yellow-400 transition-colors">
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-500"></span>
                    주의 (분쟁 소지)
                  </span>
                  <span className="text-slate-400 font-mono">{gradeCounts.level3}건 ({getPercent(gradeCounts.level3)}%)</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-yellow-500 to-amber-300 rounded-full transition-all duration-500" 
                    style={{ width: `${getPercent(gradeCounts.level3)}%` }}
                  ></div>
                </div>
              </div>

              {/* Level 2 */}
              <div 
                onClick={() => onFilterGradeChange(selectedGradeFilter === 2 ? null : 2)}
                className={`p-2 rounded-xl border transition-all cursor-pointer select-none group/level ${
                  selectedGradeFilter === 2 
                    ? "bg-blue-500/10 border-blue-500/30 shadow-[0_0_12px_rgba(59,130,246,0.12)]" 
                    : "border-transparent bg-transparent hover:bg-slate-900/40 hover:border-[rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5 group-hover/level:text-blue-400 transition-colors">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    참고 (검토 필요)
                  </span>
                  <span className="text-slate-400 font-mono">{gradeCounts.level2}건 ({getPercent(gradeCounts.level2)}%)</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full transition-all duration-500" 
                    style={{ width: `${getPercent(gradeCounts.level2)}%` }}
                  ></div>
                </div>
              </div>

              {/* Level 1 */}
              <div 
                onClick={() => onFilterGradeChange(selectedGradeFilter === 1 ? null : 1)}
                className={`p-2 rounded-xl border transition-all cursor-pointer select-none group/level ${
                  selectedGradeFilter === 1 
                    ? "bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.12)]" 
                    : "border-transparent bg-transparent hover:bg-slate-900/40 hover:border-[rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5 group-hover/level:text-emerald-400 transition-colors">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    안전 (일상 대화)
                  </span>
                  <span className="text-slate-400 font-mono">{gradeCounts.level1}건 ({getPercent(gradeCounts.level1)}%)</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500" 
                    style={{ width: `${getPercent(gradeCounts.level1)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.05)] text-[10px] text-slate-500 leading-relaxed">
            * 각 비율은 텍스트의 전체 문장 수 대비 해당 등급 발언의 단순 빈도를 의미합니다. 클릭하여 필터링을 조절할 수 있습니다.
          </div>
        </div>

        {/* 종합 법률 의견 카드 - 3컬럼 배정 */}
        <div className="glass-panel p-6 lg:col-span-3 flex flex-col justify-between">
          <div>
            <h5 className="text-sm font-semibold text-white mb-3 flex items-center gap-1.5">
              <span>종합 검토 리포트 및 제언</span>
            </h5>
            
            {/* 리포트 텍스트 (줄바꿈 스타일 적용) */}
            <div className="text-sm text-slate-300 leading-relaxed font-normal whitespace-pre-wrap bg-[rgba(255,255,255,0.01)] border border-[rgba(255,255,255,0.03)] p-4 rounded-xl max-h-[260px] overflow-y-auto">
              {overallSummary}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.05)] flex items-center justify-between">
            <span className="text-[10px] text-slate-500">
              * 이 분석은 대형 언어 모델과 실시간 구글 검색을 활용한 인공지능 분석이므로 정식 사법 판단과 다를 수 있습니다.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
