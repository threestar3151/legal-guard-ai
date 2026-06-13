"use client";

import React from "react";
import { AlertTriangle, BookOpen, FileCheck, CheckCircle2, Scale } from "lucide-react";

interface RiskDetailProps {
  segment: {
    speaker?: string;
    time?: string;
    text: string;
    grade: number;
    riskAnalysis?: {
      law: string;
      description: string;
      precedents?: string[];
    };
  } | null;
}

export default function RiskDetail({ segment }: RiskDetailProps) {
  if (!segment) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-8 glass-panel bg-slate-950/10 border border-[rgba(255,255,255,0.08)]">
        <BookOpen className="w-10 h-10 text-slate-500 mb-4 stroke-1 animate-pulse" />
        <h5 className="text-sm font-semibold text-slate-300">선택된 위험 항목이 없습니다</h5>
        <p className="text-xs text-slate-500 mt-2 max-w-[240px] leading-relaxed">
          대화 목록이나 타임라인에서 노란색/빨간색 테두리의 위법 위험 소지가 있는 발언을 클릭하시면 상세 분석이 표시됩니다.
        </p>
      </div>
    );
  }

  const hasRisk = segment.grade > 1;
  const analysis = segment.riskAnalysis;

  // 등급에 맞는 테마 색상 반환
  const getGradeTheme = (grade: number) => {
    switch (grade) {
      case 5:
        return {
          title: "매우 위험 (형사 처벌 대상)",
          desc: "징역형, 벌금형 등의 형사 고소 및 처벌 대상이 될 확률이 극히 높은 명백한 위법 발언입니다.",
          badgeColor: "badge-level-5",
          borderGlow: "shadow-red-500/5 border-red-500/30",
          iconColor: "text-red-400",
        };
      case 4:
        return {
          title: "위험 (민사 소송 및 손해배상)",
          desc: "불공정 계약, 일방적 의무 부과, 명백한 권리 침해로 민사상 손해배상 소송 청구의 소지가 큰 발언입니다.",
          badgeColor: "badge-level-4",
          borderGlow: "shadow-orange-500/5 border-orange-500/30",
          iconColor: "text-orange-400",
        };
      case 3:
        return {
          title: "주의 (법적 분쟁 소지)",
          desc: "직장 내 괴롭힘, 가혹 행위 등 증거 자료로서 소송이나 합의 도중에 불리하게 작용할 우려가 높은 구간입니다.",
          badgeColor: "badge-level-3",
          borderGlow: "shadow-yellow-500/5 border-yellow-500/30",
          iconColor: "text-yellow-400",
        };
      case 2:
        return {
          title: "참고 (법적 효력 검토 필요)",
          desc: "약속이나 합의 내용이 담겨 있어 구두 계약의 효력이 논의될 수는 있으나, 추가 입증이 필요한 상태입니다.",
          badgeColor: "badge-level-2",
          borderGlow: "shadow-blue-500/5 border-blue-500/30",
          iconColor: "text-blue-400",
        };
      default:
        return {
          title: "안전 (일상적인 대화)",
          desc: "일반적인 상황 소통이나 안부 등 법적으로 하자가 없거나 위법성이 없는 안전한 대화 내용입니다.",
          badgeColor: "badge-level-1",
          borderGlow: "shadow-emerald-500/5 border-emerald-500/30",
          iconColor: "text-emerald-400",
        };
    }
  };

  const theme = getGradeTheme(segment.grade);

  return (
    <div className={`glass-panel p-6 flex flex-col h-full border overflow-y-auto space-y-6 bg-slate-950/10 shadow-lg ${theme.borderGlow}`}>
      {/* 위험 헤더 */}
      <div className="border-b border-[rgba(255,255,255,0.08)] pb-4">
        <div className="flex items-center gap-2.5">
          {hasRisk ? (
            <AlertTriangle className={`w-5 h-5 shrink-0 ${theme.iconColor}`} />
          ) : (
            <CheckCircle2 className={`w-5 h-5 shrink-0 ${theme.iconColor}`} />
          )}
          <h4 className="text-base font-bold text-white leading-tight">법적 위험 정밀 분석</h4>
        </div>
        <p className="text-[10px] text-slate-400 mt-1.5">선택된 발언의 대한민국 성문법 및 판례 분석 보고서</p>
      </div>

      {/* 분석할 대상 발언 정보 */}
      <div className="p-4 rounded-xl bg-white/5 border border-white/5">
        <div className="flex justify-between items-center mb-2 text-xs font-semibold text-slate-400">
          <span>{segment.speaker || "업로드 텍스트"}</span>
          {segment.time && <span>시간구간 {segment.time}</span>}
        </div>
        <p className="text-sm font-medium leading-relaxed text-slate-200">
          &quot;{segment.text}&quot;
        </p>
      </div>

      {/* 진단 등급 카드 */}
      <div className="p-4 rounded-xl bg-slate-900/40 border border-[rgba(255,255,255,0.03)] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400">진단 결과 등급</span>
          <span className={`badge-level ${theme.badgeColor}`}>{theme.title.split(" ")[0]}</span>
        </div>
        <p className="text-xs font-bold text-white mt-1">{theme.title}</p>
        <p className="text-xs leading-relaxed text-slate-400 font-normal">{theme.desc}</p>
      </div>

      {/* 위법 근거 조항 및 해설 (위험군인 경우에만 출력) */}
      {hasRisk && analysis ? (
        <>
          {/* 관련 법조항 */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <FileCheck className="w-3.5 h-3.5 text-violet-400" />
              적용 법률 조항
            </span>
            <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-sm font-bold text-violet-300">
              {analysis.law}
            </div>
          </div>

          {/* 변호사 검토 의견 */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-violet-400" />
              변호사 검토 의견 및 성립 여건
            </span>
            <p className="text-xs leading-relaxed text-slate-300 bg-white/[0.02] border border-white/[0.04] p-3.5 rounded-xl font-normal whitespace-pre-wrap">
              {analysis.description}
            </p>
          </div>

          {/* 대법원 및 하급심 관련 판례 */}
          <div className="space-y-3">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-violet-400" />
              참조 대법원 판례 ({analysis.precedents?.length || 0})
            </span>
            
            {!analysis.precedents || analysis.precedents.length === 0 ? (
              <div className="p-4 text-center text-[10px] text-slate-500 border border-dashed border-slate-800 rounded-xl">
                이 사건에 특별히 매칭된 개별 대법원 판례 문항이 없습니다.<br />
                검토 의견에 명시된 법조문을 기반으로 조율하십시오.
              </div>
            ) : (
              <div className="space-y-3">
                {analysis.precedents.map((precedent, idx) => {
                  // 대법원 선고 문구와 핵심 내용 분리 시도
                  const delimiterIndex = precedent.indexOf(":");
                  let caseNumber = `판례 참조 #${idx + 1}`;
                  let caseContent = precedent;

                  if (delimiterIndex !== -1) {
                    caseNumber = precedent.substring(0, delimiterIndex).trim();
                    caseContent = precedent.substring(delimiterIndex + 1).trim();
                  }

                  return (
                    <div 
                      key={idx} 
                      className="p-3.5 rounded-xl bg-slate-900/60 border border-[rgba(255,255,255,0.035)] space-y-1.5 hover:border-[rgba(255,255,255,0.06)] transition-all"
                    >
                      <p className="text-xs font-extrabold text-violet-300 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet-400"></span>
                        {caseNumber}
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-400 font-normal">
                        {caseContent}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="p-5 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl leading-relaxed">
          해당 발언은 명백한 법률적 결함이나 소송 사유가 발견되지 않았습니다. 일상적인 소통으로 분류되어 관련 법 조문이나 판례 매칭을 생략합니다.
        </div>
      )}
    </div>
  );
}
