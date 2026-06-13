"use client";

import React, { useState, useEffect } from "react";
import { Key, ShieldCheck, HelpCircle, X, Scale } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import FileUpload from "@/components/FileUpload";
import Dashboard from "@/components/Dashboard";
import AnalysisViewer from "@/components/AnalysisViewer";
import RiskDetail from "@/components/RiskDetail";
import { 
  getAllAnalyses, 
  saveAnalysis, 
  deleteAnalysis, 
  exportBackup, 
  importBackup, 
  AnalysisRecord 
} from "@/lib/db";

export default function Page() {
  // 상태 정의
  const [history, setHistory] = useState<AnalysisRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null);

  // 설정값 상태 정의
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [tempApiKey, setTempApiKey] = useState("");
  const [useSearch, setUseSearch] = useState(true);
  const [modelName, setModelName] = useState<string>("gemini-2.5-flash");
  const [showKeyToggle, setShowKeyToggle] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // 에러 안내 모달용 상태
  const [errorDetails, setErrorDetails] = useState<{
    type: "quota" | "timeout" | "other";
    message: string;
  } | null>(null);
  
  // 위험 등급 필터 상태 (null: 전체 보기, 1~5: 등급 필터링)
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<number | null>(null);

  // 구글 API 키 상태 진단
  const handleTestApiKey = async () => {
    if (!tempApiKey.trim()) {
      alert("API Key를 입력해 주세요.");
      return;
    }
    setIsTestingKey(true);
    setTestResult(null);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1/models?key=${tempApiKey}`);
      const data = await res.json();
      if (res.ok) {
        const models = data.models || [];
        const modelNames = models.map((m: any) => m.name.replace("models/", "")).join(", ");
        setTestResult({
          success: true,
          message: `연동 성공! 사용 가능한 모델 목록: ${modelNames}`,
        });
      } else {
        const errMsg = data.error?.message || "알 수 없는 API 에러가 발생했습니다.";
        setTestResult({
          success: false,
          message: `연동 실패: ${errMsg} (에러 코드: ${data.error?.code || '없음'})`,
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `네트워크 오류: ${err.message || "서버에 접근할 수 없습니다."}`,
      });
    } finally {
      setIsTestingKey(false);
    }
  };

  // 컴포넌트 마운트 시 브라우저 스토리지 데이터 로드
  useEffect(() => {
    // 1. IndexedDB 분석 기록 조회
    loadHistory();

    // 2. LocalStorage에서 API Key 및 설정 정보 로드
    const savedKey = localStorage.getItem("gemini_api_key") || "";
    const savedSearch = localStorage.getItem("gemini_use_search") !== "false"; // 기본값 true
    const savedModel = localStorage.getItem("gemini_model_name") || "gemini-2.5-flash";

    setApiKey(savedKey);
    setTempApiKey(savedKey);
    setUseSearch(savedSearch);
    setModelName(savedModel);

    // API Key가 없으면 설정 창을 유도하도록 모달 열기
    if (!savedKey) {
      setShowSettings(true);
    }
  }, []);

  // IndexedDB 기록 동기화 함수
  const loadHistory = async () => {
    try {
      const records = await getAllAnalyses();
      setHistory(records);
    } catch (err) {
      console.error("Failed to load IndexedDB records:", err);
    }
  };

  // 음성 재생 재생 길이 측정 헬퍼
  const getAudioDuration = (file: File): Promise<number> => {
    return new Promise((resolve) => {
      const audio = document.createElement("audio");
      audio.src = URL.createObjectURL(file);
      audio.onloadedmetadata = () => {
        resolve(audio.duration);
        URL.revokeObjectURL(audio.src);
      };
      audio.onerror = () => {
        resolve(0);
      };
    });
  };

  // 파일 업로드 및 분석 핸들러
  const handleUpload = async (file: File) => {
    if (!apiKey) {
      alert("Gemini API Key가 등록되지 않았습니다. 설정창에서 등록해 주세요.");
      setShowSettings(true);
      return;
    }

    setIsAnalyzing(true);
    setSelectedSegmentIndex(null);
    setSelectedGradeFilter(null);

    try {
      // 오디오 시간 측정
      const isAudio = file.type.startsWith("audio/") || /\.(mp3|wav|m4a|ogg)$/i.test(file.name);
      let duration = 0;
      if (isAudio) {
        duration = await getAudioDuration(file);
      }

      // API 전송용 폼 생성
      const formData = new FormData();
      formData.append("file", file);
      formData.append("useSearch", String(useSearch));
      formData.append("modelName", modelName);

      // 백엔드 API 호출
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "x-gemini-key": apiKey,
        },
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "분석 요청에 실패했습니다.");
      }

      const results = await response.json();

      // 분석 데이터 레코드 규격 생성
      const newRecord: AnalysisRecord = {
        id: `analysis_${Date.now()}`,
        title: file.name,
        type: isAudio ? "audio" : "document",
        timestamp: Date.now(),
        duration: isAudio ? duration : undefined,
        fileBlob: file,
        fileName: file.name,
        fileType: file.type,
        status: "completed",
        results: results,
      };

      // IndexedDB에 저장
      await saveAnalysis(newRecord);
      
      // 기록 리로드 및 활성화 상태로 지정
      await loadHistory();
      setActiveId(newRecord.id);

    } catch (error: any) {
      console.error("Upload error:", error);
      const errMsg = error.message || "";
      if (
        errMsg.includes("limit: 0") || 
        errMsg.includes("Quota exceeded") || 
        errMsg.includes("429") || 
        errMsg.includes("Too Many Requests")
      ) {
        setErrorDetails({
          type: "quota",
          message: error.message || "구글 API 무료 사용 한도(Limit)가 차단되었습니다.",
        });
      } else if (
        errMsg.includes("TIMEOUT_LIMIT_EXCEEDED") || 
        errMsg.includes("fetch failed") || 
        errMsg.includes("timeout") ||
        errMsg.includes("504")
      ) {
        setErrorDetails({
          type: "timeout",
          message: error.message || "대용량 오디오 분석 중 처리 한도 시간(5분)을 초과했거나 연결이 중단되었습니다.",
        });
      } else {
        setErrorDetails({
          type: "other",
          message: error.message || "파일 분석 중 예상치 못한 오류가 발생했습니다.",
        });
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 활성화된 분석 레코드 조회
  const activeRecord = history.find((record) => record.id === activeId) || null;

  // 히스토리 항목 선택
  const handleSelectHistory = (id: string) => {
    setActiveId(id);
    setSelectedSegmentIndex(null);
    setSelectedGradeFilter(null);
  };

  // 히스토리 항목 삭제
  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteAnalysis(id);
      await loadHistory();
      if (activeId === id) {
        setActiveId(null);
        setSelectedSegmentIndex(null);
      }
    } catch (err) {
      console.error("Delete record failed:", err);
    }
  };

  // 설정 저장
  const handleSaveSettings = () => {
    localStorage.setItem("gemini_api_key", tempApiKey);
    localStorage.setItem("gemini_use_search", String(useSearch));
    localStorage.setItem("gemini_model_name", modelName);

    setApiKey(tempApiKey);
    setShowSettings(false);
  };

  // 데이터 백업 내보내기 다운로드
  const handleExportBackup = async () => {
    try {
      const backupStr = await exportBackup();
      const blob = new Blob([backupStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LegalGuard_Backup_${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("백업 파일 생성에 실패했습니다.");
    }
  };

  // 데이터 백업 복원 핸들러
  const handleImportBackup = async (backupJsonStr: string) => {
    try {
      await importBackup(backupJsonStr);
      await loadHistory();
    } catch (err: any) {
      alert(`복원 실패: ${err.message || "올바르지 않은 파일입니다."}`);
    }
  };

  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden font-sans text-slate-200">
      {/* 1. 사이드바 영역 */}
      <Sidebar
        history={history}
        activeId={activeId}
        onSelect={handleSelectHistory}
        onDelete={handleDeleteHistory}
        onNewAnalysis={() => {
          setActiveId(null);
          setSelectedSegmentIndex(null);
        }}
        onOpenSettings={() => {
          setTempApiKey(apiKey);
          setShowSettings(true);
        }}
        onExport={handleExportBackup}
        onImport={handleImportBackup}
      />

      {/* 2. 메인 워크스페이스 영역 */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* 상단바 */}
        <header className="h-16 border-b border-[rgba(255,255,255,0.08)] bg-slate-900/40 backdrop-blur-[8px] flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-white">
              {activeRecord ? activeRecord.title : "새로운 대한민국 법률 분석"}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-1.5 bg-slate-950/60 py-1.5 px-3 rounded-lg border border-[rgba(255,255,255,0.05)]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Gemini {modelName.includes("pro") ? "1.5 Pro" : "1.5 Flash"}</span>
            </div>
            {useSearch && (
              <div className="flex items-center gap-1.5 bg-violet-950/20 py-1.5 px-3 rounded-lg border border-violet-500/20 text-violet-300">
                <span>Google 실시간 검색 켜짐</span>
              </div>
            )}
          </div>
        </header>

        {/* 메인 스크롤 콘텐츠 */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!activeRecord ? (
            /* 분석 전: 파일 업로드 영역 제공 */
            <div className="max-w-3xl mx-auto py-12">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-extrabold text-white tracking-tight">Legal Guard AI</h2>
                <p className="text-sm text-slate-400 mt-2">
                  녹음본이나 대화 캡처 파일, 공문서를 업로드하면 위법성 여부 및 관련 대법원 판례를 AI가 실시간으로 분석합니다.
                </p>
              </div>

              <FileUpload
                onUpload={handleUpload}
                isAnalyzing={isAnalyzing}
                apiKeyMissing={!apiKey}
                onOpenSettings={() => setShowSettings(true)}
              />

              {/* 기능 소개 정보 카드 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-12">
                <div className="glass-panel p-5 bg-slate-900/10 border-[rgba(255,255,255,0.05)]">
                  <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                    <Scale className="w-4 h-4 text-violet-400" />
                    실시간 개정법 자동 반영
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-400">
                    구글 검색 연동(Search Grounding)을 사용해 법률이 개정되거나 최근 판결이 나오더라도 별도의 프로그램 업데이트 없이 자동으로 적용됩니다.
                  </p>
                </div>
                <div className="glass-panel p-5 bg-slate-900/10 border-[rgba(255,255,255,0.05)]">
                  <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-violet-400" />
                    기밀성 보장 (브라우저 로컬 저장)
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-400">
                    업로드하는 민감한 녹취록 파일과 캡처본은 회사 서버에 저장되지 않고, 오직 사용자 컴퓨터 크롬 브라우저 내장 IndexedDB에만 기밀 저장됩니다.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* 분석 완료: 요약 대시보드 및 상세 타임라인/판례 매칭 그리드 */
            <div className="max-w-6xl mx-auto space-y-6 animate-fadeIn">
              {/* 요약 대시보드 */}
              <Dashboard 
                record={activeRecord} 
                selectedGradeFilter={selectedGradeFilter}
                onFilterGradeChange={(grade) => setSelectedGradeFilter(grade)}
              />

              {/* 타임라인 및 상세 카드 그리드 */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* 왼쪽: 대화내용 타임라인 (3열) */}
                <div className="lg:col-span-3">
                  <AnalysisViewer
                    record={activeRecord}
                    selectedSegmentIndex={selectedSegmentIndex}
                    onSelectSegment={(idx) => setSelectedSegmentIndex(idx)}
                    selectedGradeFilter={selectedGradeFilter}
                    onClearFilter={() => setSelectedGradeFilter(null)}
                  />
                </div>

                {/* 오른쪽: 법률 분석 & 판례 상세 카드 (2열) */}
                <div className="lg:col-span-2">
                  <RiskDetail
                    segment={
                      selectedSegmentIndex !== null
                        ? activeRecord.results.transcript[selectedSegmentIndex]
                        : null
                    }
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* 3. 환경 설정 모달 */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[4px]">
          <div className="w-[450px] glass-panel bg-slate-900 border border-[rgba(255,255,255,0.1)] p-6 shadow-2xl relative animate-scaleUp">
            {/* 닫기 버튼 */}
            <button
              onClick={() => apiKey && setShowSettings(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-md hover:bg-white/5 cursor-pointer"
              disabled={!apiKey}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-4 border-b border-[rgba(255,255,255,0.08)] pb-3">
              <Key className="w-5 h-5 text-violet-400" />
              <h3 className="text-base font-bold text-white">Legal Guard AI 환경 설정</h3>
            </div>

            <div className="space-y-5">
              {/* Gemini API Key 입력 */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 block">Google Gemini API Key</label>
                <div className="relative flex">
                  <input
                    type={showKeyToggle ? "text" : "password"}
                    value={tempApiKey}
                    onChange={(e) => setTempApiKey(e.target.value)}
                    placeholder="AI Studio에서 발급받은 API 키 입력 (AIzaSy...)"
                    className="glass-input w-full pr-10"
                  />
                  <button
                    onClick={() => setShowKeyToggle(!showKeyToggle)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-500 hover:text-slate-300 cursor-pointer"
                  >
                    {showKeyToggle ? "숨기기" : "보기"}
                  </button>
                </div>
                <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-400 leading-normal">
                  <HelpCircle className="w-3 h-3 shrink-0 text-slate-500" />
                  <span>Google AI Studio에서 무료로 발급받은 API Key를 사용합니다.</span>
                </div>
                
                {/* API 키 연동 테스트 버튼 */}
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={handleTestApiKey}
                    disabled={isTestingKey}
                    className="w-full py-2 px-3 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-[rgba(255,255,255,0.06)] rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isTestingKey ? "연동 진단 중..." : "API Key 상태 진단하기 (Test Connection)"}
                  </button>
                </div>

                {/* 진단 결과 텍스트 */}
                {testResult && (
                  <div className={`mt-3 p-3 rounded-lg text-xs leading-normal font-normal border ${
                    testResult.success 
                      ? "bg-emerald-950/20 border-emerald-500/20 text-emerald-300" 
                      : "bg-red-950/20 border-red-500/20 text-red-300"
                  }`}>
                    {testResult.message}
                  </div>
                )}
              </div>

              {/* 분석 AI 모델 선택 */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 block">동작 AI 모델 (Model Selection)</label>
                <select
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="glass-input w-full bg-slate-950/80 cursor-pointer"
                >
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash (추천: 높은 호환성 및 실시간 초고속 연산)</option>
                  <option value="gemini-2.5-pro">Gemini 2.5 Pro (최고 정밀 법률 추론 및 판례 분석)</option>
                  <option value="gemini-3.5-flash">Gemini 3.5 Flash (차세대 초고속 엔진)</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash (안정적인 이전 세대 고속 모델)</option>
                </select>
              </div>

              {/* 구글 검색 그라운딩 활성화 여부 */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-[rgba(255,255,255,0.03)]">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">실시간 법률 그라운딩 검색</span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    구글 웹 검색을 통해 개정법률과 판례 정보를 동적 갱신
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useSearch}
                    onChange={(e) => setUseSearch(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-400 after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-violet-600 peer-checked:after:bg-white"></div>
                </label>
              </div>
            </div>

            {/* 설정 저장 버튼 */}
            <div className="mt-6 pt-4 border-t border-[rgba(255,255,255,0.08)] flex justify-end gap-2">
              <button
                onClick={handleSaveSettings}
                className="btn btn-primary w-full py-2.5"
                disabled={!tempApiKey.trim()}
              >
                설정 및 API Key 저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. 에러 가이드 모달 */}
      {errorDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[6px] p-4">
          <div className="w-[520px] max-w-full glass-panel bg-slate-900 border border-red-500/20 p-6 shadow-2xl relative animate-scaleUp">
            {/* 닫기 버튼 */}
            <button
              onClick={() => setErrorDetails(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-md hover:bg-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-4 border-b border-[rgba(255,255,255,0.08)] pb-3">
              <Scale className="w-5 h-5 text-red-400" />
              <h3 className="text-base font-bold text-white">
                {errorDetails.type === "quota" && "Google API 결제 및 프로젝트 연동 필요"}
                {errorDetails.type === "timeout" && "분석 시간 초과 안내 (Timeout)"}
                {errorDetails.type === "other" && "파일 분석 실패 안내"}
              </h3>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-slate-300">
              <p className="text-xs bg-red-950/20 border border-red-500/20 text-red-300 p-3 rounded-lg font-mono whitespace-pre-wrap break-all">
                {errorDetails.message}
              </p>

              {errorDetails.type === "quota" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    구글 Cloud에 결제 카드를 등록하셨음에도 이 에러가 발생하는 이유는, API 키가 결제와 연결된 Google Cloud 프로젝트가 아닌 **무료 기본 프로젝트(My Project 등)**에서 생성되었기 때문입니다.
                  </p>
                  <div className="bg-slate-950/60 p-4 rounded-xl border border-[rgba(255,255,255,0.03)] space-y-2">
                    <span className="text-xs font-bold text-violet-400 block">💡 해결 방법 (4단계)</span>
                    <ol className="list-decimal list-inside text-xs space-y-1.5 text-slate-300">
                      <li><a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" className="text-violet-400 underline hover:text-violet-300">Google AI Studio</a>에 결제한 계정으로 로그인합니다.</li>
                      <li>왼쪽 메뉴 상단의 프로젝트 선택 드롭다운을 누릅니다.</li>
                      <li><strong>기존 무료 프로젝트가 아닌, 결제가 등록된 Google Cloud 프로젝트</strong>를 선택(없다면 새 프로젝트를 결제 연동하여 생성)합니다.</li>
                      <li>해당 프로젝트 내에서 <strong>"Create API Key"</strong>를 클릭하여 새 키를 발급받아 우리 앱에 입력해 주십시오.</li>
                    </ol>
                  </div>
                </div>
              )}

              {errorDetails.type === "timeout" && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    대용량 음성 파일은 AI가 텍스트 변환(STT)과 법률/판례 검색(Search Grounding)을 한 번에 처리하느라 구글 서버 연산 시간이 5분 이상 지연되어 연결이 끊어질 수 있습니다.
                  </p>
                  <div className="bg-slate-950/60 p-4 rounded-xl border border-[rgba(255,255,255,0.03)] space-y-2">
                    <span className="text-xs font-bold text-violet-400 block">⚡ 속도 개선 꿀팁</span>
                    <ul className="list-disc list-inside text-xs space-y-1 text-slate-300">
                      <li>설정 창에서 <strong>'실시간 법률 그라운딩 검색'을 비활성화(OFF)</strong>하고 분석을 다시 돌려보세요. 속도가 3~5배 빨라집니다.</li>
                      <li>또는 오디오 인코딩 용량을 줄이거나 20분 내외로 오디오 파일을 나누어 업로드하시면 오류 없이 신속하게 분석됩니다.</li>
                    </ul>
                  </div>
                </div>
              )}

              {errorDetails.type === "other" && (
                <p className="text-xs text-slate-400">
                  네트워크 연결 상태를 확인하시거나, API Key가 올바르게 입력되었는지 확인 후 다시 시도해 주십시오. 오류가 지속되면 오디오 포맷(MP3/WAV/M4A)이나 이미지 포맷이 정상적인지 확인해 주십시오.
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[rgba(255,255,255,0.08)] flex justify-end">
              <button
                onClick={() => setErrorDetails(null)}
                className="btn btn-primary w-full py-2.5"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
