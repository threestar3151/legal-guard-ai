"use client";

import React, { useRef } from "react";
import { 
  Scale, 
  Settings, 
  Trash2, 
  Download, 
  Upload, 
  History, 
  Plus, 
  Mic, 
  FileText, 
  Database
} from "lucide-react";
import { AnalysisRecord } from "@/lib/db";

interface SidebarProps {
  history: AnalysisRecord[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNewAnalysis: () => void;
  onOpenSettings: () => void;
  onExport: () => void;
  onImport: (backupJson: string) => void;
}

export default function Sidebar({
  history,
  activeId,
  onSelect,
  onDelete,
  onNewAnalysis,
  onOpenSettings,
  onExport,
  onImport,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 백업 파일 업로드 이벤트 핸들러
  const handleImportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        onImport(text);
        alert("백업 데이터를 성공적으로 불러왔습니다!");
      } catch (err) {
        alert("백업 파일 형식 또는 구조가 잘못되었습니다.");
      }
    };
    reader.readAsText(file);
    // 파일 입력 초기화
    e.target.value = "";
  };

  // 날짜 변환 헬퍼
  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  return (
    <aside className="w-80 border-r border-[rgba(255,255,255,0.08)] bg-[rgba(8,11,22,0.65)] backdrop-blur-[16px] flex flex-col h-full overflow-hidden text-slate-200">
      {/* 로고 영역 */}
      <div className="p-6 border-b border-[rgba(255,255,255,0.08)] flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
          <Scale className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="font-semibold text-lg tracking-tight text-white leading-none">Legal Guard AI</h1>
          <span className="text-[10px] text-slate-400 mt-1 block">실시간 대한민국 법률 진단</span>
        </div>
      </div>

      {/* 새 분석 시작 버튼 */}
      <div className="p-4">
        <button
          onClick={onNewAnalysis}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-medium py-3 px-4 rounded-xl shadow-lg shadow-violet-600/15 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>새 분석 시작하기</span>
        </button>
      </div>

      {/* 분석 목록 리스트 */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        <div className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-400 tracking-wider uppercase">
          <History className="w-3..5 h-3.5" />
          <span>과거 분석 기록 ({history.length})</span>
        </div>

        {history.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl m-2">
            저장된 분석 기록이 없습니다.<br />음성이나 문서를 등록해 보세요.
          </div>
        ) : (
          history.map((record) => {
            const isActive = record.id === activeId;
            const hasRisks = record.results.summary.totalRisks > 0;
            const maxGrade = record.results.summary.gradeCounts;
            
            // 가장 높은 위험도 등급에 맞는 색상 배지 반환
            let maxGradeColor = "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
            let maxGradeLabel = "안전";
            if (maxGrade.level5 > 0) {
              maxGradeColor = "text-red-400 bg-red-400/10 border-red-400/20";
              maxGradeLabel = "매우 위험";
            } else if (maxGrade.level4 > 0) {
              maxGradeColor = "text-orange-400 bg-orange-400/10 border-orange-400/20";
              maxGradeLabel = "위험";
            } else if (maxGrade.level3 > 0) {
              maxGradeColor = "text-yellow-400 bg-yellow-400/10 border-yellow-400/20";
              maxGradeLabel = "주의";
            } else if (maxGrade.level2 > 0) {
              maxGradeColor = "text-blue-400 bg-blue-400/10 border-blue-400/20";
              maxGradeLabel = "참고";
            }

            return (
              <div
                key={record.id}
                onClick={() => onSelect(record.id)}
                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border ${
                  isActive 
                    ? "bg-[rgba(255,255,255,0.06)] border-[rgba(255,255,255,0.12)] text-white" 
                    : "bg-transparent border-transparent text-slate-400 hover:bg-[rgba(255,255,255,0.02)] hover:text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isActive ? "bg-violet-500/20 text-violet-300" : "bg-slate-800 text-slate-400"
                  }`}>
                    {record.type === "audio" ? (
                      <Mic className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate text-slate-200">{record.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-slate-500">{formatDate(record.timestamp)}</span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${maxGradeColor}`}>
                        {maxGradeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 삭제 버튼 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm("정말 이 분석 기록을 삭제하시겠습니까?")) {
                      onDelete(record.id);
                    }
                  }}
                  className="p-1 rounded-md text-slate-500 hover:text-red-400 hover:bg-red-400/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* 데이터 백업/설정 영역 */}
      <div className="p-4 border-t border-[rgba(255,255,255,0.08)] bg-slate-950/30 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1 px-1">
          <span className="flex items-center gap-1.5 font-medium">
            <Database className="w-3.5 h-3.5 text-slate-400" />
            로컬 백업 도구
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* 내보내기 버튼 */}
          <button
            onClick={onExport}
            className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-[rgba(255,255,255,0.05)] rounded-lg transition-colors cursor-pointer"
            title="데이터 백업 파일 저장"
          >
            <Download className="w-3.5 h-3.5" />
            <span>내보내기</span>
          </button>

          {/* 가져오기 버튼 */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 py-2 px-3 text-xs bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-[rgba(255,255,255,0.05)] rounded-lg transition-colors cursor-pointer"
            title="백업 파일 불러오기"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>가져오기</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportChange}
            className="hidden"
          />
        </div>

        {/* 설정 버튼 */}
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 py-2 px-4 text-xs bg-slate-800/80 hover:bg-slate-700 text-white font-medium border border-[rgba(255,255,255,0.08)] rounded-lg transition-colors mt-1 cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>환경 설정 및 API Key</span>
        </button>
      </div>
    </aside>
  );
}
